Perfecto. Te dejo una propuesta de esquema Supabase (PostgreSQL) con RLS, triggers y consultas SQL para cubrir esas user stories.

He hecho estas suposiciones para que funcione bien:
- Supabase Auth (`auth.users`) gestiona usuarios.
- Un “pantry” se modela como `household` compartible entre usuarios.
- Ingredientes y stock usan una unidad base normalizada (si quieres conversiones avanzadas, luego añadimos tabla de conversiones).
- Para “near me” y precios uso PostGIS (`geography`).
- Los precios de supermercados se cargan desde una integración externa (API/scraper), pero la estructura queda lista.

## 1) Esquema base (DDL) para Supabase

Ejecuta esto en el SQL Editor de Supabase (por bloques si prefieres).

```sql
-- =========================================
-- EXTENSIONS
-- =========================================
create extension if not exists pgcrypto;
-- Necesaria para geolocalización (US4.1 / US4.2 / US4.3)
create extension if not exists postgis;

-- =========================================
-- TABLAS CORE
-- =========================================

-- Perfil app (relacionado con auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Hogar / pantry compartido
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Miembros del hogar (US6.1)
create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Preferencias del usuario (US7.1 / US8.2)
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferred_cuisines text[] not null default '{}',
  required_dietary_tags text[] not null default '{}',
  excluded_ingredient_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Catálogo canónico de ingredientes
create table if not exists public.ingredient_catalog (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null unique,
  category text,
  base_unit text not null default 'unit', -- g, ml, unit, etc.
  created_at timestamptz not null default now()
);

-- Alias para búsqueda / normalización opcional
create table if not exists public.ingredient_aliases (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredient_catalog(id) on delete cascade,
  alias text not null unique
);

-- Cuisines (US8.1)
create table if not exists public.cuisines (
  code text primary key,
  label text not null unique
);

-- Etiquetas dietéticas (US8.2)
create table if not exists public.dietary_tags (
  code text primary key,
  label text not null unique
);

-- Recetas (US1.x, US8.x, US9.1)
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  household_id uuid references public.households(id) on delete set null,
  title text not null,
  description text,
  servings integer check (servings is null or servings > 0),
  prep_minutes integer check (prep_minutes is null or prep_minutes >= 0),
  cook_minutes integer check (cook_minutes is null or cook_minutes >= 0),
  cuisine_code text references public.cuisines(code) on delete set null,
  visibility text not null default 'private' check (visibility in ('private', 'household', 'public')),
  is_published boolean not null default false,
  published_at timestamptz,
  search_tsv tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recipes_publish_consistency check (
    (is_published = false and visibility in ('private', 'household'))
    or (is_published = true and visibility = 'public')
  )
);

-- Ingredientes de receta (US1.1 / US1.3 / US3.1 / US4.x)
create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  ingredient_id uuid references public.ingredient_catalog(id) on delete restrict,
  ingredient_text text, -- soporte para ingredientes libres si no están en catálogo
  quantity numeric(12,3),
  unit text,
  optional boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint recipe_ingredients_name_present check (
    ingredient_id is not null or ingredient_text is not null
  )
);

-- Pasos de receta (US1.1 / US1.3)
create table if not exists public.recipe_steps (
  id bigint generated always as identity primary key,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  step_no integer not null check (step_no > 0),
  instruction text not null,
  created_at timestamptz not null default now(),
  unique (recipe_id, step_no)
);

-- Tags dietéticos por receta (US8.2)
create table if not exists public.recipe_dietary_tags (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  tag_code text not null references public.dietary_tags(code) on delete restrict,
  primary key (recipe_id, tag_code)
);

-- Stock / pantry por hogar (US2.x)
create table if not exists public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  ingredient_id uuid not null references public.ingredient_catalog(id) on delete restrict,
  quantity numeric(12,3) not null default 0 check (quantity >= 0),
  unit text not null, -- idealmente igual a base_unit del ingrediente
  min_quantity numeric(12,3) not null default 0 check (min_quantity >= 0),
  expires_at date,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, ingredient_id)
);

-- Movimientos de stock (auditoría) (US2.x)
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  pantry_item_id uuid references public.pantry_items(id) on delete set null,
  ingredient_id uuid not null references public.ingredient_catalog(id) on delete restrict,
  delta_quantity numeric(12,3) not null check (delta_quantity <> 0),
  unit text not null,
  reason text not null check (reason in ('purchase', 'consume', 'adjustment', 'waste', 'delete')),
  recipe_id uuid references public.recipes(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Historial de cocinado (US7.1)
create table if not exists public.cooking_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  cooked_at timestamptz not null default now(),
  rating integer check (rating between 1 and 5),
  notes text
);

-- Notificaciones in-app (US2.5)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  type text not null check (type in ('low_stock', 'system')),
  title text not null,
  body text,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- =========================================
-- SUPERMERCADOS / PRECIOS (US4.x)
-- =========================================

create table if not exists public.supermarket_chains (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  website text,
  created_at timestamptz not null default now()
);

create table if not exists public.supermarket_stores (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.supermarket_chains(id) on delete cascade,
  store_name text,
  address text not null,
  city text,
  country text default 'ES',
  location geography(Point, 4326) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Oferta/precio por ingrediente y tienda
create table if not exists public.store_offers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.supermarket_stores(id) on delete cascade,
  ingredient_id uuid not null references public.ingredient_catalog(id) on delete restrict,
  product_name text not null,
  brand text,
  pack_quantity numeric(12,3),        -- cantidad del paquete (ej. 1000)
  pack_unit text,                     -- unidad del paquete (ej. g)
  normalized_quantity numeric(12,3),  -- cantidad en unidad base del ingrediente
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'EUR',
  in_stock boolean not null default true,
  scraped_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================
-- ÍNDICES
-- =========================================

create index if not exists idx_household_members_user on public.household_members(user_id);
create index if not exists idx_pantry_items_household on public.pantry_items(household_id);
create index if not exists idx_pantry_items_household_ingredient on public.pantry_items(household_id, ingredient_id);
create index if not exists idx_stock_movements_household_created on public.stock_movements(household_id, created_at desc);

create index if not exists idx_recipes_owner on public.recipes(owner_user_id);
create index if not exists idx_recipes_household on public.recipes(household_id);
create index if not exists idx_recipes_visibility_pub on public.recipes(visibility, is_published);
create index if not exists idx_recipes_cuisine on public.recipes(cuisine_code);
create index if not exists idx_recipes_search_tsv on public.recipes using gin(search_tsv);

create index if not exists idx_recipe_ingredients_recipe on public.recipe_ingredients(recipe_id);
create index if not exists idx_recipe_ingredients_ingredient on public.recipe_ingredients(ingredient_id);
create index if not exists idx_recipe_tags_tag on public.recipe_dietary_tags(tag_code);

create index if not exists idx_notifications_user_unread on public.notifications(user_id, read_at, created_at desc);

create index if not exists idx_store_offers_ingredient_price on public.store_offers(ingredient_id, price);
create index if not exists idx_store_offers_store on public.store_offers(store_id);
create index if not exists idx_supermarket_stores_location on public.supermarket_stores using gist(location);
```

