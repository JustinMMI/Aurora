-- Export portable Aurora pour une base MySQL/MariaDB vide.
-- Sélectionner la base cible dans phpMyAdmin avant l’import.
-- Aucun identifiant de connexion n’est inclus.
-- Contenu reconstruit à partir des SQL du projet et du lore fourni;
-- les données uniquement présentes sur l’ancien serveur ne sont pas récupérables ici.

-- ===== database.sql =====

-- Aurora mission database bootstrap. Import once in the newly-created MySQL database.
-- All report and history timestamps are stored in UTC.

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(64) NOT NULL PRIMARY KEY,
  setting_value TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mission_sequences (
  type VARCHAR(20) NOT NULL PRIMARY KEY,
  next_number INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS missions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(20) NOT NULL UNIQUE,
  type ENUM('incident','communication') NOT NULL,
  date_rapport DATETIME NOT NULL,
  titre VARCHAR(140) NOT NULL,
  nature VARCHAR(60) NOT NULL,
  gravite ENUM('faible','moyenne','haute') NULL,
  statut VARCHAR(32) NOT NULL,
  description TEXT NOT NULL,
  resolution TEXT NULL,
  date_resolution DATETIME NULL,
  emetteur VARCHAR(80) NOT NULL,
  alerte TINYINT(1) NOT NULL DEFAULT 0,
  est_public TINYINT(1) NOT NULL DEFAULT 0,
  titre_original VARCHAR(140) NULL,
  description_original TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_missions_date (date_rapport)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mission_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  mission_id BIGINT UNSIGNED NOT NULL,
  date_evenement DATETIME NOT NULL,
  statut VARCHAR(32) NOT NULL,
  note VARCHAR(500) NOT NULL,
  CONSTRAINT fk_history_mission FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE CASCADE,
  INDEX idx_history_mission (mission_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES
('access_code_hash', '$2y$10$YYD/ZoXapnJjPZpjpwQizOrwnCQ1ECr.7VBNKfX3wvhxn93PYc932');

INSERT IGNORE INTO mission_sequences (type, next_number) VALUES ('incident', 2), ('communication', 2);

INSERT IGNORE INTO missions (id, reference, type, date_rapport, titre, nature, gravite, statut, description, resolution, date_resolution, emetteur) VALUES
(1, 'INC-0001', 'incident', '2026-12-03 14:30:00', 'Tempête solaire : liaison avec l''Odyssey IV dégradée', 'Perte de liaison', 'haute', 'En cours', 'Une éjection de masse coronale perturbe les communications entre le Centre de Contrôle Aurora et l''Odyssey IV.\n\nLes transmissions arrivent incomplètes et une partie des paquets de données est perdue. Le site de la cellule passe en mode dégradé tant que la liaison n''est pas rétablie.', '', NULL, 'Cellule Les Crackathons'),
(2, 'COM-0001', 'communication', '2026-12-03 10:00:00', 'Mise en ligne du site de la cellule', 'Communiqué', NULL, 'Publié', 'La cellule de communication Les Crackathons a mis en ligne son site.\n\nIl présente la mission AURORA, les six membres de l''équipage de l''Odyssey IV et le journal des transmissions reçues par le Centre de Contrôle Aurora. Il sera mis à jour au fil des prochaines transmissions.', '', NULL, 'Cellule Les Crackathons');

INSERT IGNORE INTO mission_history (mission_id, date_evenement, statut, note) VALUES
(1, '2026-12-03 14:30:00', 'En cours', 'Ouverture du rapport'),
(2, '2026-12-03 10:00:00', 'Publié', 'Ouverture du rapport');


-- ===== missions/alert-banner.sql =====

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


-- ===== decouverte/migration.sql =====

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


-- ===== carte-de-suivi/migration.sql =====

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


-- ===== decouverte/seed-lore.sql =====

-- Import de démonstration du lore NOVA.
-- Ce script est insert-only et peut être relancé sans dupliquer ses entrées.
-- Il ne supprime ni ne modifie les données déjà présentes.
-- Importer d’abord migration.sql si les tables Découverte ne sont pas créées.

START TRANSACTION;

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-07 · Briefing confidentiel — le signal',
  'Transmission Odyssey IV — 03/12, 19:46.\n\nCe soir, nos systèmes ont capté un signal anormal en provenance de la vallée d’Aurelia, secteur 7. Fréquence inconnue, durée de 3 min 42 s, aucune correspondance dans nos bases. Le Dr Patel demande une EVA d’investigation urgente. La commandante Ripley évalue les risques.\n\n« Ce signal ne correspond à rien de connu. Il peut être géologique ou atmosphérique. La fréquence est trop régulière pour être du bruit. Il faut aller examiner la zone. »',
  'Mystère',
  'published',
  '2026-12-03 19:46:00',
  '2026-12-03 19:46:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-07 · Briefing confidentiel — le signal'
);

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-08 · EVA en direct — exploration du secteur 7',
  'Transmission Odyssey IV — 03/12, 22:01. Laurent et Wong approchent du secteur 7. Visibilité correcte, sol stable. À 200 mètres, un reflet inhabituel apparaît. L’équipe poursuit l’approche.\n\n« C’est une formation cristalline. Elle est translucide, haute d’environ 3 mètres, et pulse faiblement de manière régulière. Patel va bientôt recevoir les images. »',
  'Information',
  'published',
  '2026-12-03 22:01:00',
  '2026-12-03 22:01:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-08 · EVA en direct — exploration du secteur 7'
);

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-09 · Découverte confirmée — Protocole NOVA',
  'Transmission Odyssey IV — 04/12, 00:01. Laurent et Wong ont découvert une structure cristalline bioluminescente de 3,2 mètres. Elle émet de la lumière selon un cycle de 47 secondes. Le signal initial provient de la structure. Les instruments relèvent aussi un champ électromagnétique faible mais mesurable.\n\nActivation du protocole NOVA : les observations sont confirmées et les communications restent factuelles. La cellule scientifique poursuit les mesures.',
  'Information',
  'published',
  '2026-12-04 00:01:00',
  '2026-12-04 00:01:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-09 · Découverte confirmée — Protocole NOVA'
);

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-10 · Manipulation et désinformation',
  'Transmission Odyssey IV — 04/12, 02:01. Alerte sécurité CCA : une cellule de communication a manipulé le système de scoring du Centre de Contrôle. Plus de 3 600 CM frauduleux ont été injectés dans le classement.\n\nEn parallèle, une rumeur en ligne affirme que le CCA dissimule la nature de la découverte. La commandante Ripley rappelle à toutes les équipes de s’en tenir aux observations vérifiées et de préserver l’intégrité des relevés.',
  'Information',
  'published',
  '2026-12-04 02:01:00',
  '2026-12-04 02:01:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-10 · Manipulation et désinformation'
);

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-11 · Crise médiatique — familles harcelées',
  'Transmission Odyssey IV — 04/12, 03:31. La couverture médiatique s’intensifie. La mère du Dr Silva est harcelée à son domicile. Une vidéo truquée montrant une scène à bord du vaisseau circule en ligne. Les appels au standard CCA ont augmenté de plus de 2 000 %. Une réponse coordonnée est lancée sur tous les canaux.',
  'Alerte',
  'published',
  '2026-12-04 03:31:00',
  '2026-12-04 03:31:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-11 · Crise médiatique — familles harcelées'
);

