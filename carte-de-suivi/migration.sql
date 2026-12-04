-- À importer une seule fois après la création de la base Aurora.
CREATE TABLE IF NOT EXISTS eva_state (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  status ENUM('preparation','en_cours','terminee') NOT NULL DEFAULT 'preparation',
  started_at DATETIME NULL,
  finished_at DATETIME NULL,
  position_q SMALLINT NULL,
  position_r SMALLINT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS eva_route (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  step_order SMALLINT UNSIGNED NOT NULL,
  q SMALLINT NOT NULL,
  r SMALLINT NOT NULL,
  UNIQUE KEY uq_eva_route_order (step_order),
  UNIQUE KEY uq_eva_route_tile (q,r)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS eva_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  q SMALLINT NOT NULL,
  r SMALLINT NOT NULL,
  title VARCHAR(140) NULL,
  issuer VARCHAR(80) NULL,
  message VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL,
  INDEX idx_eva_events_created (created_at,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @eva_add_title = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE eva_events ADD COLUMN title VARCHAR(140) NULL AFTER r',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'eva_events' AND COLUMN_NAME = 'title'
);
PREPARE eva_stmt FROM @eva_add_title;
EXECUTE eva_stmt;
DEALLOCATE PREPARE eva_stmt;

SET @eva_add_issuer = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE eva_events ADD COLUMN issuer VARCHAR(80) NULL AFTER title',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'eva_events' AND COLUMN_NAME = 'issuer'
);
PREPARE eva_stmt FROM @eva_add_issuer;
EXECUTE eva_stmt;
DEALLOCATE PREPARE eva_stmt;

INSERT IGNORE INTO eva_state (id,status) VALUES (1,'preparation');