## 2) Funciones, triggers y vistas (stock, notificaciones, utilidades)

```sql
-- =========================================
-- HELPERS: updated_at
-- =========================================
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_households_updated_at on public.households;
create trigger trg_households_updated_at
before update on public.households
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
before update on public.user_preferences
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
before update on public.recipes
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_pantry_items_updated_at on public.pantry_items;
create trigger trg_pantry_items_updated_at
before update on public.pantry_items
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_stores_updated_at on public.supermarket_stores;
create trigger trg_stores_updated_at
before update on public.supermarket_stores
for each row execute function public.tg_set_updated_at();

drop trigger if exists trg_store_offers_updated_at on public.store_offers;
create trigger trg_store_offers_updated_at
before update on public.store_offers
for each row execute function public.tg_set_updated_at();

-- =========================================
-- HELPERS: membresía y permisos
-- =========================================
create or replace function public.is_household_member(p_household_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = p_user_id
  );
$$;

create or replace function public.is_household_editor_or_owner(p_household_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = p_user_id
      and hm.role in ('owner', 'editor')
  );
$$;

create or replace function public.can_view_recipe(p_recipe_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.recipes r
    where r.id = p_recipe_id
      and (
        r.owner_user_id = p_user_id
        or (r.is_published = true and r.visibility = 'public')
        or (
          r.household_id is not null
          and public.is_household_member(r.household_id, p_user_id)
          and r.visibility in ('household', 'public')
        )
      )
  );
$$;

create or replace function public.can_edit_recipe(p_recipe_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.recipes r
    where r.id = p_recipe_id
      and (
        r.owner_user_id = p_user_id
        or (
          r.household_id is not null
          and public.is_household_editor_or_owner(r.household_id, p_user_id)
          and r.visibility in ('household', 'public')
        )
      )
  );
$$;

-- =========================================
-- Trigger: al crear household, añade al owner como miembro owner
-- =========================================
create or replace function public.tg_household_add_owner_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.household_members (household_id, user_id, role, invited_by)
  values (new.id, new.owner_user_id, 'owner', new.owner_user_id)
  on conflict (household_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_household_add_owner_member on public.households;
create trigger trg_household_add_owner_member
after insert on public.households
for each row execute function public.tg_household_add_owner_member();

-- =========================================
-- Función: añadir stock (US2.1)
-- =========================================
create or replace function public.add_stock(
  p_household_id uuid,
  p_ingredient_id uuid,
  p_quantity numeric,
  p_unit text,
  p_min_quantity numeric default null,
  p_expires_at date default null,
  p_notes text default null
)
returns public.pantry_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.pantry_items;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'p_quantity must be > 0';
  end if;

  if not public.is_household_editor_or_owner(p_household_id, auth.uid()) then
    raise exception 'Not allowed';
  end if;

  insert into public.pantry_items (
    household_id, ingredient_id, quantity, unit, min_quantity, expires_at, notes, created_by, updated_by
  )
  values (
    p_household_id,
    p_ingredient_id,
    p_quantity,
    p_unit,
    coalesce(p_min_quantity, 0),
    p_expires_at,
    p_notes,
    auth.uid(),
    auth.uid()
  )
  on conflict (household_id, ingredient_id)
  do update set
    quantity = public.pantry_items.quantity + excluded.quantity,
    unit = excluded.unit,
    min_quantity = coalesce(excluded.min_quantity, public.pantry_items.min_quantity),
    expires_at = coalesce(excluded.expires_at, public.pantry_items.expires_at),
    notes = coalesce(excluded.notes, public.pantry_items.notes),
    updated_by = auth.uid(),
    updated_at = now()
  returning * into v_item;

  insert into public.stock_movements (
    household_id, pantry_item_id, ingredient_id, delta_quantity, unit, reason, created_by
  ) values (
    p_household_id, v_item.id, p_ingredient_id, p_quantity, p_unit, 'purchase', auth.uid()
  );

  return v_item;
end;
$$;

-- =========================================
-- Función: consumir stock (US2.4)
-- =========================================
create or replace function public.consume_stock(
  p_household_id uuid,
  p_ingredient_id uuid,
  p_quantity numeric,
  p_unit text,
  p_recipe_id uuid default null
)
returns public.pantry_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.pantry_items;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'p_quantity must be > 0';
  end if;

  if not public.is_household_editor_or_owner(p_household_id, auth.uid()) then
    raise exception 'Not allowed';
  end if;

  update public.pantry_items pi
  set quantity = pi.quantity - p_quantity,
      updated_by = auth.uid(),
      updated_at = now()
  where pi.household_id = p_household_id
    and pi.ingredient_id = p_ingredient_id
    and pi.unit = p_unit
    and pi.quantity >= p_quantity
  returning * into v_item;

  if v_item.id is null then
    raise exception 'Insufficient stock or item not found';
  end if;

  insert into public.stock_movements (
    household_id, pantry_item_id, ingredient_id, delta_quantity, unit, reason, recipe_id, created_by
  ) values (
    p_household_id, v_item.id, p_ingredient_id, -p_quantity, p_unit, 'consume', p_recipe_id, auth.uid()
  );

  return v_item;
end;
$$;

-- =========================================
-- Trigger: notificación de low stock (US2.5)
-- Inserta una notificación cuando un ítem pasa de "no bajo" -> "bajo"
-- =========================================
create or replace function public.tg_low_stock_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_low boolean;
  v_was_low boolean;
  v_name text;
begin
  v_is_low := (new.min_quantity is not null and new.quantity <= new.min_quantity);

  if tg_op = 'UPDATE' then
    v_was_low := (old.min_quantity is not null and old.quantity <= old.min_quantity);
  else
    v_was_low := false;
  end if;

  if v_is_low and not v_was_low then
    select canonical_name into v_name
    from public.ingredient_catalog
    where id = new.ingredient_id;

    insert into public.notifications (user_id, household_id, type, title, body, payload)
    select
      hm.user_id,
      new.household_id,
      'low_stock',
      'Low stock alert',
      coalesce(v_name, 'Item') || ' is running low',
      jsonb_build_object(
        'pantry_item_id', new.id,
        'ingredient_id', new.ingredient_id,
        'quantity', new.quantity,
        'min_quantity', new.min_quantity,
        'unit', new.unit
      )
    from public.household_members hm
    where hm.household_id = new.household_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_low_stock_notify on public.pantry_items;
create trigger trg_low_stock_notify
after insert or update of quantity, min_quantity on public.pantry_items
for each row execute function public.tg_low_stock_notify();

-- =========================================
-- Vista: items bajos de stock (US2.5)
-- =========================================
create or replace view public.v_low_stock_items as
select
  pi.id as pantry_item_id,
  pi.household_id,
  pi.ingredient_id,
  ic.canonical_name as ingredient_name,
  pi.quantity,
  pi.min_quantity,
  pi.unit,
  (pi.min_quantity - pi.quantity) as shortage,
  pi.updated_at
from public.pantry_items pi
join public.ingredient_catalog ic on ic.id = pi.ingredient_id
where pi.quantity <= pi.min_quantity;
```

