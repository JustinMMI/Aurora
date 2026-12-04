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
