import os
from collections.abc import Callable
from typing import Any
from urllib.parse import quote_plus

from sqlalchemy import create_engine, text


def build_database_url() -> str:
    user = os.getenv("DB_USER", "root")
    password = quote_plus(os.getenv("DB_PASSWORD", ""))
    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "3306")
    name = os.getenv("DB_NAME", "")
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{name}"


engine = create_engine(build_database_url(), pool_pre_ping=True, future=True)


def fetch_all(query: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    with engine.connect() as connection:
        result = connection.execute(text(query), params or {})
        return [dict(row) for row in result.mappings().all()]


def fetch_one(query: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    with engine.connect() as connection:
        row = connection.execute(text(query), params or {}).mappings().first()
        return dict(row) if row else None


def run_transaction(callback: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
    with engine.begin() as connection:
        return callback(connection, *args, **kwargs)