## 3) RLS (Row Level Security) para Supabase

```sql
-- =========================================
-- ENABLE RLS
-- =========================================
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.user_preferences enable row level security;
alter table public.ingredient_catalog enable row level security;
alter table public.ingredient_aliases enable row level security;
alter table public.cuisines enable row level security;
alter table public.dietary_tags enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.recipe_dietary_tags enable row level security;
alter table public.pantry_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.cooking_history enable row level security;
alter table public.notifications enable row level security;
alter table public.supermarket_chains enable row level security;
alter table public.supermarket_stores enable row level security;
alter table public.store_offers enable row level security;

-- =========================================
-- PROFILES
-- =========================================
create policy profiles_select_own on public.profiles
for select using (id = auth.uid());

create policy profiles_insert_own on public.profiles
for insert with check (id = auth.uid());

create policy profiles_update_own on public.profiles
for update using (id = auth.uid()) with check (id = auth.uid());

-- =========================================
-- HOUSEHOLDS
-- =========================================
create policy households_select_member on public.households
for select using (public.is_household_member(id, auth.uid()));

create policy households_insert_owner on public.households
for insert with check (owner_user_id = auth.uid());

create policy households_update_owner on public.households
for update using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

create policy households_delete_owner on public.households
for delete using (owner_user_id = auth.uid());

-- =========================================
-- HOUSEHOLD MEMBERS
-- =========================================
create policy household_members_select_member on public.household_members
for select using (public.is_household_member(household_id, auth.uid()));

create policy household_members_insert_owner_or_editor on public.household_members
for insert with check (public.is_household_editor_or_owner(household_id, auth.uid()));

create policy household_members_update_owner on public.household_members
for update using (
  exists (
    select 1 from public.households h
    where h.id = household_members.household_id
      and h.owner_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.households h
    where h.id = household_members.household_id
      and h.owner_user_id = auth.uid()
  )
);

create policy household_members_delete_owner_or_self on public.household_members
for delete using (
  user_id = auth.uid()
  or exists (
    select 1 from public.households h
    where h.id = household_members.household_id
      and h.owner_user_id = auth.uid()
  )
);

-- =========================================
-- USER PREFERENCES
-- =========================================
create policy user_preferences_select_own on public.user_preferences
for select using (user_id = auth.uid());

create policy user_preferences_insert_own on public.user_preferences
for insert with check (user_id = auth.uid());

create policy user_preferences_update_own on public.user_preferences
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =========================================
-- CATÁLOGOS (lectura pública)
-- =========================================
create policy ingredient_catalog_read_all on public.ingredient_catalog
for select using (true);

create policy ingredient_aliases_read_all on public.ingredient_aliases
for select using (true);

create policy cuisines_read_all on public.cuisines
for select using (true);

create policy dietary_tags_read_all on public.dietary_tags
for select using (true);

-- =========================================
-- RECIPES
-- =========================================
create policy recipes_select_accessible on public.recipes
for select using (public.can_view_recipe(id, auth.uid()));

create policy recipes_insert_owner on public.recipes
for insert with check (
  owner_user_id = auth.uid()
  and (
    household_id is null
    or public.is_household_member(household_id, auth.uid())
  )
);

create policy recipes_update_editable on public.recipes
for update using (public.can_edit_recipe(id, auth.uid()))
with check (
  owner_user_id = auth.uid()
  or (
    household_id is not null
    and public.is_household_editor_or_owner(household_id, auth.uid())
  )
);

create policy recipes_delete_editable on public.recipes
for delete using (public.can_edit_recipe(id, auth.uid()));

-- =========================================
-- RECIPE CHILD TABLES
-- =========================================
create policy recipe_ingredients_select on public.recipe_ingredients
for select using (public.can_view_recipe(recipe_id, auth.uid()));

create policy recipe_ingredients_modify on public.recipe_ingredients
for all using (public.can_edit_recipe(recipe_id, auth.uid()))
with check (public.can_edit_recipe(recipe_id, auth.uid()));

create policy recipe_steps_select on public.recipe_steps
for select using (public.can_view_recipe(recipe_id, auth.uid()));

create policy recipe_steps_modify on public.recipe_steps
for all using (public.can_edit_recipe(recipe_id, auth.uid()))
with check (public.can_edit_recipe(recipe_id, auth.uid()));

create policy recipe_dietary_tags_select on public.recipe_dietary_tags
for select using (public.can_view_recipe(recipe_id, auth.uid()));

create policy recipe_dietary_tags_modify on public.recipe_dietary_tags
for all using (public.can_edit_recipe(recipe_id, auth.uid()))
with check (public.can_edit_recipe(recipe_id, auth.uid()));

-- =========================================
-- PANTRY / STOCK
-- =========================================
create policy pantry_items_select_member on public.pantry_items
for select using (public.is_household_member(household_id, auth.uid()));

create policy pantry_items_modify_editor on public.pantry_items
for all using (public.is_household_editor_or_owner(household_id, auth.uid()))
with check (public.is_household_editor_or_owner(household_id, auth.uid()));

create policy stock_movements_select_member on public.stock_movements
for select using (public.is_household_member(household_id, auth.uid()));

create policy stock_movements_insert_editor on public.stock_movements
for insert with check (public.is_household_editor_or_owner(household_id, auth.uid()));

-- =========================================
-- COOKING HISTORY
-- =========================================
create policy cooking_history_select_own on public.cooking_history
for select using (user_id = auth.uid());

create policy cooking_history_insert_own on public.cooking_history
for insert with check (user_id = auth.uid());

create policy cooking_history_update_own on public.cooking_history
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy cooking_history_delete_own on public.cooking_history
for delete using (user_id = auth.uid());

-- =========================================
-- NOTIFICATIONS
-- =========================================
create policy notifications_select_own on public.notifications
for select using (user_id = auth.uid());

create policy notifications_update_own on public.notifications
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =========================================
-- SUPERMARKETS / OFFERS (lectura pública)
-- =========================================
create policy supermarket_chains_read_all on public.supermarket_chains
for select using (true);

create policy supermarket_stores_read_all on public.supermarket_stores
for select using (true);

create policy store_offers_read_all on public.store_offers
for select using (true);
```