INSERT INTO discovery_updates (
  title,
  body,
  category,
  status,
  created_at,
  published_at
)
SELECT
  'EVT-13 · Le signal retour',
  'Transmission Odyssey IV — 04/12, 10:31. LOG AUTOMATIQUE — ALERTE MAXIMALE. La structure du secteur 7 a modifié son cycle de pulsation : la période est passée de 47 secondes à 4,7 secondes. Le champ électromagnétique a été multiplié par dix.\n\nLe spectre contient désormais une séquence répétée et structurée. Le Dr Patel et le Lt Laurent sont réunis dans le module scientifique.\n\nTransmission de la commandante Ripley : « Toutes les cellules du CCA, écoutez-moi. Oubliez les crises, les rumeurs et le classement. Quelque chose a répondu. C’est à vous de décider ce que l’humanité dit en retour. Répondez. »',
  'Information',
  'published',
  '2026-12-04 10:31:00',
  '2026-12-04 10:31:00'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_updates
  WHERE title = 'EVT-13 · Le signal retour'
);

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '[]',
  '{"metrics":[{"category":"Durée du signal","value":"222","unit":"s"},{"category":"Correspondances en base","value":"0","unit":"entrée"}],"evolution":null,"charts":[]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-07 · Briefing confidentiel — le signal'
  AND update_row.created_at = '2026-12-03 19:46:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '["../assets/images/ID%20Cards/laurent.png","../assets/images/ID%20Cards/wong.png"]',
  '{"metrics":[{"category":"Distance du reflet","value":"200","unit":"m"},{"category":"Hauteur estimée","value":"3","unit":"m"}],"evolution":null,"charts":[]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-08 · EVA en direct — exploration du secteur 7'
  AND update_row.created_at = '2026-12-03 22:01:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '["../assets/images/ID%20Cards/patel.png","../assets/images/ID%20Cards/laurent.png"]',
  '{"metrics":[{"category":"Hauteur confirmée","value":"3,2","unit":"m"},{"category":"Cycle initial","value":"47","unit":"s"},{"category":"Note de lisibilité du relevé","value":"15/20","unit":""}],"evolution":null,"charts":[]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-09 · Découverte confirmée — Protocole NOVA'
  AND update_row.created_at = '2026-12-04 00:01:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '[]',
  '{"metrics":[{"category":"CM injectés","value":"3 600+","unit":""}],"evolution":null,"charts":[]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-10 · Manipulation et désinformation'
  AND update_row.created_at = '2026-12-04 02:01:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '[]',
  '{"metrics":[{"category":"Hausse des appels","value":"2 000+","unit":"%"}],"evolution":null,"charts":[{"title":"Hausse des appels au standard","type":"bar","points":[{"label":"Hausse rapportée","value":2000}]}]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-11 · Crise médiatique — familles harcelées'
  AND update_row.created_at = '2026-12-04 03:31:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_update_details (
  update_id,
  images_json,
  metrics_json
)
SELECT
  update_row.id,
  '["../assets/images/ID%20Cards/patel.png","../assets/images/ID%20Cards/ripley.png"]',
  '{"metrics":[{"category":"Période actuelle","value":"4,7","unit":"s"},{"category":"Champ E.M.","value":"10","unit":"× le relevé initial"}],"evolution":{"name":"Période du cycle lumineux","points":[{"label":"00:01 · EVT-09","value":47},{"label":"10:31 · EVT-13","value":4.7}]},"charts":[{"title":"Réduction de la période du cycle","type":"pie","points":[{"label":"Période restante","value":10},{"label":"Réduction mesurée","value":90}]},{"title":"Champ électromagnétique relatif","type":"bar","points":[{"label":"Relevé initial","value":1},{"label":"EVT-13","value":10}]}]}'
FROM discovery_updates AS update_row
WHERE update_row.title = 'EVT-13 · Le signal retour'
  AND update_row.created_at = '2026-12-04 10:31:00'
  AND NOT EXISTS (
    SELECT 1
    FROM discovery_update_details AS detail_row
    WHERE detail_row.update_id = update_row.id
  );

INSERT INTO discovery_faq (
  question,
  answer,
  sort_order
)
SELECT
  'Comment le cycle lumineux a-t-il évolué ?',
  'Le cycle initial mesurait 47 secondes. À 10:31, la nouvelle période mesurée est de 4,7 secondes.',
  50
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_faq
  WHERE question = 'Comment le cycle lumineux a-t-il évolué ?'
);

INSERT INTO discovery_faq (
  question,
  answer,
  sort_order
)
SELECT
  'De combien le champ électromagnétique a-t-il augmenté ?',
  'Le relevé automatique d’EVT-13 indique une hausse d’un facteur dix par rapport au relevé initial.',
  60
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1
  FROM discovery_faq
  WHERE question = 'De combien le champ électromagnétique a-t-il augmenté ?'
);

COMMIT;
