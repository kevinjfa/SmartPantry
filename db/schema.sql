-- ============================================================
--  RECIPE & PANTRY MANAGER  –  Full MySQL Schema
--  Generated for the defined User Stories
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- ============================================================
-- 1. AUTHENTICATION & USERS
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    username      VARCHAR(50)      NOT NULL,
    email         VARCHAR(100)     NOT NULL,
    password_hash VARCHAR(255)     NOT NULL COMMENT 'bcrypt / argon2 hash',
    full_name     VARCHAR(100)         NULL,
    avatar_url    VARCHAR(512)         NULL,
    is_active     BOOLEAN          NOT NULL DEFAULT TRUE,
    email_verified BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email    (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS user_sessions (
    id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id             INT UNSIGNED NOT NULL,
    access_token_hash   VARCHAR(255) NOT NULL COMMENT 'SHA-256 of JWT / opaque token',
    refresh_token_hash  VARCHAR(255)     NULL,
    ip_address          VARCHAR(45)      NULL,
    user_agent          VARCHAR(512)     NULL,
    expires_at          TIMESTAMP    NOT NULL,
    revoked             BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sessions_access_token  (access_token_hash),
    UNIQUE KEY uq_sessions_refresh_token (refresh_token_hash),
    KEY idx_sessions_user_id (user_id),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 2. LOOKUP / CATALOG TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS cuisines (
    id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(60)       NOT NULL,
    description TEXT                  NULL,
    flag_emoji  VARCHAR(8)            NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cuisines_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO cuisines (name, flag_emoji) VALUES
('Italian',    '🇮🇹'), ('Spanish',   '🇪🇸'), ('Mexican',   '🇲🇽'),
('French',     '🇫🇷'), ('Japanese',  '🇯🇵'), ('Chinese',   '🇨🇳'),
('Indian',     '🇮🇳'), ('Greek',     '🇬🇷'), ('American',  '🇺🇸'),
('Moroccan',   '🇲🇦'), ('Thai',      '🇹🇭'), ('Other',     '🌍');


CREATE TABLE IF NOT EXISTS dietary_restrictions (
    id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(60)       NOT NULL COMMENT 'vegan, vegetarian, gluten-free, celiac, lactose-free, halal, kosher…',
    description TEXT                  NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_dietary_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO dietary_restrictions (name) VALUES
('Vegan'), ('Vegetarian'), ('Gluten-Free / Celiac'), ('Lactose-Free'),
('Halal'), ('Kosher'), ('Nut-Free'), ('Diabetic-Friendly'), ('Low-Sodium');


CREATE TABLE IF NOT EXISTS ingredient_categories (
    id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name        VARCHAR(60)       NOT NULL,
    description TEXT                  NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_ingredient_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO ingredient_categories (name) VALUES
('Vegetables'),
('Fruit'),
('Dairy'),
('Meat'),
('Fish & Seafood'),
('Grains & Pasta'),
('Legumes'),
('Spices'),
('Baking'),
('Canned Goods'),
('Condiments'),
('Frozen'),
('Drinks'),
('Snacks'),
('Other');


CREATE TABLE IF NOT EXISTS default_units (
    id              SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name            VARCHAR(20)       NOT NULL,
    name_normalized VARCHAR(20)       NOT NULL,
    allows_decimal  BOOLEAN           NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_default_units_name (name_normalized)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO default_units (name, name_normalized, allows_decimal) VALUES
('g', 'g', TRUE),
('kg', 'kg', TRUE),
('kgs', 'kgs', TRUE),
('ml', 'ml', TRUE),
('l', 'l', TRUE),
('L', 'l', TRUE),
('unit', 'unit', FALSE),
('units', 'units', FALSE),
('cup', 'cup', TRUE),
('cups', 'cups', TRUE),
('tbsp', 'tbsp', TRUE),
('tsp', 'tsp', TRUE),
('can', 'can', FALSE),
('cans', 'cans', FALSE),
('bag', 'bag', FALSE),
('bags', 'bags', FALSE),
('bottle', 'bottle', FALSE),
('bottles', 'bottles', FALSE),
('slice', 'slice', FALSE),
('slices', 'slices', FALSE);


CREATE TABLE IF NOT EXISTS ingredients (
    id              INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    name            VARCHAR(100)    NOT NULL,
    name_normalized VARCHAR(100)    NOT NULL COMMENT 'LOWER(TRIM(name)) – used for dedup search',
    category        VARCHAR(60)         NULL COMMENT 'dairy, vegetable, meat, grain, spice…',
    unit_type       ENUM('weight','volume','unit','other') NOT NULL DEFAULT 'unit',
    default_unit    VARCHAR(20)     NOT NULL DEFAULT 'g',
    image_url       VARCHAR(512)        NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_ingredients_name_norm (name_normalized),
    KEY idx_ingredients_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 3. RECIPES
-- ============================================================

CREATE TABLE IF NOT EXISTS recipes (
    id                  INT UNSIGNED        NOT NULL AUTO_INCREMENT,
    user_id             INT UNSIGNED        NOT NULL,
    title               VARCHAR(200)        NOT NULL,
    description         TEXT                    NULL,
    instructions        LONGTEXT            NOT NULL,
    prep_time_minutes   SMALLINT UNSIGNED       NULL,
    cook_time_minutes   SMALLINT UNSIGNED       NULL,
    servings            TINYINT UNSIGNED    NOT NULL DEFAULT 1,
    cuisine_id          SMALLINT UNSIGNED       NULL,
    image_url           VARCHAR(512)            NULL,
    is_published        BOOLEAN             NOT NULL DEFAULT FALSE COMMENT 'visible to other users',
    is_deleted          BOOLEAN             NOT NULL DEFAULT FALSE COMMENT 'soft delete',
    created_at          TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_recipes_user_id    (user_id),
    KEY idx_recipes_cuisine_id (cuisine_id),
    KEY idx_recipes_published  (is_published, is_deleted),
    CONSTRAINT fk_recipes_user    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    CONSTRAINT fk_recipes_cuisine FOREIGN KEY (cuisine_id) REFERENCES cuisines(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS recipe_ingredients (
    id            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
    recipe_id     INT UNSIGNED   NOT NULL,
    ingredient_id INT UNSIGNED   NOT NULL,
    quantity      DECIMAL(10,3)  NOT NULL,
    unit          VARCHAR(20)    NOT NULL,
    is_optional   BOOLEAN        NOT NULL DEFAULT FALSE,
    notes         VARCHAR(255)       NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_recipe_ingredient (recipe_id, ingredient_id),
    KEY idx_ri_ingredient_id (ingredient_id),
    CONSTRAINT fk_ri_recipe     FOREIGN KEY (recipe_id)     REFERENCES recipes(id)     ON DELETE CASCADE,
    CONSTRAINT fk_ri_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS recipe_dietary (
    recipe_id              INT UNSIGNED      NOT NULL,
    dietary_restriction_id SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (recipe_id, dietary_restriction_id),
    CONSTRAINT fk_rd_recipe   FOREIGN KEY (recipe_id)              REFERENCES recipes(id)              ON DELETE CASCADE,
    CONSTRAINT fk_rd_dietary  FOREIGN KEY (dietary_restriction_id) REFERENCES dietary_restrictions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 4. PANTRY (STOCK)
-- ============================================================

CREATE TABLE IF NOT EXISTS pantries (
    id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100)  NOT NULL DEFAULT 'My Pantry',
    owner_id    INT UNSIGNED  NOT NULL,
    created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_pantries_owner (owner_id),
    CONSTRAINT fk_pantries_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS pantry_members (
    pantry_id   INT UNSIGNED  NOT NULL,
    user_id     INT UNSIGNED  NOT NULL,
    role        ENUM('owner','editor','viewer') NOT NULL DEFAULT 'editor',
    joined_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (pantry_id, user_id),
    KEY idx_pm_user_id (user_id),
    CONSTRAINT fk_pm_pantry FOREIGN KEY (pantry_id) REFERENCES pantries(id) ON DELETE CASCADE,
    CONSTRAINT fk_pm_user   FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS pantry_invitations (
    id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    pantry_id       INT UNSIGNED  NOT NULL,
    invited_by      INT UNSIGNED  NOT NULL,
    invited_email   VARCHAR(100)  NOT NULL,
    invite_token    VARCHAR(255)  NOT NULL COMMENT 'secure random token sent by email',
    role            ENUM('editor','viewer') NOT NULL DEFAULT 'editor',
    status          ENUM('pending','accepted','declined','expired') NOT NULL DEFAULT 'pending',
    expires_at      TIMESTAMP     NOT NULL,
    created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_invite_token (invite_token),
    KEY idx_pi_pantry_id (pantry_id),
    CONSTRAINT fk_pi_pantry FOREIGN KEY (pantry_id)  REFERENCES pantries(id) ON DELETE CASCADE,
    CONSTRAINT fk_pi_inviter FOREIGN KEY (invited_by) REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS pantry_items (
    id                  INT UNSIGNED   NOT NULL AUTO_INCREMENT,
    pantry_id           INT UNSIGNED   NOT NULL,
    ingredient_id       INT UNSIGNED   NOT NULL,
    quantity            DECIMAL(10,3)  NOT NULL DEFAULT 0,
    unit                VARCHAR(20)    NOT NULL,
    low_stock_threshold DECIMAL(10,3)      NULL COMMENT 'trigger notification below this value',
    expiration_date     DATE               NULL,
    updated_at          TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_pantry_ingredient (pantry_id, ingredient_id),
    KEY idx_pi_ingredient_id (ingredient_id),
    CONSTRAINT fk_pi2_pantry     FOREIGN KEY (pantry_id)     REFERENCES pantries(id)    ON DELETE CASCADE,
    CONSTRAINT fk_pi2_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 5. NOTIFICATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
    id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    user_id         INT UNSIGNED  NOT NULL,
    pantry_item_id  INT UNSIGNED      NULL,
    type            ENUM('low_stock','expiring_soon','recipe_suggestion','pantry_invite') NOT NULL,
    message         TEXT          NOT NULL,
    is_read         BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_notif_user_id    (user_id, is_read),
    KEY idx_notif_item_id    (pantry_item_id),
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id)        REFERENCES users(id)        ON DELETE CASCADE,
    CONSTRAINT fk_notif_item FOREIGN KEY (pantry_item_id) REFERENCES pantry_items(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 6. SUPERMARKETS & PRICES
-- ============================================================

CREATE TABLE IF NOT EXISTS supermarkets (
    id          INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    chain_name  VARCHAR(100)    NOT NULL COMMENT 'Mercadona, Lidl, Carrefour…',
    branch_name VARCHAR(100)        NULL,
    address     VARCHAR(255)        NULL,
    city        VARCHAR(100)        NULL,
    country     CHAR(2)         NOT NULL DEFAULT 'ES',
    latitude    DECIMAL(10,8)       NULL,
    longitude   DECIMAL(11,8)       NULL,
    website_url VARCHAR(512)        NULL,
    created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_sm_geo (latitude, longitude),
    KEY idx_sm_city (city, country)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS supermarket_prices (
    id               INT UNSIGNED   NOT NULL AUTO_INCREMENT,
    supermarket_id   INT UNSIGNED   NOT NULL,
    ingredient_id    INT UNSIGNED   NOT NULL,
    product_name     VARCHAR(200)       NULL COMMENT 'brand or product label',
    price            DECIMAL(8,2)   NOT NULL COMMENT 'price in EUR',
    package_quantity DECIMAL(10,3)  NOT NULL DEFAULT 1 COMMENT 'size of the package',
    package_unit     VARCHAR(20)    NOT NULL COMMENT 'kg, L, unit…',
    price_per_unit   DECIMAL(10,4)  AS (price / package_quantity) STORED COMMENT 'computed: EUR per base unit',
    product_url      VARCHAR(512)       NULL,
    last_updated     TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sm_price (supermarket_id, ingredient_id),
    KEY idx_sp_ingredient_id (ingredient_id),
    KEY idx_sp_price         (ingredient_id, price_per_unit),
    CONSTRAINT fk_sp_supermarket FOREIGN KEY (supermarket_id) REFERENCES supermarkets(id) ON DELETE CASCADE,
    CONSTRAINT fk_sp_ingredient  FOREIGN KEY (ingredient_id)  REFERENCES ingredients(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 7. STOCK EXPORTS
-- ============================================================

CREATE TABLE IF NOT EXISTS stock_exports (
    id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    user_id      INT UNSIGNED  NOT NULL,
    pantry_id    INT UNSIGNED  NOT NULL,
    format       ENUM('csv','json','pdf') NOT NULL DEFAULT 'csv',
    file_url     VARCHAR(512)      NULL,
    status       ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
    error_msg    TEXT              NULL,
    requested_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP         NULL,
    PRIMARY KEY (id),
    KEY idx_se_user_id   (user_id),
    KEY idx_se_pantry_id (pantry_id),
    CONSTRAINT fk_se_user   FOREIGN KEY (user_id)   REFERENCES users(id)    ON DELETE CASCADE,
    CONSTRAINT fk_se_pantry FOREIGN KEY (pantry_id) REFERENCES pantries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- 8. USEFUL VIEWS
-- ============================================================

-- Recipes that can be fully made with a given pantry
CREATE OR REPLACE VIEW v_recipes_feasible AS
SELECT
    r.id              AS recipe_id,
    r.title,
    pm.pantry_id,
    COUNT(ri.id)      AS total_ingredients,
    SUM(
        CASE WHEN pi.quantity >= ri.quantity OR ri.is_optional = TRUE THEN 1 ELSE 0 END
    )                 AS covered_ingredients
FROM recipes r
JOIN recipe_ingredients ri  ON ri.recipe_id     = r.id
JOIN pantry_members     pm  ON 1=1
LEFT JOIN pantry_items  pi  ON pi.ingredient_id = ri.ingredient_id
                            AND pi.pantry_id    = pm.pantry_id
WHERE r.is_deleted = FALSE
GROUP BY r.id, r.title, pm.pantry_id
HAVING covered_ingredients = total_ingredients;


-- Cheapest supplier per ingredient
CREATE OR REPLACE VIEW v_cheapest_ingredient_source AS
SELECT
    sp.ingredient_id,
    i.name           AS ingredient_name,
    sp.supermarket_id,
    s.chain_name     AS supermarket_name,
    sp.price_per_unit,
    sp.package_unit,
    sp.product_name,
    s.city,
    s.latitude,
    s.longitude
FROM supermarket_prices sp
JOIN ingredients   i ON i.id = sp.ingredient_id
JOIN supermarkets  s ON s.id = sp.supermarket_id
WHERE sp.price_per_unit = (
    SELECT MIN(sp2.price_per_unit)
    FROM supermarket_prices sp2
    WHERE sp2.ingredient_id = sp.ingredient_id
);


-- Low-stock items across all pantries
CREATE OR REPLACE VIEW v_low_stock_items AS
SELECT
    pi.id             AS pantry_item_id,
    pi.pantry_id,
    pm.user_id,
    i.name            AS ingredient_name,
    pi.quantity,
    pi.unit,
    pi.low_stock_threshold
FROM pantry_items  pi
JOIN ingredients   i  ON i.id  = pi.ingredient_id
JOIN pantry_members pm ON pm.pantry_id = pi.pantry_id
WHERE pi.low_stock_threshold IS NOT NULL
  AND pi.quantity <= pi.low_stock_threshold;


SET FOREIGN_KEY_CHECKS = 1;
-- ============================================================
-- END OF SCHEMA
-- ============================================================