## 4) Seeds mínimos (cuisines + dietary tags)

```sql
insert into public.cuisines (code, label) values
  ('mediterranean', 'Mediterranean'),
  ('spanish', 'Spanish'),
  ('italian', 'Italian'),
  ('mexican', 'Mexican'),
  ('asian', 'Asian'),
  ('indian', 'Indian'),
  ('american', 'American')
on conflict (code) do nothing;

insert into public.dietary_tags (code, label) values
  ('vegan', 'Vegan'),
  ('vegetarian', 'Vegetarian'),
  ('celiac', 'Celiac / Gluten Free'),
  ('lactose_free', 'Lactose Free'),
  ('nut_free', 'Nut Free'),
  ('halal', 'Halal'),
  ('keto', 'Keto')
on conflict (code) do nothing;
```

## 5) Consultas SQL por User Story

## US1.1 Crear recetas (create)
```sql
-- Parámetros esperados:
-- :title, :description, :servings, :prep_minutes, :cook_minutes, :cuisine_code, :household_id(nullable)
-- :ingredients_json (jsonb array)
-- :steps_json (jsonb array)
-- :dietary_tags (text[])

with new_recipe as (
  insert into public.recipes (
    owner_user_id, household_id, title, description, servings, prep_minutes, cook_minutes, cuisine_code, visibility
  )
  values (
    auth.uid(),
    :household_id,
    :title,
    :description,
    :servings,
    :prep_minutes,
    :cook_minutes,
    :cuisine_code,
    case when :household_id is null then 'private' else 'household' end
  )
  returning id
),
ins_ingredients as (
  insert into public.recipe_ingredients (
    recipe_id, ingredient_id, ingredient_text, quantity, unit, optional, sort_order
  )
  select
    nr.id,
    x.ingredient_id,
    x.ingredient_text,
    x.quantity,
    x.unit,
    coalesce(x.optional, false),
    coalesce(x.sort_order, row_number() over ())
  from new_recipe nr
  cross join jsonb_to_recordset(:ingredients_json::jsonb) as x(
    ingredient_id uuid,
    ingredient_text text,
    quantity numeric,
    unit text,
    optional boolean,
    sort_order integer
  )
),
ins_steps as (
  insert into public.recipe_steps (recipe_id, step_no, instruction)
  select
    nr.id,
    s.step_no,
    s.instruction
  from new_recipe nr
  cross join jsonb_to_recordset(:steps_json::jsonb) as s(
    step_no integer,
    instruction text
  )
),
ins_tags as (
  insert into public.recipe_dietary_tags (recipe_id, tag_code)
  select nr.id, t.tag_code
  from new_recipe nr
  cross join unnest(:dietary_tags::text[]) as t(tag_code)
)
select id as recipe_id from new_recipe;
```

