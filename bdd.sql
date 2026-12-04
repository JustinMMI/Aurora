-- Suivi EVA
-- À importer après la création de la base Aurora et après chaque évolution du schéma EVA.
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
  is_final TINYINT(1) NOT NULL DEFAULT 0,
  image_path VARCHAR(255) NULL,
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

SET @eva_add_is_final = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE eva_events ADD COLUMN is_final TINYINT(1) NOT NULL DEFAULT 0 AFTER message',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'eva_events' AND COLUMN_NAME = 'is_final'
);
PREPARE eva_stmt FROM @eva_add_is_final;
EXECUTE eva_stmt;
DEALLOCATE PREPARE eva_stmt;

SET @eva_add_image_path = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE eva_events ADD COLUMN image_path VARCHAR(255) NULL AFTER is_final',
    'SELECT 1')
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'eva_events' AND COLUMN_NAME = 'image_path'
);
PREPARE eva_stmt FROM @eva_add_image_path;
EXECUTE eva_stmt;
DEALLOCATE PREPARE eva_stmt;

INSERT IGNORE INTO eva_state (id,status) VALUES (1,'preparation');

-- Découverte
CREATE TABLE IF NOT EXISTS discovery_updates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'Observation',
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL,
  published_at DATETIME NULL,
  INDEX idx_discovery_feed(status,published_at,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS discovery_update_details (
  update_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  images_json LONGTEXT NOT NULL,
  metrics_json LONGTEXT NOT NULL,
  CONSTRAINT fk_discovery_update_details_update
    FOREIGN KEY (update_id) REFERENCES discovery_updates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS discovery_faq (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(220) NOT NULL,
  answer TEXT NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_discovery_faq_order(sort_order,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO discovery_faq(id,question,answer,sort_order) VALUES
(1,'Quelle est la hauteur de la structure ?','La structure observée par Laurent et Wong atteint une hauteur de 3,2 mètres.',10),
(2,'Comment varie sa lumière ?','Les relevés montrent une variation lumineuse qui se répète selon un cycle de 4,7 secondes.',20),
(3,'D’où venait le signal détecté ?','Le signal détecté précédemment provient de la zone de la structure. Les analyses se poursuivent pour en caractériser l’origine.',30),
(4,'Qu’a détecté l’équipe ?','Les instruments ont relevé un champ électromagnétique faible. La mesure est confirmée et fait l’objet d’analyses complémentaires.',40);
UPDATE discovery_faq SET answer='Les relevés montrent une variation lumineuse qui se répète selon un cycle de 4,7 secondes.' WHERE id=2;

-- Bandeau d'alerte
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

-- Tableau de bord
CREATE TABLE IF NOT EXISTS dashboard_stats (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  value VARCHAR(80) NOT NULL,
  per_second BIGINT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dashboard_timeline (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_date DATETIME NOT NULL,
  type ENUM('mission','eva','decouverte','communication','incident') NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dashboard_points (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  x TINYINT UNSIGNED NOT NULL,
  y TINYINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  body VARCHAR(255) NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO dashboard_stats(id,label,value,per_second,sort_order) VALUES
(1,'JOURS DE MISSION','549',NULL,10),
(2,'JOURS EN ORBITE','13',NULL,20),
(3,'KM PARCOURUS','3973200000000',61200,30),
(4,'DÉLAI DU SIGNAL','20 min',NULL,40),
(5,'DÉCOUVERTES','1',NULL,50),
(6,'SORTIES EVA','2',NULL,60),
(7,'ÉQUIPAGE','6 / 6',NULL,70),
(8,'VITESSE','61 200 km/s',NULL,80);

INSERT IGNORE INTO dashboard_timeline(id,event_date,type,title,body) VALUES
(1,'2079-11-20 14:12:00','mission','Arrivée en orbite de Kepler-452c','Après 18 mois de voyage, l''Odyssey IV se place en orbite autour de l''exoplanète.'),
(2,'2079-11-23 08:30:00','communication','Premières images de la surface','Le vaisseau transmet ses premières images haute définition de Kepler-452c.'),
(3,'2079-11-27 10:05:00','eva','Survol de la zone Alpha','Le Lt. Laurent pilote un survol à basse altitude pour repérer un site d''atterrissage.'),
(4,'2079-11-30 07:40:00','eva','Première sortie dans le secteur 7','Laurent et Wong posent la navette et explorent la vallée d''Aurelia.'),
(5,'2079-12-01 16:22:00','decouverte','Découverte d''une structure cristalline','Une structure bioluminescente de 3,2 m est observée dans le secteur 7. Son cycle lumineux dure 4,7 s.'),
(6,'2079-12-03 21:15:00','incident','Rumeur #AuroraAlien','Une fausse vidéo se propage sur les réseaux sociaux. Le CCA ouvre son centre de crise.'),
(7,'2079-12-04 03:31:00','communication','Démenti officiel du CCA','Le CCA confirme : aucune vie extraterrestre à bord, les six membres d''équipage vont bien.');

INSERT IGNORE INTO dashboard_points(id,x,y,name,body,sort_order) VALUES
(1,3,9,'Site d''atterrissage','Zone où la navette s''est posée.',10),
(2,6,6,'Vallée d''Aurelia','Zone principale d''exploration de l''EVA.',20),
(3,8,4,'Structure cristalline','Découverte NOVA, observée par Laurent et Wong.',30),
(4,10,2,'Zone Alpha','Repérée lors du survol à basse altitude.',40);
