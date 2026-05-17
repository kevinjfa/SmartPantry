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
('kgs', 'kgs', TRUE),
('L', 'l', TRUE),
('units', 'units', FALSE),
('cans', 'cans', FALSE),
('bags', 'bags', FALSE),
('bottles', 'bottles', FALSE);