## US1.2 Ver mis recetas (read)
```sql
select
  r.id, r.title, r.description, r.cuisine_code, r.visibility, r.is_published,
  r.servings, r.prep_minutes, r.cook_minutes, r.updated_at
from public.recipes r
where r.owner_user_id = auth.uid()
order by r.updated_at desc;
```

## US1.3 Actualizar receta e ingredientes (update)
```sql
begin;

update public.recipes
set
  title = :title,
  description = :description,
  servings = :servings,
  prep_minutes = :prep_minutes,
  cook_minutes = :cook_minutes,
  cuisine_code = :cuisine_code,
  updated_at = now()
where id = :recipe_id
  and public.can_edit_recipe(:recipe_id, auth.uid());

delete from public.recipe_ingredients
where recipe_id = :recipe_id;

insert into public.recipe_ingredients (
  recipe_id, ingredient_id, ingredient_text, quantity, unit, optional, sort_order
)
select
  :recipe_id,
  x.ingredient_id,
  x.ingredient_text,
  x.quantity,
  x.unit,
  coalesce(x.optional, false),
  coalesce(x.sort_order, row_number() over ())
from jsonb_to_recordset(:ingredients_json::jsonb) as x(
  ingredient_id uuid,
  ingredient_text text,
  quantity numeric,
  unit text,
  optional boolean,
  sort_order integer
);

delete from public.recipe_steps
where recipe_id = :recipe_id;

insert into public.recipe_steps (recipe_id, step_no, instruction)
select
  :recipe_id,
  s.step_no,
  s.instruction
from jsonb_to_recordset(:steps_json::jsonb) as s(
  step_no integer,
  instruction text
);

delete from public.recipe_dietary_tags
where recipe_id = :recipe_id;

insert into public.recipe_dietary_tags (recipe_id, tag_code)
select :recipe_id, t.tag_code
from unnest(:dietary_tags::text[]) as t(tag_code);

commit;
```

## US1.4 Borrar receta (delete)
```sql
delete from public.recipes
where id = :recipe_id
  and public.can_edit_recipe(:recipe_id, auth.uid());
-- Cascada: recipe_ingredients, recipe_steps, recipe_dietary_tags
```

## US2.1 Añadir ingredientes al stock (add stock)
```sql
select * from public.add_stock(
  :household_id,
  :ingredient_id,
  :quantity,
  :unit,
  :min_quantity,
  :expires_at,
  :notes
);
```

## US2.2 Eliminar ingredientes del stock (remove from stock)
```sql
-- Opción A: consumir cantidad (recomendado si realmente "usas" producto)
select * from public.consume_stock(
  :household_id,
  :ingredient_id,
  :quantity,
  :unit,
  null
);

-- Opción B: borrar fila completa (si quieres eliminar registro)
with deleted_item as (
  delete from public.pantry_items
  where household_id = :household_id
    and ingredient_id = :ingredient_id
  returning *
)
insert into public.stock_movements (
  household_id, pantry_item_id, ingredient_id, delta_quantity, unit, reason, created_by
)
select
  d.household_id,
  d.id,
  d.ingredient_id,
  -d.quantity,
  d.unit,
  'delete',
  auth.uid()
from deleted_item d;
```

## US2.3 Ver stock actual
```sql
select
  pi.id,
  pi.household_id,
  pi.ingredient_id,
  ic.canonical_name as ingredient_name,
  pi.quantity,
  pi.unit,
  pi.min_quantity,
  pi.expires_at,
  pi.notes,
  pi.updated_at
from public.pantry_items pi
join public.ingredient_catalog ic on ic.id = pi.ingredient_id
where pi.household_id = :household_id
order by ic.canonical_name;
```

