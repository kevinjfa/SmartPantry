import csv
import io
import json
import math
from collections import defaultdict
from datetime import UTC, date, datetime
from typing import Any, Literal

from fastapi import BackgroundTasks, Depends, FastAPI, Header, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from database import engine, fetch_all, fetch_one, run_transaction
from security import (
    ACCESS_TOKEN_TTL,
    REFRESH_TOKEN_TTL,
    generate_token,
    hash_password,
    now_utc,
    token_hash,
    verify_password,
)


app = FastAPI(
    title="SmartPantry API",
    version="2.0.0",
    root_path="/api",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

EXPORT_CACHE: dict[int, str] = {}
EXPIRING_SOON_DAYS = 3


class RegisterPayload(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=100)
    avatar_url: str | None = Field(default=None, max_length=512)


class LoginPayload(BaseModel):
    identifier: str = Field(min_length=3, max_length=100)
    password: str = Field(min_length=8, max_length=128)


class IngredientPayload(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    category: str | None = Field(default=None, max_length=60)
    unit_type: Literal["weight", "volume", "unit", "other"] = "unit"
    default_unit: str = Field(default="g", min_length=1, max_length=20)
    image_url: str | None = Field(default=None, max_length=512)


class PantryPayload(BaseModel):
    name: str = Field(default="My Pantry", min_length=1, max_length=100)


class PantryMemberPayload(BaseModel):
    user_id: int
    role: Literal["owner", "editor", "viewer"] = "editor"


class PantryInvitationPayload(BaseModel):
    invited_email: str = Field(min_length=3, max_length=100)
    role: Literal["editor", "viewer"] = "editor"
    expires_at: datetime | None = None


class PantryItemPayload(BaseModel):
    ingredient_id: int
    quantity: float = Field(ge=0)
    unit: str = Field(min_length=1, max_length=20)
    low_stock_threshold: float | None = Field(default=None, ge=0)
    expiration_date: date | None = None


class PantryItemUpdatePayload(BaseModel):
    quantity: float | None = Field(default=None, ge=0)
    unit: str | None = Field(default=None, min_length=1, max_length=20)
    low_stock_threshold: float | None = Field(default=None, ge=0)
    expiration_date: date | None = None


class RecipeIngredientPayload(BaseModel):
    ingredient_id: int
    quantity: float = Field(gt=0)
    unit: str = Field(min_length=1, max_length=20)
    is_optional: bool = False
    notes: str | None = Field(default=None, max_length=255)


class RecipePayload(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    instructions: str = Field(min_length=1)
    prep_time_minutes: int | None = Field(default=None, ge=0, le=65535)
    cook_time_minutes: int | None = Field(default=None, ge=0, le=65535)
    servings: int = Field(default=1, ge=1, le=255)
    cuisine_id: int | None = None
    image_url: str | None = Field(default=None, max_length=512)
    is_published: bool = False
    ingredients: list[RecipeIngredientPayload] = Field(default_factory=list)
    dietary_restriction_ids: list[int] = Field(default_factory=list)


class RecipePublishPayload(BaseModel):
    is_published: bool


class SupermarketQueryPayload(BaseModel):
    ingredient_id: int | None = None
    ingredient_name: str | None = None
    city: str | None = None
    sort_by: Literal["price", "name"] = "price"


class ExportPayload(BaseModel):
    format: Literal["csv", "json"] = "csv"


def db_error(exc: SQLAlchemyError) -> HTTPException:
    if isinstance(exc, IntegrityError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Database integrity error.")
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Database error.")


async def db_fetch_all(query: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    try:
        return await run_in_threadpool(fetch_all, query, params)
    except SQLAlchemyError as exc:
        raise db_error(exc) from exc


async def db_fetch_one(query: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    try:
        return await run_in_threadpool(fetch_one, query, params)
    except SQLAlchemyError as exc:
        raise db_error(exc) from exc


async def db_transaction(callback: Any, *args: Any) -> Any:
    try:
        return await run_in_threadpool(run_transaction, callback, *args)
    except SQLAlchemyError as exc:
        raise db_error(exc) from exc


def normalize_unit_name(value: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unit name cannot be empty.")
    return normalized


def normalize_unit_key(value: str) -> str:
    return normalize_unit_name(value).lower()


def format_quantity_value(value: float | int | None, allows_decimal: bool) -> str:
    if value is None:
        return "0"
    numeric = float(value)
    if not allows_decimal:
        return str(int(round(numeric)))
    if math.isclose(numeric, round(numeric), abs_tol=1e-9):
        return str(int(round(numeric)))
    return f"{numeric:.3f}".rstrip("0").rstrip(".")


def ensure_unit_compatible_value(field_name: str, value: float | None, unit_row: dict[str, Any]) -> None:
    if value is None or bool(unit_row.get("allows_decimal", True)):
        return
    if math.isclose(value, round(value), abs_tol=1e-9):
        return
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"{field_name} must be a whole number for unit '{unit_row['name']}'.",
    )


def serialize_unit_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "name_normalized": row["name_normalized"],
        "allows_decimal": bool(row["allows_decimal"]),
        "scope": row["scope"],
        "user_id": row.get("user_id"),
        "created_at": row.get("created_at"),
    }


def unit_allows_decimal_sql(column: str) -> str:
    normalized = f"LOWER(TRIM({column}))"
    return f"""
        COALESCE(
            (SELECT du.allows_decimal FROM default_units du WHERE du.name_normalized = {normalized} LIMIT 1),
            TRUE
        )
    """


def get_unit_definition_sync(connection: Any, unit_name: str) -> dict[str, Any]:
    row = connection.execute(
        text(
            """
            SELECT id, name, name_normalized, allows_decimal, 'default' AS scope, NULL AS user_id, created_at
            FROM default_units
            WHERE name_normalized = :name_normalized
            LIMIT 1
            """
        ),
        {"name_normalized": normalize_unit_key(unit_name)},
    ).mappings().first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unknown unit '{unit_name}'.")
    return serialize_unit_row(dict(row))


async def list_unit_options() -> list[dict[str, Any]]:
    rows = await db_fetch_all(
        """
        SELECT id, name, name_normalized, allows_decimal, 'default' AS scope, NULL AS user_id, created_at
        FROM default_units
        ORDER BY name
        """
    )
    return [serialize_unit_row(row) for row in rows]


def validate_ingredient_default_unit_sync(connection: Any, payload: IngredientPayload) -> dict[str, Any]:
    return get_unit_definition_sync(connection, payload.default_unit)


def normalize_ingredient_category(value: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ingredient category cannot be empty.")
    return normalized


def get_ingredient_category_sync(connection: Any, category_name: str) -> dict[str, Any]:
    row = connection.execute(
        text(
            """
            SELECT id, name, description
            FROM ingredient_categories
            WHERE name = :name
            LIMIT 1
            """
        ),
        {"name": normalize_ingredient_category(category_name)},
    ).mappings().first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unknown ingredient category '{category_name}'.")
    return dict(row)


def validate_pantry_item_payload_sync(connection: Any, quantity: float, unit_name: str, low_stock_threshold: float | None) -> dict[str, Any]:
    unit_row = get_unit_definition_sync(connection, unit_name)
    ensure_unit_compatible_value("Quantity", quantity, unit_row)
    ensure_unit_compatible_value("Low-stock threshold", low_stock_threshold, unit_row)
    return unit_row


def validate_recipe_payload_sync(connection: Any, payload: RecipePayload) -> None:
    for ingredient in payload.ingredients:
        unit_row = get_unit_definition_sync(connection, ingredient.unit)
        ensure_unit_compatible_value("Quantity", ingredient.quantity, unit_row)


def public_user_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "username": row["username"],
        "email": row["email"],
        "full_name": row.get("full_name"),
        "avatar_url": row.get("avatar_url"),
        "is_active": bool(row.get("is_active", True)),
        "email_verified": bool(row.get("email_verified", False)),
        "created_at": row.get("created_at"),
        "updated_at": row.get("updated_at"),
    }


async def get_user_by_id(user_id: int) -> dict[str, Any]:
    user = await db_fetch_one(
        """
        SELECT id, username, email, full_name, avatar_url, is_active, email_verified,
               created_at, updated_at
        FROM users
        WHERE id = :user_id
        """,
        {"user_id": user_id},
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return user


async def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token.")
    access_token = authorization.split(" ", 1)[1].strip()
    session = await db_fetch_one(
        """
        SELECT s.id AS session_id, s.user_id, s.expires_at, s.revoked,
               u.id, u.username, u.email, u.full_name, u.avatar_url,
               u.is_active, u.email_verified, u.created_at, u.updated_at
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.access_token_hash = :access_token_hash
        """,
        {"access_token_hash": token_hash(access_token)},
    )
    if session is None or session["revoked"]:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session.")
    expires_at = session["expires_at"]
    if isinstance(expires_at, datetime) and expires_at.replace(tzinfo=UTC) < now_utc():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired.")
    if not session["is_active"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive.")
    return public_user_row(session)


async def ensure_pantry_access(pantry_id: int, user_id: int) -> dict[str, Any]:
    pantry = await db_fetch_one(
        """
        SELECT p.id, p.name, p.owner_id, p.created_at, p.updated_at, pm.role
        FROM pantries p
        JOIN pantry_members pm ON pm.pantry_id = p.id
        WHERE p.id = :pantry_id AND pm.user_id = :user_id
        """,
        {"pantry_id": pantry_id, "user_id": user_id},
    )
    if pantry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pantry not found.")
    return pantry


async def ensure_pantry_editor(pantry_id: int, user_id: int) -> dict[str, Any]:
    pantry = await ensure_pantry_access(pantry_id, user_id)
    if pantry["role"] == "viewer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Pantry is read-only for this user.")
    return pantry


async def ensure_recipe_owner(recipe_id: int, user_id: int) -> dict[str, Any]:
    recipe = await db_fetch_one(
        """
        SELECT id, user_id, is_published, is_deleted
        FROM recipes
        WHERE id = :recipe_id AND is_deleted = FALSE
        """,
        {"recipe_id": recipe_id},
    )
    if recipe is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")
    if recipe["user_id"] != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Recipe does not belong to this user.")
    return recipe


def create_session(connection: Any, user_id: int) -> dict[str, Any]:
    access_token = generate_token()
    refresh_token = generate_token()
    access_expires_at = now_utc() + ACCESS_TOKEN_TTL
    refresh_expires_at = now_utc() + REFRESH_TOKEN_TTL
    connection.execute(
        text(
            """
            INSERT INTO user_sessions (
                user_id, access_token_hash, refresh_token_hash, expires_at, revoked
            )
            VALUES (
                :user_id, :access_token_hash, :refresh_token_hash, :expires_at, FALSE
            )
            """
        ),
        {
            "user_id": user_id,
            "access_token_hash": token_hash(access_token),
            "refresh_token_hash": token_hash(refresh_token),
            "expires_at": refresh_expires_at,
        },
    )
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "access_expires_at": access_expires_at,
        "refresh_expires_at": refresh_expires_at,
        "token_type": "bearer",
    }


async def get_recipe_detail(recipe_id: int, viewer_id: int | None = None) -> dict[str, Any]:
    params: dict[str, Any] = {"recipe_id": recipe_id}
    visibility_clause = ""
    if viewer_id is not None:
        visibility_clause = " AND (r.is_published = TRUE OR r.user_id = :viewer_id)"
        params["viewer_id"] = viewer_id
    recipe = await db_fetch_one(
        f"""
        SELECT r.id, r.user_id, u.username AS author_username, r.title, r.description, r.instructions,
               r.prep_time_minutes, r.cook_time_minutes, r.servings, r.cuisine_id, c.name AS cuisine_name,
               r.image_url, r.is_published, r.created_at, r.updated_at
        FROM recipes r
        JOIN users u ON u.id = r.user_id
        LEFT JOIN cuisines c ON c.id = r.cuisine_id
        WHERE r.id = :recipe_id AND r.is_deleted = FALSE{visibility_clause}
        """,
        params,
    )
    if recipe is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")
    recipe["ingredients"] = await db_fetch_all(
        f"""
        SELECT ri.id, ri.ingredient_id, i.name AS ingredient_name, ri.quantity,
               ri.unit, {unit_allows_decimal_sql("ri.unit")} AS unit_allows_decimal,
               ri.is_optional, ri.notes
        FROM recipe_ingredients ri
        JOIN ingredients i ON i.id = ri.ingredient_id
        WHERE ri.recipe_id = :recipe_id
        ORDER BY ri.id
        """,
        {"recipe_id": recipe_id},
    )
    recipe["dietary_restrictions"] = await db_fetch_all(
        """
        SELECT dr.id, dr.name
        FROM recipe_dietary rd
        JOIN dietary_restrictions dr ON dr.id = rd.dietary_restriction_id
        WHERE rd.recipe_id = :recipe_id
        ORDER BY dr.name
        """,
        {"recipe_id": recipe_id},
    )
    return recipe


async def get_pantry_items_for_export(pantry_id: int) -> list[dict[str, Any]]:
    return await db_fetch_all(
        f"""
        SELECT pi.id, pi.pantry_id, i.id AS ingredient_id, i.name AS ingredient_name,
               i.category, pi.quantity, pi.unit,
               {unit_allows_decimal_sql("pi.unit")} AS unit_allows_decimal,
               pi.low_stock_threshold,
               pi.expiration_date, pi.updated_at
        FROM pantry_items pi
        JOIN ingredients i ON i.id = pi.ingredient_id
        WHERE pi.pantry_id = :pantry_id
        ORDER BY i.name
        """,
        {"pantry_id": pantry_id},
    )


async def get_pantry_for_export(pantry_id: int) -> dict[str, Any] | None:
    return await db_fetch_one(
        """
        SELECT id, name, owner_id, created_at, updated_at
        FROM pantries
        WHERE id = :pantry_id
        """,
        {"pantry_id": pantry_id},
    )


def render_export_payload(format_name: str, pantry: dict[str, Any], items: list[dict[str, Any]]) -> str:
    if format_name == "json":
        return json.dumps(
            {
                "pantry": pantry,
                "items": items,
                "exported_at": now_utc().isoformat(),
            },
            default=str,
        )

    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        fieldnames=[
            "pantry_id",
            "ingredient_id",
            "ingredient_name",
            "category",
            "quantity",
            "unit",
            "low_stock_threshold",
            "expiration_date",
            "updated_at",
        ],
    )
    writer.writeheader()
    for item in items:
        writer.writerow(
            {
                "pantry_id": item["pantry_id"],
                "ingredient_id": item["ingredient_id"],
                "ingredient_name": item["ingredient_name"],
                "category": item["category"],
                "quantity": item["quantity"],
                "unit": item["unit"],
                "low_stock_threshold": item["low_stock_threshold"],
                "expiration_date": item["expiration_date"],
                "updated_at": item["updated_at"],
            }
        )
    return output.getvalue()


def serialize_export_job(row: dict[str, Any]) -> dict[str, Any]:
    download_url = row.get("file_url") or f"/api/stock-exports/{row['id']}/download"
    return {
        **row,
        "download_url": download_url,
    }


async def get_export_content(export_id: int, pantry_id: int, format_name: str) -> str:
    cached_content = EXPORT_CACHE.get(export_id)
    if cached_content is not None:
        return cached_content

    pantry = await get_pantry_for_export(pantry_id)
    if pantry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pantry not found.")

    items = await get_pantry_items_for_export(pantry_id)
    content = render_export_payload(format_name, pantry, items)
    EXPORT_CACHE[export_id] = content
    return content


def sync_pantry_item_notifications(connection: Any, pantry_item_id: int) -> None:
    pantry_item = connection.execute(
        text(
            f"""
            SELECT pi.id, pi.pantry_id, pi.quantity, pi.unit, pi.low_stock_threshold,
                   {unit_allows_decimal_sql("pi.unit")} AS unit_allows_decimal,
                   pi.expiration_date, i.name AS ingredient_name
            FROM pantry_items pi
            JOIN ingredients i ON i.id = pi.ingredient_id
            WHERE pi.id = :pantry_item_id
            """
        ),
        {"pantry_item_id": pantry_item_id},
    ).mappings().first()
    if pantry_item is None:
        return

    members = connection.execute(
        text("SELECT user_id FROM pantry_members WHERE pantry_id = :pantry_id"),
        {"pantry_id": pantry_item["pantry_id"]},
    ).mappings().all()
    if not members:
        return

    existing_notifications = connection.execute(
        text(
            """
            SELECT id, user_id, type, message, is_read
            FROM notifications
            WHERE pantry_item_id = :pantry_item_id AND type IN ('low_stock', 'expiring_soon')
            ORDER BY id ASC
            """
        ),
        {"pantry_item_id": pantry_item_id},
    ).mappings().all()

    threshold = pantry_item["low_stock_threshold"]
    low_stock_message: str | None = None
    quantity_label = format_quantity_value(pantry_item["quantity"], bool(pantry_item.get("unit_allows_decimal", True)))
    if threshold is not None and pantry_item["quantity"] <= threshold:
        low_stock_message = (
            f"{pantry_item['ingredient_name']} is low on stock. "
            f"Only {quantity_label} {pantry_item['unit']} left."
        )

    expiration_message: str | None = None
    expiration_date = pantry_item["expiration_date"]
    if isinstance(expiration_date, date):
        today = now_utc().date()
        days_until_expiration = (expiration_date - today).days
        if days_until_expiration < 0:
            days_since_expiration = abs(days_until_expiration)
            if days_since_expiration == 1:
                expiration_message = f"{pantry_item['ingredient_name']} expired yesterday on {expiration_date.isoformat()}."
            else:
                expiration_message = (
                    f"{pantry_item['ingredient_name']} expired {days_since_expiration} days ago "
                    f"on {expiration_date.isoformat()}."
                )
        elif days_until_expiration <= EXPIRING_SOON_DAYS:
            if days_until_expiration == 0:
                expiration_message = f"{pantry_item['ingredient_name']} expires today."
            elif days_until_expiration == 1:
                expiration_message = f"{pantry_item['ingredient_name']} expires tomorrow."
            else:
                expiration_message = (
                    f"{pantry_item['ingredient_name']} expires in {days_until_expiration} days "
                    f"on {expiration_date.isoformat()}."
                )

    desired_notifications: dict[tuple[int, str], str] = {}
    for member in members:
        user_id = member["user_id"]
        if low_stock_message:
            desired_notifications[(user_id, "low_stock")] = low_stock_message
        if expiration_message:
            desired_notifications[(user_id, "expiring_soon")] = expiration_message

    existing_by_key: dict[tuple[int, str], list[dict[str, Any]]] = defaultdict(list)
    for notification in existing_notifications:
        existing_by_key[(notification["user_id"], notification["type"])].append(dict(notification))

    all_keys = set(existing_by_key) | set(desired_notifications)
    for key in all_keys:
        notifications = existing_by_key.get(key, [])
        desired_message = desired_notifications.get(key)

        if not desired_message:
            for notification in notifications:
                connection.execute(
                    text("DELETE FROM notifications WHERE id = :notification_id"),
                    {"notification_id": notification["id"]},
                )
            continue

        if not notifications:
            connection.execute(
                text(
                    """
                    INSERT INTO notifications (user_id, pantry_item_id, type, message, is_read)
                    VALUES (:user_id, :pantry_item_id, :notification_type, :message, FALSE)
                    """
                ),
                {
                    "user_id": key[0],
                    "pantry_item_id": pantry_item_id,
                    "notification_type": key[1],
                    "message": desired_message,
                },
            )
            continue

        current_notification = notifications[0]
        for duplicate in notifications[1:]:
            connection.execute(
                text("DELETE FROM notifications WHERE id = :notification_id"),
                {"notification_id": duplicate["id"]},
            )

        if current_notification["message"] != desired_message:
            connection.execute(
                text(
                    """
                    UPDATE notifications
                    SET message = :message, is_read = FALSE
                    WHERE id = :notification_id
                    """
                ),
                {
                    "notification_id": current_notification["id"],
                    "message": desired_message,
                },
            )


def sync_notifications_for_user_pantries(connection: Any, user_id: int) -> None:
    pantry_item_ids = connection.execute(
        text(
            """
            SELECT DISTINCT pi.id
            FROM pantry_items pi
            JOIN pantry_members pm ON pm.pantry_id = pi.pantry_id
            WHERE pm.user_id = :user_id
            """
        ),
        {"user_id": user_id},
    ).scalars().all()
    for pantry_item_id in pantry_item_ids:
        sync_pantry_item_notifications(connection, pantry_item_id)


async def get_recipe_matches(pantry_id: int, only_feasible: bool) -> list[dict[str, Any]]:
    rows = await db_fetch_all(
        """
        SELECT r.id AS recipe_id, r.title, r.description, r.user_id, r.is_published,
               r.prep_time_minutes, r.cook_time_minutes, r.servings,
               c.name AS cuisine_name,
               COUNT(ri.id) AS total_ingredients,
               SUM(
                   CASE
                       WHEN ri.is_optional = TRUE THEN 1
                       WHEN pi.quantity IS NOT NULL AND pi.quantity >= ri.quantity THEN 1
                       ELSE 0
                   END
               ) AS covered_ingredients
        FROM recipes r
        JOIN recipe_ingredients ri ON ri.recipe_id = r.id
        LEFT JOIN pantry_items pi
               ON pi.ingredient_id = ri.ingredient_id
              AND pi.pantry_id = :pantry_id
        LEFT JOIN cuisines c ON c.id = r.cuisine_id
        WHERE r.is_deleted = FALSE AND r.is_published = TRUE
        GROUP BY r.id, r.title, r.description, r.user_id, r.is_published,
                 r.prep_time_minutes, r.cook_time_minutes, r.servings, c.name
        ORDER BY covered_ingredients DESC, total_ingredients ASC, r.title
        """,
        {"pantry_id": pantry_id},
    )
    enriched: list[dict[str, Any]] = []
    for row in rows:
        total = int(row["total_ingredients"] or 0)
        covered = int(row["covered_ingredients"] or 0)
        if total == 0:
            continue
        feasible = covered >= total
        if only_feasible and not feasible:
            continue
        row["coverage_ratio"] = round(covered / total, 3)
        row["feasible"] = feasible
        enriched.append(row)
    return enriched


async def build_recipe_shopping_plan(
    recipe_id: int,
    viewer_id: int,
    pantry_id: int | None,
    city: str | None,
    latitude: float | None,
    longitude: float | None,
    sort_by: Literal["price", "distance"],
) -> dict[str, Any]:
    recipe = await get_recipe_detail(recipe_id, viewer_id)
    missing_ingredients = await db_fetch_all(
        f"""
        SELECT ri.ingredient_id, i.name AS ingredient_name, ri.quantity AS required_quantity,
               ri.unit, {unit_allows_decimal_sql("ri.unit")} AS unit_allows_decimal,
               COALESCE(pi.quantity, 0) AS pantry_quantity,
               GREATEST(ri.quantity - COALESCE(pi.quantity, 0), 0) AS missing_quantity
        FROM recipe_ingredients ri
        JOIN ingredients i ON i.id = ri.ingredient_id
        LEFT JOIN pantry_items pi
               ON pi.ingredient_id = ri.ingredient_id
              AND (:pantry_id IS NOT NULL AND pi.pantry_id = :pantry_id)
        WHERE ri.recipe_id = :recipe_id AND ri.is_optional = FALSE
        ORDER BY i.name
        """,
        {"recipe_id": recipe_id, "pantry_id": pantry_id},
    )
    missing_ingredients = [item for item in missing_ingredients if float(item["missing_quantity"]) > 0]

    if not missing_ingredients:
        return {
            "recipe": recipe,
            "missing_ingredients": [],
            "ingredient_sources": [],
            "supermarkets": [],
        }

    ingredient_ids = [str(item["ingredient_id"]) for item in missing_ingredients]
    city_clause = " AND s.city = :city" if city else ""
    price_rows = await db_fetch_all(
        f"""
        SELECT sp.id, sp.supermarket_id, s.chain_name, s.branch_name, s.city, s.latitude, s.longitude,
               sp.ingredient_id, i.name AS ingredient_name, sp.product_name, sp.price,
               sp.package_quantity, sp.package_unit,
               {unit_allows_decimal_sql("sp.package_unit")} AS package_unit_allows_decimal,
               sp.price_per_unit, sp.product_url
        FROM supermarket_prices sp
        JOIN supermarkets s ON s.id = sp.supermarket_id
        JOIN ingredients i ON i.id = sp.ingredient_id
        WHERE sp.ingredient_id IN ({",".join(ingredient_ids)}){city_clause}
        ORDER BY sp.price_per_unit ASC, s.chain_name ASC
        """,
        {"city": city} if city else None,
    )

    missing_by_id = {item["ingredient_id"]: item for item in missing_ingredients}
    ingredient_sources: list[dict[str, Any]] = []
    grouped_supermarkets: dict[int, dict[str, Any]] = {}
    cheapest_by_ingredient: dict[int, dict[str, Any]] = {}

    for row in price_rows:
        ingredient_id = row["ingredient_id"]
        missing = float(missing_by_id[ingredient_id]["missing_quantity"])
        estimated_cost = round(float(row["price_per_unit"]) * missing, 2)
        distance_km = None
        if latitude is not None and longitude is not None and row["latitude"] is not None and row["longitude"] is not None:
            distance_km = round(
                math.sqrt(
                    (float(row["latitude"]) - latitude) ** 2 + (float(row["longitude"]) - longitude) ** 2
                )
                * 111,
                2,
            )
        source = {
            **row,
            "missing_quantity": missing,
            "estimated_cost": estimated_cost,
            "distance_km": distance_km,
        }
        ingredient_sources.append(source)
        if ingredient_id not in cheapest_by_ingredient:
            cheapest_by_ingredient[ingredient_id] = source

        supermarket = grouped_supermarkets.setdefault(
            row["supermarket_id"],
            {
                "supermarket_id": row["supermarket_id"],
                "chain_name": row["chain_name"],
                "branch_name": row["branch_name"],
                "city": row["city"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "distance_km": distance_km,
                "estimated_total_price": 0.0,
                "ingredients_available": 0,
            },
        )
        supermarket["estimated_total_price"] = round(supermarket["estimated_total_price"] + estimated_cost, 2)
        supermarket["ingredients_available"] += 1

    supermarkets = list(grouped_supermarkets.values())
    if sort_by == "distance":
        supermarkets.sort(key=lambda item: (item["distance_km"] is None, item["distance_km"] or 10**9))
    else:
        supermarkets.sort(key=lambda item: (item["estimated_total_price"], item["chain_name"]))

    return {
        "recipe": recipe,
        "missing_ingredients": missing_ingredients,
        "ingredient_sources": list(cheapest_by_ingredient.values()),
        "supermarkets": supermarkets,
    }


def register_user_sync(connection: Any, payload: RegisterPayload) -> dict[str, Any]:
    result = connection.execute(
        text(
            """
            INSERT INTO users (
                username, email, password_hash, full_name, avatar_url,
                is_active, email_verified
            )
            VALUES (
                :username, :email, :password_hash, :full_name, :avatar_url,
                TRUE, FALSE
            )
            """
        ),
        {
            "username": payload.username,
            "email": payload.email,
            "password_hash": hash_password(payload.password),
            "full_name": payload.full_name,
            "avatar_url": payload.avatar_url,
        },
    )
    user_id = result.lastrowid
    pantry_result = connection.execute(
        text("INSERT INTO pantries (name, owner_id) VALUES ('My Pantry', :owner_id)"),
        {"owner_id": user_id},
    )
    pantry_id = pantry_result.lastrowid
    connection.execute(
        text("INSERT INTO pantry_members (pantry_id, user_id, role) VALUES (:pantry_id, :user_id, 'owner')"),
        {"pantry_id": pantry_id, "user_id": user_id},
    )
    session = create_session(connection, user_id)
    user = connection.execute(
        text(
            """
            SELECT id, username, email, full_name, avatar_url, is_active, email_verified,
                   created_at, updated_at
            FROM users
            WHERE id = :user_id
            """
        ),
        {"user_id": user_id},
    ).mappings().first()
    return {"user": public_user_row(dict(user)), "session": session, "default_pantry_id": pantry_id}


def login_user_sync(connection: Any, payload: LoginPayload) -> dict[str, Any]:
    row = connection.execute(
        text(
            """
            SELECT id, username, email, password_hash, full_name, avatar_url,
                   is_active, email_verified, created_at, updated_at
            FROM users
            WHERE username = :identifier OR email = :identifier
            """
        ),
        {"identifier": payload.identifier},
    ).mappings().first()
    if row is None or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials.")
    user = dict(row)
    if not user["is_active"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive.")
    session = create_session(connection, user["id"])
    pantry = connection.execute(
        text(
            """
            SELECT pantry_id
            FROM pantry_members
            WHERE user_id = :user_id
            ORDER BY pantry_id
            LIMIT 1
            """
        ),
        {"user_id": user["id"]},
    ).mappings().first()
    return {
        "user": public_user_row(user),
        "session": session,
        "default_pantry_id": pantry["pantry_id"] if pantry else None,
    }


@app.get("/")
async def read_root() -> dict[str, str]:
    return {
        "name": "SmartPantry API",
        "docs": "/api/docs",
        "openapi": "/api/openapi.json",
    }


@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterPayload) -> dict[str, Any]:
    return await db_transaction(register_user_sync, payload)


@app.post("/auth/login")
async def login(payload: LoginPayload) -> dict[str, Any]:
    return await db_transaction(login_user_sync, payload)


@app.get("/auth/me")
async def auth_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return current_user


@app.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(authorization: str | None = Header(default=None)) -> Response:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token.")
    access_token = authorization.split(" ", 1)[1].strip()

    def logout_sync(connection: Any) -> None:
        connection.execute(
            text(
                """
                UPDATE user_sessions
                SET revoked = TRUE
                WHERE access_token_hash = :access_token_hash
                """
            ),
            {"access_token_hash": token_hash(access_token)},
        )

    await db_transaction(logout_sync)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/units")
async def list_units() -> list[dict[str, Any]]:
    return await list_unit_options()


@app.get("/users")
async def list_users(
    q: str | None = None,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {"current_user_id": current_user["id"]}
    filter_clause = "WHERE id <> :current_user_id"
    if q:
        filter_clause += " AND (username LIKE :query OR email LIKE :query OR full_name LIKE :query)"
        params["query"] = f"%{q}%"
    rows = await db_fetch_all(
        f"""
        SELECT id, username, email, full_name, avatar_url, is_active, email_verified,
               created_at, updated_at
        FROM users
        {filter_clause}
        ORDER BY username
        """,
        params,
    )
    return [public_user_row(row) for row in rows]


@app.get("/ingredients")
async def list_ingredients(
    q: str | None = None,
    category: str | None = None,
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {}
    filters = []
    if q:
        filters.append("(name LIKE :query OR category LIKE :query)")
        params["query"] = f"%{q}%"
    if category:
        filters.append("category = :category")
        params["category"] = category
    where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""
    return await db_fetch_all(
        f"""
        SELECT id, name, name_normalized, category, unit_type, default_unit,
               {unit_allows_decimal_sql("default_unit")} AS default_unit_allows_decimal,
               image_url, created_at
        FROM ingredients
        {where_clause}
        ORDER BY name
        """,
        params or None,
    )


@app.post("/ingredients", status_code=status.HTTP_201_CREATED)
async def create_ingredient(
    payload: IngredientPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    del current_user

    def create_ingredient_sync(connection: Any) -> dict[str, Any]:
        default_unit = get_unit_definition_sync(connection, payload.default_unit)
        category_name = get_ingredient_category_sync(connection, payload.category)["name"] if payload.category else None
        result = connection.execute(
            text(
                """
                INSERT INTO ingredients (
                    name, name_normalized, category, unit_type, default_unit, image_url
                )
                VALUES (
                    :name, :name_normalized, :category, :unit_type, :default_unit, :image_url
                )
                """
            ),
            {
                **payload.model_dump(),
                "category": category_name,
                "name_normalized": payload.name.strip().lower(),
                "default_unit": default_unit["name"],
            },
        )
        ingredient_id = result.lastrowid
        row = connection.execute(
            text(
                f"""
                SELECT id, name, name_normalized, category, unit_type, default_unit,
                       {unit_allows_decimal_sql("default_unit")} AS default_unit_allows_decimal,
                       image_url, created_at
                FROM ingredients
                WHERE id = :ingredient_id
                """
            ),
            {"ingredient_id": ingredient_id},
        ).mappings().first()
        return dict(row)

    return await db_transaction(create_ingredient_sync)


@app.get("/ingredient-categories")
async def list_ingredient_categories() -> list[dict[str, Any]]:
    return await db_fetch_all("SELECT id, name, description FROM ingredient_categories ORDER BY name")


@app.get("/pantries")
async def list_pantries(current_user: dict[str, Any] = Depends(get_current_user)) -> list[dict[str, Any]]:
    return await db_fetch_all(
        """
        SELECT p.id, p.name, p.owner_id, pm.role, p.created_at, p.updated_at,
               COUNT(pi.id) AS item_count
        FROM pantries p
        JOIN pantry_members pm ON pm.pantry_id = p.id AND pm.user_id = :user_id
        LEFT JOIN pantry_items pi ON pi.pantry_id = p.id
        WHERE p.owner_id IS NOT NULL
        GROUP BY p.id, p.name, p.owner_id, pm.role, p.created_at, p.updated_at
        ORDER BY p.id
        """,
        {"user_id": current_user["id"]},
    )


@app.post("/pantries", status_code=status.HTTP_201_CREATED)
async def create_pantry(
    payload: PantryPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    def create_pantry_sync(connection: Any) -> dict[str, Any]:
        result = connection.execute(
            text("INSERT INTO pantries (name, owner_id) VALUES (:name, :owner_id)"),
            {"name": payload.name, "owner_id": current_user["id"]},
        )
        pantry_id = result.lastrowid
        connection.execute(
            text("INSERT INTO pantry_members (pantry_id, user_id, role) VALUES (:pantry_id, :user_id, 'owner')"),
            {"pantry_id": pantry_id, "user_id": current_user["id"]},
        )
        row = connection.execute(
            text(
                """
                SELECT id, name, owner_id, created_at, updated_at
                FROM pantries
                WHERE id = :pantry_id
                """
            ),
            {"pantry_id": pantry_id},
        ).mappings().first()
        return dict(row)

    return await db_transaction(create_pantry_sync)


@app.get("/pantries/{pantry_id}")
async def get_pantry(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return await ensure_pantry_access(pantry_id, current_user["id"])


@app.get("/pantries/{pantry_id}/members")
async def list_pantry_members(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    return await db_fetch_all(
        """
        SELECT pm.pantry_id, pm.user_id, pm.role, pm.joined_at,
               u.username, u.email, u.full_name
        FROM pantry_members pm
        JOIN users u ON u.id = pm.user_id
        WHERE pm.pantry_id = :pantry_id
        ORDER BY pm.role DESC, u.username
        """,
        {"pantry_id": pantry_id},
    )


@app.post("/pantries/{pantry_id}/members", status_code=status.HTTP_201_CREATED)
async def create_pantry_member(
    pantry_id: int,
    payload: PantryMemberPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    pantry = await ensure_pantry_editor(pantry_id, current_user["id"])
    if pantry["role"] != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners can manage members.")

    def create_member_sync(connection: Any) -> dict[str, Any]:
        connection.execute(
            text(
                """
                INSERT INTO pantry_members (pantry_id, user_id, role)
                VALUES (:pantry_id, :user_id, :role)
                """
            ),
            {"pantry_id": pantry_id, "user_id": payload.user_id, "role": payload.role},
        )
        row = connection.execute(
            text(
                """
                SELECT pm.pantry_id, pm.user_id, pm.role, pm.joined_at,
                       u.username, u.email, u.full_name
                FROM pantry_members pm
                JOIN users u ON u.id = pm.user_id
                WHERE pm.pantry_id = :pantry_id AND pm.user_id = :user_id
                """
            ),
            {"pantry_id": pantry_id, "user_id": payload.user_id},
        ).mappings().first()
        return dict(row)

    return await db_transaction(create_member_sync)


@app.delete("/pantries/{pantry_id}/members/{member_user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_pantry_member(
    pantry_id: int,
    member_user_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> Response:
    pantry = await ensure_pantry_editor(pantry_id, current_user["id"])
    if pantry["role"] != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners can remove members.")
    if member_user_id == pantry["owner_id"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot remove the pantry owner.")

    def delete_member_sync(connection: Any) -> None:
        connection.execute(
            text("DELETE FROM pantry_members WHERE pantry_id = :pantry_id AND user_id = :user_id"),
            {"pantry_id": pantry_id, "user_id": member_user_id},
        )

    await db_transaction(delete_member_sync)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/pantries/{pantry_id}/invitations")
async def list_pantry_invitations(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    return await db_fetch_all(
        """
        SELECT id, pantry_id, invited_by, invited_email, invite_token, role, status, expires_at, created_at
        FROM pantry_invitations
        WHERE pantry_id = :pantry_id
        ORDER BY created_at DESC
        """,
        {"pantry_id": pantry_id},
    )


@app.post("/pantries/{pantry_id}/invitations", status_code=status.HTTP_201_CREATED)
async def create_pantry_invitation(
    pantry_id: int,
    payload: PantryInvitationPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    pantry = await ensure_pantry_editor(pantry_id, current_user["id"])
    expires_at = payload.expires_at or (now_utc() + REFRESH_TOKEN_TTL)
    invited_email = payload.invited_email.strip().lower()

    def create_invitation_sync(connection: Any) -> dict[str, Any]:
        invited_user = connection.execute(
            text(
                """
                SELECT id, username, email
                FROM users
                WHERE LOWER(email) = :invited_email AND is_active = TRUE
                LIMIT 1
                """
            ),
            {"invited_email": invited_email},
        ).mappings().first()
        if invited_user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active user is registered with that email.",
            )

        existing_member = connection.execute(
            text(
                """
                SELECT role
                FROM pantry_members
                WHERE pantry_id = :pantry_id AND user_id = :user_id
                LIMIT 1
                """
            ),
            {"pantry_id": pantry_id, "user_id": invited_user["id"]},
        ).mappings().first()
        if existing_member is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That user is already a member of this pantry.",
            )

        result = connection.execute(
            text(
                """
                INSERT INTO pantry_invitations (
                    pantry_id, invited_by, invited_email, invite_token, role, status, expires_at
                )
                VALUES (
                    :pantry_id, :invited_by, :invited_email, :invite_token, :role, 'accepted', :expires_at
                )
                """
            ),
            {
                "pantry_id": pantry_id,
                "invited_by": current_user["id"],
                "invited_email": invited_user["email"],
                "invite_token": generate_token(),
                "role": payload.role,
                "expires_at": expires_at,
            },
        )
        connection.execute(
            text(
                """
                INSERT INTO pantry_members (pantry_id, user_id, role)
                VALUES (:pantry_id, :user_id, :role)
                """
            ),
            {"pantry_id": pantry_id, "user_id": invited_user["id"], "role": payload.role},
        )
        connection.execute(
            text(
                """
                INSERT INTO notifications (user_id, pantry_item_id, type, message, is_read)
                VALUES (:user_id, NULL, 'pantry_invite', :message, FALSE)
                """
            ),
            {
                "user_id": invited_user["id"],
                "message": (
                    f"{current_user['username']} added you to pantry "
                    f"'{pantry['name']}' as {payload.role}."
                ),
            },
        )
        invitation_id = result.lastrowid
        row = connection.execute(
            text("SELECT * FROM pantry_invitations WHERE id = :invitation_id"),
            {"invitation_id": invitation_id},
        ).mappings().first()
        return dict(row)

    return await db_transaction(create_invitation_sync)


@app.get("/pantries/{pantry_id}/items")
async def list_pantry_items(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    return await get_pantry_items_for_export(pantry_id)


@app.post("/pantries/{pantry_id}/items", status_code=status.HTTP_201_CREATED)
async def create_pantry_item(
    pantry_id: int,
    payload: PantryItemPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    await ensure_pantry_editor(pantry_id, current_user["id"])

    def create_pantry_item_sync(connection: Any) -> dict[str, Any]:
        unit_row = validate_pantry_item_payload_sync(connection, payload.quantity, payload.unit, payload.low_stock_threshold)
        connection.execute(
            text(
                """
                INSERT INTO pantry_items (
                    pantry_id, ingredient_id, quantity, unit, low_stock_threshold, expiration_date
                )
                VALUES (
                    :pantry_id, :ingredient_id, :quantity, :unit, :low_stock_threshold, :expiration_date
                )
                ON DUPLICATE KEY UPDATE
                    quantity = VALUES(quantity),
                    unit = VALUES(unit),
                    low_stock_threshold = VALUES(low_stock_threshold),
                    expiration_date = VALUES(expiration_date)
                """
            ),
            {"pantry_id": pantry_id, **payload.model_dump(), "unit": unit_row["name"]},
        )
        row = connection.execute(
            text(
                f"""
                SELECT pi.id, pi.pantry_id, pi.ingredient_id, i.name AS ingredient_name, i.category,
                       pi.quantity, pi.unit, {unit_allows_decimal_sql("pi.unit")} AS unit_allows_decimal,
                       pi.low_stock_threshold, pi.expiration_date, pi.updated_at
                FROM pantry_items pi
                JOIN ingredients i ON i.id = pi.ingredient_id
                WHERE pi.pantry_id = :pantry_id AND pi.ingredient_id = :ingredient_id
                """
            ),
            {"pantry_id": pantry_id, "ingredient_id": payload.ingredient_id},
        ).mappings().first()
        sync_pantry_item_notifications(connection, row["id"])
        return dict(row)

    return await db_transaction(create_pantry_item_sync)


@app.put("/pantries/{pantry_id}/items/{item_id}")
async def update_pantry_item(
    pantry_id: int,
    item_id: int,
    payload: PantryItemUpdatePayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    await ensure_pantry_editor(pantry_id, current_user["id"])

    def update_pantry_item_sync(connection: Any) -> dict[str, Any]:
        existing = connection.execute(
            text("SELECT * FROM pantry_items WHERE id = :item_id AND pantry_id = :pantry_id"),
            {"item_id": item_id, "pantry_id": pantry_id},
        ).mappings().first()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pantry item not found.")
        update_data = dict(existing)
        for key, value in payload.model_dump(exclude_unset=True).items():
            update_data[key] = value
        unit_row = validate_pantry_item_payload_sync(
            connection,
            float(update_data["quantity"]),
            str(update_data["unit"]),
            float(update_data["low_stock_threshold"]) if update_data["low_stock_threshold"] is not None else None,
        )
        connection.execute(
            text(
                """
                UPDATE pantry_items
                SET quantity = :quantity,
                    unit = :unit,
                    low_stock_threshold = :low_stock_threshold,
                    expiration_date = :expiration_date
                WHERE id = :item_id
                """
            ),
            {
                "item_id": item_id,
                "quantity": update_data["quantity"],
                "unit": unit_row["name"],
                "low_stock_threshold": update_data["low_stock_threshold"],
                "expiration_date": update_data["expiration_date"],
            },
        )
        sync_pantry_item_notifications(connection, item_id)
        row = connection.execute(
            text(
                f"""
                SELECT pi.id, pi.pantry_id, pi.ingredient_id, i.name AS ingredient_name, i.category,
                       pi.quantity, pi.unit, {unit_allows_decimal_sql("pi.unit")} AS unit_allows_decimal,
                       pi.low_stock_threshold, pi.expiration_date, pi.updated_at
                FROM pantry_items pi
                JOIN ingredients i ON i.id = pi.ingredient_id
                WHERE pi.id = :item_id
                """
            ),
            {"item_id": item_id},
        ).mappings().first()
        return dict(row)

    return await db_transaction(update_pantry_item_sync)


@app.delete("/pantries/{pantry_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_pantry_item(
    pantry_id: int,
    item_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> Response:
    await ensure_pantry_editor(pantry_id, current_user["id"])

    def delete_pantry_item_sync(connection: Any) -> None:
        connection.execute(
            text(
                """
                DELETE FROM notifications
                WHERE pantry_item_id = :item_id AND type IN ('low_stock', 'expiring_soon')
                """
            ),
            {"item_id": item_id},
        )
        connection.execute(
            text("DELETE FROM pantry_items WHERE id = :item_id AND pantry_id = :pantry_id"),
            {"item_id": item_id, "pantry_id": pantry_id},
        )

    await db_transaction(delete_pantry_item_sync)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/pantries/{pantry_id}/feasible-recipes")
async def feasible_recipes(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    return await get_recipe_matches(pantry_id, only_feasible=True)


@app.get("/pantries/{pantry_id}/recommended-recipes")
async def recommended_recipes(
    pantry_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    return await get_recipe_matches(pantry_id, only_feasible=False)


@app.get("/notifications")
async def list_notifications(
    unread_only: bool = False,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    await db_transaction(sync_notifications_for_user_pantries, current_user["id"])
    filter_clause = "AND is_read = FALSE" if unread_only else ""
    return await db_fetch_all(
        f"""
        SELECT n.id, n.user_id, n.pantry_item_id, pi.pantry_id, i.name AS ingredient_name,
               n.type, n.message, n.is_read, n.created_at
        FROM notifications n
        LEFT JOIN pantry_items pi ON pi.id = n.pantry_item_id
        LEFT JOIN ingredients i ON i.id = pi.ingredient_id
        WHERE n.user_id = :user_id {filter_clause}
        ORDER BY n.created_at DESC
        """,
        {"user_id": current_user["id"]},
    )


@app.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    def mark_read_sync(connection: Any) -> dict[str, Any]:
        connection.execute(
            text(
                """
                UPDATE notifications
                SET is_read = TRUE
                WHERE id = :notification_id AND user_id = :user_id
                """
            ),
            {"notification_id": notification_id, "user_id": current_user["id"]},
        )
        row = connection.execute(
            text(
                """
                SELECT n.id, n.user_id, n.pantry_item_id, pi.pantry_id, i.name AS ingredient_name,
                       n.type, n.message, n.is_read, n.created_at
                FROM notifications n
                LEFT JOIN pantry_items pi ON pi.id = n.pantry_item_id
                LEFT JOIN ingredients i ON i.id = pi.ingredient_id
                WHERE n.id = :notification_id
                """
            ),
            {"notification_id": notification_id},
        ).mappings().first()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
        return dict(row)

    return await db_transaction(mark_read_sync)


@app.get("/recipes")
async def list_recipes(
    mine: bool = False,
    pantry_id: int | None = None,
    q: str | None = None,
    cuisine_id: int | None = None,
    dietary_restriction_id: int | None = None,
    published_only: bool = False,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {"current_user_id": current_user["id"]}
    filters = ["r.is_deleted = FALSE"]
    if mine:
        filters.append("r.user_id = :current_user_id")
    elif published_only:
        filters.append("r.is_published = TRUE")
    else:
        filters.append("(r.is_published = TRUE OR r.user_id = :current_user_id)")
    if q:
        filters.append("(r.title LIKE :query OR r.description LIKE :query)")
        params["query"] = f"%{q}%"
    if cuisine_id:
        filters.append("r.cuisine_id = :cuisine_id")
        params["cuisine_id"] = cuisine_id
    if dietary_restriction_id:
        filters.append(
            """
            EXISTS (
                SELECT 1
                FROM recipe_dietary rd
                WHERE rd.recipe_id = r.id AND rd.dietary_restriction_id = :dietary_restriction_id
            )
            """
        )
        params["dietary_restriction_id"] = dietary_restriction_id

    recipes = await db_fetch_all(
        f"""
        SELECT r.id, r.user_id, u.username AS author_username, r.title, r.description, r.instructions,
               r.prep_time_minutes, r.cook_time_minutes, r.servings, r.cuisine_id, c.name AS cuisine_name,
               r.image_url, r.is_published, r.created_at, r.updated_at
        FROM recipes r
        JOIN users u ON u.id = r.user_id
        LEFT JOIN cuisines c ON c.id = r.cuisine_id
        WHERE {' AND '.join(filters)}
        ORDER BY r.updated_at DESC
        """,
        params,
    )
    if pantry_id is not None:
        matches = await get_recipe_matches(pantry_id, only_feasible=False)
        coverage_by_recipe = {row["recipe_id"]: row for row in matches}
        for recipe in recipes:
            match = coverage_by_recipe.get(recipe["id"])
            recipe["coverage_ratio"] = match["coverage_ratio"] if match else 0
            recipe["feasible"] = bool(match and match["feasible"])
        recipes.sort(key=lambda item: (item.get("coverage_ratio", 0), item["updated_at"]), reverse=True)
    return recipes


@app.post("/recipes", status_code=status.HTTP_201_CREATED)
async def create_recipe(
    payload: RecipePayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    def create_recipe_sync(connection: Any) -> int:
        validate_recipe_payload_sync(connection, payload)
        result = connection.execute(
            text(
                """
                INSERT INTO recipes (
                    user_id, title, description, instructions, prep_time_minutes,
                    cook_time_minutes, servings, cuisine_id, image_url, is_published
                )
                VALUES (
                    :user_id, :title, :description, :instructions, :prep_time_minutes,
                    :cook_time_minutes, :servings, :cuisine_id, :image_url, :is_published
                )
                """
            ),
            {
                **payload.model_dump(exclude={"ingredients", "dietary_restriction_ids"}),
                "user_id": current_user["id"],
            },
        )
        recipe_id = result.lastrowid
        for ingredient in payload.ingredients:
            ingredient_unit = get_unit_definition_sync(connection, ingredient.unit)
            connection.execute(
                text(
                    """
                    INSERT INTO recipe_ingredients (
                        recipe_id, ingredient_id, quantity, unit, is_optional, notes
                    )
                    VALUES (
                        :recipe_id, :ingredient_id, :quantity, :unit, :is_optional, :notes
                    )
                    """
                ),
                {"recipe_id": recipe_id, **ingredient.model_dump(), "unit": ingredient_unit["name"]},
            )
        for dietary_restriction_id in payload.dietary_restriction_ids:
            connection.execute(
                text(
                    """
                    INSERT INTO recipe_dietary (recipe_id, dietary_restriction_id)
                    VALUES (:recipe_id, :dietary_restriction_id)
                    """
                ),
                {"recipe_id": recipe_id, "dietary_restriction_id": dietary_restriction_id},
            )
        return recipe_id

    recipe_id = await db_transaction(create_recipe_sync)
    return await get_recipe_detail(recipe_id, current_user["id"])


@app.get("/recipes/{recipe_id}")
async def get_recipe(
    recipe_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return await get_recipe_detail(recipe_id, current_user["id"])


@app.put("/recipes/{recipe_id}")
async def update_recipe(
    recipe_id: int,
    payload: RecipePayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    await ensure_recipe_owner(recipe_id, current_user["id"])

    def update_recipe_sync(connection: Any) -> None:
        validate_recipe_payload_sync(connection, payload)
        connection.execute(
            text(
                """
                UPDATE recipes
                SET title = :title,
                    description = :description,
                    instructions = :instructions,
                    prep_time_minutes = :prep_time_minutes,
                    cook_time_minutes = :cook_time_minutes,
                    servings = :servings,
                    cuisine_id = :cuisine_id,
                    image_url = :image_url,
                    is_published = :is_published
                WHERE id = :recipe_id
                """
            ),
            {"recipe_id": recipe_id, **payload.model_dump(exclude={"ingredients", "dietary_restriction_ids"})},
        )
        connection.execute(text("DELETE FROM recipe_ingredients WHERE recipe_id = :recipe_id"), {"recipe_id": recipe_id})
        connection.execute(text("DELETE FROM recipe_dietary WHERE recipe_id = :recipe_id"), {"recipe_id": recipe_id})
        for ingredient in payload.ingredients:
            ingredient_unit = get_unit_definition_sync(connection, ingredient.unit)
            connection.execute(
                text(
                    """
                    INSERT INTO recipe_ingredients (
                        recipe_id, ingredient_id, quantity, unit, is_optional, notes
                    )
                    VALUES (
                        :recipe_id, :ingredient_id, :quantity, :unit, :is_optional, :notes
                    )
                    """
                ),
                {"recipe_id": recipe_id, **ingredient.model_dump(), "unit": ingredient_unit["name"]},
            )
        for dietary_restriction_id in payload.dietary_restriction_ids:
            connection.execute(
                text(
                    """
                    INSERT INTO recipe_dietary (recipe_id, dietary_restriction_id)
                    VALUES (:recipe_id, :dietary_restriction_id)
                    """
                ),
                {"recipe_id": recipe_id, "dietary_restriction_id": dietary_restriction_id},
            )

    await db_transaction(update_recipe_sync)
    return await get_recipe_detail(recipe_id, current_user["id"])


@app.delete("/recipes/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recipe(
    recipe_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> Response:
    await ensure_recipe_owner(recipe_id, current_user["id"])

    def delete_recipe_sync(connection: Any) -> None:
        connection.execute(
            text(
                """
                UPDATE recipes
                SET is_deleted = TRUE, is_published = FALSE
                WHERE id = :recipe_id
                """
            ),
            {"recipe_id": recipe_id},
        )

    await db_transaction(delete_recipe_sync)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/recipes/{recipe_id}/publish")
async def publish_recipe(
    recipe_id: int,
    payload: RecipePublishPayload,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    await ensure_recipe_owner(recipe_id, current_user["id"])

    def publish_recipe_sync(connection: Any) -> None:
        connection.execute(
            text("UPDATE recipes SET is_published = :is_published WHERE id = :recipe_id"),
            {"recipe_id": recipe_id, "is_published": payload.is_published},
        )

    await db_transaction(publish_recipe_sync)
    return await get_recipe_detail(recipe_id, current_user["id"])


@app.get("/recipes/{recipe_id}/shopping-plan")
async def recipe_shopping_plan(
    recipe_id: int,
    pantry_id: int | None = None,
    city: str | None = None,
    latitude: float | None = None,
    longitude: float | None = None,
    sort_by: Literal["price", "distance"] = "price",
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    if pantry_id is not None:
        await ensure_pantry_access(pantry_id, current_user["id"])
    return await build_recipe_shopping_plan(recipe_id, current_user["id"], pantry_id, city, latitude, longitude, sort_by)


@app.get("/supermarkets")
async def list_supermarkets(
    q: str | None = None,
    city: str | None = None,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    del current_user
    filters = []
    params: dict[str, Any] = {}
    if q:
        filters.append("(chain_name LIKE :query OR branch_name LIKE :query)")
        params["query"] = f"%{q}%"
    if city:
        filters.append("city = :city")
        params["city"] = city
    where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""
    return await db_fetch_all(
        f"""
        SELECT id, chain_name, branch_name, address, city, country,
               latitude, longitude, website_url, created_at
        FROM supermarkets
        {where_clause}
        ORDER BY chain_name, branch_name
        """,
        params or None,
    )


@app.get("/supermarket-prices")
async def list_supermarket_prices(
    ingredient_id: int | None = None,
    ingredient_name: str | None = None,
    city: str | None = None,
    sort_by: Literal["price", "name"] = "price",
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    del current_user
    filters = []
    params: dict[str, Any] = {}
    if ingredient_id is not None:
        filters.append("sp.ingredient_id = :ingredient_id")
        params["ingredient_id"] = ingredient_id
    if ingredient_name:
        filters.append("i.name LIKE :ingredient_name")
        params["ingredient_name"] = f"%{ingredient_name}%"
    if city:
        filters.append("s.city = :city")
        params["city"] = city
    where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""
    order_clause = "ORDER BY sp.price_per_unit ASC, s.chain_name" if sort_by == "price" else "ORDER BY s.chain_name, sp.price_per_unit"
    return await db_fetch_all(
        f"""
        SELECT sp.id, sp.supermarket_id, s.chain_name, s.branch_name, s.city,
               sp.ingredient_id, i.name AS ingredient_name, sp.product_name,
               sp.price, sp.package_quantity, sp.package_unit,
               {unit_allows_decimal_sql("sp.package_unit")} AS package_unit_allows_decimal,
               sp.price_per_unit,
               sp.product_url, sp.last_updated
        FROM supermarket_prices sp
        JOIN supermarkets s ON s.id = sp.supermarket_id
        JOIN ingredients i ON i.id = sp.ingredient_id
        {where_clause}
        {order_clause}
        """,
        params or None,
    )


@app.get("/cuisines")
async def list_cuisines() -> list[dict[str, Any]]:
    return await db_fetch_all("SELECT id, name, description, flag_emoji FROM cuisines ORDER BY name")


@app.get("/dietary-restrictions")
async def list_dietary_restrictions() -> list[dict[str, Any]]:
    return await db_fetch_all("SELECT id, name, description FROM dietary_restrictions ORDER BY name")


def create_export_job_sync(connection: Any, user_id: int, pantry_id: int, format_name: str) -> int:
    result = connection.execute(
        text(
            """
            INSERT INTO stock_exports (user_id, pantry_id, format, status)
            VALUES (:user_id, :pantry_id, :format, 'pending')
            """
        ),
        {"user_id": user_id, "pantry_id": pantry_id, "format": format_name},
    )
    return result.lastrowid


def process_export_job(export_id: int, pantry_id: int, format_name: str) -> None:
    with engine.begin() as connection:
        connection.execute(
            text("UPDATE stock_exports SET status = 'processing' WHERE id = :export_id"),
            {"export_id": export_id},
        )
        pantry = connection.execute(
            text("SELECT id, name, owner_id, created_at, updated_at FROM pantries WHERE id = :pantry_id"),
            {"pantry_id": pantry_id},
        ).mappings().first()
        items = connection.execute(
            text(
                """
                SELECT pi.id, pi.pantry_id, i.id AS ingredient_id, i.name AS ingredient_name,
                       i.category, pi.quantity, pi.unit, pi.low_stock_threshold,
                       pi.expiration_date, pi.updated_at
                FROM pantry_items pi
                JOIN ingredients i ON i.id = pi.ingredient_id
                WHERE pi.pantry_id = :pantry_id
                ORDER BY i.name
                """
            ),
            {"pantry_id": pantry_id},
        ).mappings().all()
        content = render_export_payload(format_name, dict(pantry), [dict(item) for item in items])
        EXPORT_CACHE[export_id] = content
        connection.execute(
            text(
                """
                UPDATE stock_exports
                SET status = 'completed',
                    file_url = :file_url,
                    completed_at = :completed_at
                WHERE id = :export_id
                """
            ),
            {
                "export_id": export_id,
                "file_url": f"/api/stock-exports/{export_id}/download",
                "completed_at": now_utc(),
            },
        )


@app.post("/pantries/{pantry_id}/exports", status_code=status.HTTP_202_ACCEPTED)
async def create_export_job(
    pantry_id: int,
    payload: ExportPayload,
    background_tasks: BackgroundTasks,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    await ensure_pantry_access(pantry_id, current_user["id"])
    export_id = await db_transaction(create_export_job_sync, current_user["id"], pantry_id, payload.format)
    background_tasks.add_task(process_export_job, export_id, pantry_id, payload.format)
    return {
        "id": export_id,
        "status": "pending",
        "format": payload.format,
        "download_url": f"/api/stock-exports/{export_id}/download",
    }


@app.get("/stock-exports")
async def list_stock_exports(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    rows = await db_fetch_all(
        """
        SELECT id, user_id, pantry_id, format, file_url, status, error_msg, requested_at, completed_at
        FROM stock_exports
        WHERE user_id = :user_id
        ORDER BY requested_at DESC
        """,
        {"user_id": current_user["id"]},
    )
    return [serialize_export_job(row) for row in rows]


@app.get("/stock-exports/{export_id}")
async def get_stock_export(
    export_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    row = await db_fetch_one(
        """
        SELECT id, user_id, pantry_id, format, file_url, status, error_msg, requested_at, completed_at
        FROM stock_exports
        WHERE id = :export_id AND user_id = :user_id
        """,
        {"export_id": export_id, "user_id": current_user["id"]},
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export not found.")
    return serialize_export_job(row)


@app.get("/stock-exports/{export_id}/download")
async def download_stock_export(
    export_id: int,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> Response:
    row = await db_fetch_one(
        """
        SELECT id, user_id, pantry_id, format, status
        FROM stock_exports
        WHERE id = :export_id AND user_id = :user_id
        """,
        {"export_id": export_id, "user_id": current_user["id"]},
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export not found.")
    if row["status"] != "completed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Export is not ready yet.")

    content = await get_export_content(export_id, row["pantry_id"], row["format"])
    media_type = "application/json" if row["format"] == "json" else "text/csv"
    return PlainTextResponse(
        content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="pantry-export-{export_id}.{row["format"]}"'},
    )


@app.get("/reports/low-stock-items")
async def low_stock_report(
    pantry_id: int | None = None,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {"user_id": current_user["id"]}
    pantry_filter = ""
    if pantry_id is not None:
        await ensure_pantry_access(pantry_id, current_user["id"])
        pantry_filter = " AND pantry_id = :pantry_id"
        params["pantry_id"] = pantry_id
    return await db_fetch_all(
        f"""
        SELECT pantry_item_id, pantry_id, user_id, ingredient_name, quantity, unit, low_stock_threshold
        FROM v_low_stock_items
        WHERE user_id = :user_id{pantry_filter}
        ORDER BY pantry_id, ingredient_name
        """,
        params,
    )
