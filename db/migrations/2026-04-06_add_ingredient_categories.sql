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
