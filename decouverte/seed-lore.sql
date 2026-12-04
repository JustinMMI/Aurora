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