## US2.4 Actualizar stock al usar ingredientes
```sql
-- Usar desde receta (se registra recipe_id)
select * from public.consume_stock(
  :household_id,
  :ingredient_id,
  :quantity,
  :unit,
  :recipe_id
);

-- Ajuste manual (si quieres set exacto)
update public.pantry_items
set
  quantity = :new_quantity,
  min_quantity = coalesce(:min_quantity, min_quantity),
  updated_by = auth.uid(),
  updated_at = now()
where id = :pantry_item_id
  and public.is_household_editor_or_owner(household_id, auth.uid())
returning *;
```

## US2.5 Notificaciones de low stock
```sql
-- Listado de items bajos de stock
select *
from public.v_low_stock_items
where household_id = :household_id
order by shortage desc, ingredient_name;

-- Notificaciones del usuario (in-app; útil con Supabase Realtime)
select id, type, title, body, payload, created_at, read_at
from public.notifications
where user_id = auth.uid()
order by created_at desc;

-- Marcar notificación como leída
update public.notifications
set read_at = now()
where id = :notification_id
  and user_id = auth.uid();
```

## US3.1 Buscar recetas que se pueden hacer con stock actual
```sql
with stock as (
  select ingredient_id, sum(quantity) as qty
  from public.pantry_items
  where household_id = :household_id
  group by ingredient_id
),
scored as (
  select
    r.id,
    r.title,
    r.cuisine_code,
    count(*) filter (where not ri.optional) as required_count,
    count(*) filter (
      where not ri.optional
        and coalesce(s.qty, 0) >= coalesce(ri.quantity, 0)
    ) as matched_count,
    jsonb_agg(
      jsonb_build_object(
        'ingredient_id', ri.ingredient_id,
        'ingredient', coalesce(ic.canonical_name, ri.ingredient_text),
        'needed_qty', ri.quantity,
        'have_qty', coalesce(s.qty, 0),
        'unit', ri.unit
      )
      order by ri.sort_order
    ) filter (
      where not ri.optional
        and coalesce(s.qty, 0) < coalesce(ri.quantity, 0)
    ) as missing_ingredients
  from public.recipes r
  join public.recipe_ingredients ri on ri.recipe_id = r.id
  left join stock s on s.ingredient_id = ri.ingredient_id
  left join public.ingredient_catalog ic on ic.id = ri.ingredient_id
  where public.can_view_recipe(r.id, auth.uid())
  group by r.id, r.title, r.cuisine_code
)
select
  id,
  title,
  cuisine_code,
  required_count,
  matched_count,
  round(matched_count::numeric / nullif(required_count, 0), 3) as match_ratio,
  coalesce(missing_ingredients, '[]'::jsonb) as missing_ingredients
from scored
order by match_ratio desc, matched_count desc, title;
```

## US4.1 Dónde comprar ingredientes que faltan cerca de mí (near me)
```sql
-- :lat, :lng, :radius_m, :recipe_id, :household_id

with stock as (
  select ingredient_id, sum(quantity) as qty
  from public.pantry_items
  where household_id = :household_id
  group by ingredient_id
),
missing as (
  select
    ri.ingredient_id,
    coalesce(ic.canonical_name, ri.ingredient_text) as ingredient_name,
    greatest(coalesce(ri.quantity, 0) - coalesce(s.qty, 0), 0) as missing_qty,
    ri.unit
  from public.recipe_ingredients ri
  left join stock s on s.ingredient_id = ri.ingredient_id
  left join public.ingredient_catalog ic on ic.id = ri.ingredient_id
  where ri.recipe_id = :recipe_id
    and not ri.optional
    and coalesce(s.qty, 0) < coalesce(ri.quantity, 0)
    and ri.ingredient_id is not null
)
select
  m.ingredient_name,
  m.missing_qty,
  sc.name as chain_name,
  ss.id as store_id,
  coalesce(ss.store_name, sc.name) as store_name,
  ss.address,
  round((st_distance(ss.location, st_setsrid(st_makepoint(:lng, :lat), 4326)::geography))::numeric, 0) as distance_m,
  so.product_name,
  so.brand,
  so.price,
  so.currency,
  so.normalized_quantity,
  so.scraped_at
from missing m
join public.store_offers so
  on so.ingredient_id = m.ingredient_id
 and so.in_stock = true
join public.supermarket_stores ss on ss.id = so.store_id and ss.is_active = true
join public.supermarket_chains sc on sc.id = ss.chain_id
where st_dwithin(
  ss.location,
  st_setsrid(st_makepoint(:lng, :lat), 4326)::geography,
  :radius_m
)
order by m.ingredient_name, distance_m asc, so.price asc;
```

