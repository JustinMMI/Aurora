-- Persist the active alert banner and the report selected for display.
-- Import once after database.sql.

CREATE TABLE IF NOT EXISTS mission_alert_banner (
  singleton_id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  est_actif TINYINT(1) NOT NULL DEFAULT 0,
  mission_id BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_alert_banner_mission
    FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO mission_alert_banner (singleton_id, est_actif, mission_id)
SELECT 1, 1, id
FROM missions
WHERE alerte = 1 AND est_public = 1 AND statut <> 'Résolu'
ORDER BY date_rapport DESC, id DESC
LIMIT 1;

INSERT IGNORE INTO mission_alert_banner (singleton_id, est_actif, mission_id)
VALUES (1, 0, NULL);