## US4.2 Dónde comprar lo más barato para completar una receta
```sql
-- Cheaper per ingredient (global)
with stock as (
  select ingredient_id, sum(quantity) as qty
  from public.pantry_items
  where household_id = :household_id
  group by ingredient_id
),
missing as (
  select
    ri.ingredient_id,
    coalesce(ic.canonical_name, ri.ingredient_text) as ingredient_name,
    greatest(coalesce(ri.quantity, 0) - coalesce(s.qty, 0), 0) as missing_qty
  from public.recipe_ingredients ri
  left join stock s on s.ingredient_id = ri.ingredient_id
  left join public.ingredient_catalog ic on ic.id = ri.ingredient_id
  where ri.recipe_id = :recipe_id
    and not ri.optional
    and coalesce(s.qty, 0) < coalesce(ri.quantity, 0)
    and ri.ingredient_id is not null
),
ranked_offers as (
  select
    m.ingredient_id,
    m.ingredient_name,
    so.id as offer_id,
    so.store_id,
    so.product_name,
    so.price,
    so.currency,
    row_number() over (partition by m.ingredient_id order by so.price asc) as rn
  from missing m
  join public.store_offers so on so.ingredient_id = m.ingredient_id and so.in_stock = true
)
select
  ro.ingredient_name,
  ro.product_name,
  ro.price,
  ro.currency,
  sc.name as chain_name,
  coalesce(ss.store_name, sc.name) as store_name,
  ss.address
from ranked_offers ro
join public.supermarket_stores ss on ss.id = ro.store_id
join public.supermarket_chains sc on sc.id = ss.chain_id
where ro.rn = 1
order by ro.price asc;
```

```sql
-- Cheaper full basket by supermarket (misma tienda para completar receta)
with stock as (
  select ingredient_id, sum(quantity) as qty
  from public.pantry_items
  where household_id = :household_id
  group by ingredient_id
),
missing as (
  select distinct
    ri.ingredient_id
  from public.recipe_ingredients ri
  left join stock s on s.ingredient_id = ri.ingredient_id
  where ri.recipe_id = :recipe_id
    and not ri.optional
    and coalesce(s.qty, 0) < coalesce(ri.quantity, 0)
    and ri.ingredient_id is not null
),
offer_candidates as (
  select
    so.store_id,
    so.ingredient_id,
    min(so.price) as min_price
  from public.store_offers so
  join missing m on m.ingredient_id = so.ingredient_id
  where so.in_stock = true
  group by so.store_id, so.ingredient_id
),
basket as (
  select
    oc.store_id,
    count(*) as covered_ingredients,
    sum(oc.min_price) as basket_total
  from offer_candidates oc
  group by oc.store_id
)
select
  sc.name as chain_name,
  coalesce(ss.store_name, sc.name) as store_name,
  ss.address,
  b.covered_ingredients,
  b.basket_total
from basket b
join public.supermarket_stores ss on ss.id = b.store_id
join public.supermarket_chains sc on sc.id = ss.chain_id
where b.covered_ingredients = (select count(*) from missing)
order by b.basket_total asc;
```

## US4.3 Buscar supermercados por precio
```sql
-- Ranking por cesta de ingredientes (input arbitrario)
-- :ingredient_ids => uuid[]
with wanted as (
  select unnest(:ingredient_ids::uuid[]) as ingredient_id
),
offer_candidates as (
  select
    so.store_id,
    so.ingredient_id,
    min(so.price) as min_price
  from public.store_offers so
  join wanted w on w.ingredient_id = so.ingredient_id
  where so.in_stock = true
  group by so.store_id, so.ingredient_id
),
basket as (
  select
    oc.store_id,
    count(*) as covered_ingredients,
    sum(oc.min_price) as basket_total,
    avg(oc.min_price) as avg_item_price
  from offer_candidates oc
  group by oc.store_id
)
select
  sc.name as chain_name,
  coalesce(ss.store_name, sc.name) as store_name,
  ss.address,
  b.covered_ingredients,
  (select count(*) from wanted) as requested_ingredients,
  b.avg_item_price,
  b.basket_total
from basket b
join public.supermarket_stores ss on ss.id = b.store_id
join public.supermarket_chains sc on sc.id = ss.chain_id
order by b.basket_total asc nulls last, b.covered_ingredients desc;
```

## US6.1 Compartir pantry con otros usuarios
```sql
-- Crear household compartido
insert into public.households (name, owner_user_id)
values (:household_name, auth.uid())
returning *;
-- El trigger añade al owner como miembro automáticamente.

-- Compartir con otro usuario (si ya conoces su user_id)
insert into public.household_members (household_id, user_id, role, invited_by)
values (:household_id, :other_user_id, 'editor', auth.uid())
on conflict (household_id, user_id) do update
set role = excluded.role;

-- Ver miembros del pantry
select hm.household_id, hm.user_id, hm.role, p.display_name
from public.household_members hm
left join public.profiles p on p.id = hm.user_id
where hm.household_id = :household_id
order by hm.created_at;
```

## US7.1 Recetas personalizadas según ingredientes y preferencias
```sql
with prefs as (
  select
    coalesce(up.preferred_cuisines, '{}'::text[]) as preferred_cuisines,
    coalesce(up.required_dietary_tags, '{}'::text[]) as required_dietary_tags,
    coalesce(up.excluded_ingredient_ids, '{}'::uuid[]) as excluded_ingredient_ids
  from public.user_preferences up
  where up.user_id = auth.uid()
),
stock as (
  select ingredient_id, sum(quantity) as qty
  from public.pantry_items
  where household_id = :household_id
  group by ingredient_id
),
recipe_base as (
  select
    r.id,
    r.title,
    r.cuisine_code,
    count(*) filter (where not ri.optional) as required_count,
    count(*) filter (
      where not ri.optional
        and coalesce(s.qty, 0) >= coalesce(ri.quantity, 0)
    ) as matched_count,
    bool_or(ri.ingredient_id = any((select excluded_ingredient_ids from prefs))) as has_excluded_ingredient,
    max(ch.cooked_at) filter (where ch.user_id = auth.uid()) as last_cooked_at
  from public.recipes r
  join public.recipe_ingredients ri on ri.recipe_id = r.id
  left join stock s on s.ingredient_id = ri.ingredient_id
  left join public.cooking_history ch on ch.recipe_id = r.id
  where public.can_view_recipe(r.id, auth.uid())
  group by r.id, r.title, r.cuisine_code
),
recipe_tags_ok as (
  select r.id
  from public.recipes r
  left join public.recipe_dietary_tags rdt on rdt.recipe_id = r.id
  group by r.id
  having (
    select cardinality(required_dietary_tags) from prefs
  ) = 0
  or (
    select count(distinct x.tag_code)
    from unnest((select required_dietary_tags from prefs)) as x(tag_code)
    join public.recipe_dietary_tags rdt2
      on rdt2.recipe_id = r.id
     and rdt2.tag_code = x.tag_code
  ) = (select cardinality(required_dietary_tags) from prefs)
)
select
  rb.id,
  rb.title,
  rb.cuisine_code,
  round(rb.matched_count::numeric / nullif(rb.required_count, 0), 3) as stock_match_ratio,
  rb.last_cooked_at,
  (
    (rb.matched_count::numeric / nullif(rb.required_count, 0)) * 0.65
    + case
        when (select cardinality(preferred_cuisines) from prefs) = 0 then 0.10
        when rb.cuisine_code = any((select preferred_cuisines from prefs)) then 0.25
        else 0
      end
    + case
        when rb.last_cooked_at is null then 0.10
        when rb.last_cooked_at < now() - interval '14 days' then 0.10
        else 0
      end
  ) as recommendation_score
from recipe_base rb
join recipe_tags_ok rto on rto.id = rb.id
where not rb.has_excluded_ingredient
order by recommendation_score desc, stock_match_ratio desc, rb.title
limit 20;
```

## US8.1 Filtrar recetas por cocina
```sql
select
  r.id, r.title, r.description, r.cuisine_code, r.is_published, r.updated_at
from public.recipes r
where public.can_view_recipe(r.id, auth.uid())
  and r.cuisine_code = :cuisine_code
order by r.updated_at desc;
```

## US8.2 Filtrar por necesidades dietéticas (vegan, celiac, etc.)
```sql
-- Devuelve recetas que contienen TODOS los tags pedidos
-- :required_tags => text[]
with req as (
  select unnest(:required_tags::text[]) as tag_code
)
select
  r.id, r.title, r.description, r.cuisine_code, r.is_published, r.updated_at
from public.recipes r
join public.recipe_dietary_tags rdt on rdt.recipe_id = r.id
join req on req.tag_code = rdt.tag_code
where public.can_view_recipe(r.id, auth.uid())
group by r.id, r.title, r.description, r.cuisine_code, r.is_published, r.updated_at
having count(distinct rdt.tag_code) = (select count(*) from req)
order by r.updated_at desc;
```

## US9.1 Publicar receta (share with other users)
```sql
update public.recipes
set
  visibility = 'public',
  is_published = true,
  published_at = coalesce(published_at, now()),
  updated_at = now()
where id = :recipe_id
  and owner_user_id = auth.uid()
returning id, title, visibility, is_published, published_at;
```

```sql
-- Listar recetas públicas publicadas (feed)
select
  r.id, r.title, r.description, r.cuisine_code, r.servings,
  r.prep_minutes, r.cook_minutes, r.published_at,
  p.display_name as author_name
from public.recipes r
left join public.profiles p on p.id = r.owner_user_id
where r.is_published = true
  and r.visibility = 'public'
order by r.published_at desc nulls last;
```

## 6) Extras útiles (muy recomendados)

```sql
-- Búsqueda textual de recetas (por título/descr.)
select id, title, ts_rank(search_tsv, plainto_tsquery('simple', :q)) as rank
from public.recipes
where public.can_view_recipe(id, auth.uid())
  and search_tsv @@ plainto_tsquery('simple', :q)
order by rank desc, updated_at desc;
```

```sql
-- Marcar receta como cocinada (alimenta recomendaciones US7.1)
insert into public.cooking_history (user_id, household_id, recipe_id, rating, notes)
values (auth.uid(), :household_id, :recipe_id, :rating, :notes)
returning *;
```

## Notas de implementación (importantes)
- Para US3.1/US4.x la comparación de cantidades funciona bien si `recipe_ingredients.quantity/unit` y `pantry_items.quantity/unit` están normalizados a la misma unidad base por ingrediente.
- Para US4.x necesitas un proceso ETL (cron/edge function) que rellene `store_offers`.
- Para notificaciones US2.5, con Supabase puedes suscribirte en tiempo real a `public.notifications` y mostrar alertas en la app.

Si quieres, en el siguiente paso te lo adapto a tu app React Native actual con:
1. migraciones separadas (`supabase/migrations/*.sql`)
2. funciones RPC preparadas para Supabase JS (`add_stock`, `consume_stock`, `publish_recipe`)
3. ejemplos de llamadas desde `@supabase/supabase-js` para cada US.