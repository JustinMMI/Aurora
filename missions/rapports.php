<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const TYPES = ['incident', 'communication'];
const GRAVITES = ['faible', 'moyenne', 'haute'];
const STATUTS = [
    'incident' => ['En cours', 'Résolu'],
    'communication' => ['Publié'],
];

function repondre(array $donnees, int $code = 200): never {
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function texte(string $cle, int $max, bool $obligatoire = false): string {
    $valeur = trim((string)($_POST[$cle] ?? ''));
    if ($obligatoire && $valeur === '') repondre(['erreur' => "Le champ « $cle » est obligatoire."], 400);
    if (mb_strlen($valeur) > $max) repondre(['erreur' => "Le champ « $cle » est trop long ($max caractères max)."], 400);
    return $valeur;
}

function choix(string $cle, array $liste, string $defaut): string {
    $valeur = (string)($_POST[$cle] ?? $defaut);
    return in_array($valeur, $liste, true) ? $valeur : $defaut;
}

function requete_locale(): bool {
    $host = parse_url('http://' . (string)($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST);
    $host = strtolower(trim((string)$host, '[]'));
    $remote = trim((string)($_SERVER['REMOTE_ADDR'] ?? ''), '[]');
    return in_array($host, ['localhost', '127.0.0.1', '::1'], true)
        && in_array($remote, ['127.0.0.1', '::1'], true);
}

function code_local(string $code): bool {
    return requete_locale() && hash_equals('local', trim($code));
}


function censurer(string $texte): string {
    $masquer = static fn(string $m): string => str_repeat('█', mb_strlen($m));
    return preg_replace_callback('/\[\[(.+?)\]\]/su', static fn($m) => $masquer($m[1]), $texte);
}


function date_saisie(string $cle): string {
    $valeur = trim((string)($_POST[$cle] ?? ''));
    try {
        $date = $valeur !== '' ? new DateTimeImmutable($valeur) : new DateTimeImmutable('now');
    } catch (Throwable $e) {
        repondre(['erreur' => 'La date fournie est invalide.'], 400);
    }
    return $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

function date_iso(?string $date): ?string {
    return $date === null ? null : gmdate('Y-m-d\TH:i:s\Z', strtotime($date . ' UTC'));
}

function lire_rapport(PDO $db, int $id): ?array {
    $stmt = $db->prepare('SELECT id, reference, type, date_rapport, titre, nature, gravite, statut, description, resolution, date_resolution, emetteur, alerte, est_public, titre_original, description_original FROM missions WHERE id = ?');
    $stmt->execute([$id]);
    $r = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $hist = $db->prepare("SELECT date_evenement, statut, note FROM mission_history WHERE mission_id = ? AND note NOT IN ('Information rendue publique', 'Information repassée en confidentiel') ORDER BY id");
    $hist->execute([$id]);
    // Une alerte confidentielle n'expose que la version censurée.
    // Une fois rendue publique, on renvoie le texte original.
    $public = !$r['alerte'] || (bool)$r['est_public'];
    if ($public) {
        $r['titre'] = $r['titre_original'] ?? $r['titre'];
        $r['description'] = $r['description_original'] ?? $r['description'];
    }
    return [
        'reference' => $r['reference'], 'type' => $r['type'], 'date' => date_iso($r['date_rapport']),
        'titre' => $r['titre'], 'nature' => $r['nature'], 'gravite' => $r['gravite'], 'statut' => $r['statut'],
        'description' => $r['description'], 'resolution' => $r['resolution'] ?? '',
        'date_resolution' => date_iso($r['date_resolution']), 'emetteur' => $r['emetteur'],
        'alerte' => (bool)$r['alerte'],
        'niveau' => $public ? 'public' : 'confidentiel',
        'censure' => !$public && ($r['titre_original'] !== null || $r['description_original'] !== null),
        'historique' => array_map(static fn($h) => [
            'date' => date_iso($h['date_evenement']), 'statut' => $h['statut'], 'note' => $h['note'],
        ], $hist->fetchAll(PDO::FETCH_ASSOC)),
    ];
}

$action = (string)($_POST['action'] ?? '');
$submittedCode = trim((string)($_POST['code'] ?? ''));
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'verifier' && code_local($submittedCode)) {
    repondre(['ok' => true]);
}

try {
    $config = require dirname(__DIR__) . '/config.php';
    $db = new PDO($config['dsn'], $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Throwable $e) {
    error_log('Aurora database connection failed: ' . $e->getMessage());
    repondre(['erreur' => 'La base de données est momentanément indisponible.'], 503);
}


if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        if (($_GET['action'] ?? '') === 'bandeau') {
            $bandeau = $db->query('SELECT est_actif, mission_id FROM mission_alert_banner WHERE singleton_id = 1')->fetch();
            if (!$bandeau || !(bool)$bandeau['est_actif'] || $bandeau['mission_id'] === null) {
                repondre(['alerte' => null]);
            }
            $alerte = lire_rapport($db, (int)$bandeau['mission_id']);
            if (!$alerte || !$alerte['alerte'] || $alerte['statut'] === 'Résolu' || $alerte['niveau'] !== 'public') {
                repondre(['alerte' => null]);
            }
            repondre(['alerte' => ['reference' => $alerte['reference'], 'titre' => $alerte['titre']]]);
        }

        $ids = $db->query('SELECT id FROM missions ORDER BY date_rapport DESC, id DESC')->fetchAll(PDO::FETCH_COLUMN);
        $rapports = [];
        foreach ($ids as $id) $rapports[] = lire_rapport($db, (int)$id);
        repondre($rapports);
    } catch (Throwable $e) {
        error_log('Aurora report read failed: ' . $e->getMessage());
        repondre(['erreur' => 'Impossible de charger les rapports.'], 500);
    }
}


if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(['erreur' => 'Méthode non autorisée.'], 405);

if (!code_local($submittedCode)) {
    try {
        $hash = $db->query("SELECT setting_value FROM app_settings WHERE setting_key = 'access_code_hash'")->fetchColumn();
    } catch (Throwable $e) {
        error_log('Aurora settings read failed: ' . $e->getMessage());
        repondre(['erreur' => 'La configuration de la base est incomplète.'], 503);
    }
    if (!is_string($hash) || !password_verify($submittedCode, $hash)) {
        sleep(1);
        repondre(['erreur' => 'Code d’accès incorrect.'], 403);
    }
}

if ($action === 'verifier') repondre(['ok' => true]);

try {
    if ($action === 'creer') {
        // « alerte » = incident de gravité haute
        $alerte = choix('type', array_merge(TYPES, ['alerte']), 'incident') === 'alerte';
        $type = $alerte ? 'incident' : choix('type', TYPES, 'incident');
        $prefix = $type === 'incident' ? 'INC' : 'COM';
        $db->beginTransaction();
        $seq = $db->prepare('SELECT next_number FROM mission_sequences WHERE type = ? FOR UPDATE');
        $seq->execute([$type]);
        $number = $seq->fetchColumn();
        if ($number === false) throw new RuntimeException('Mission sequence is missing.');
        $reference = sprintf('%s-%04d', $prefix, (int)$number);
        $db->prepare('UPDATE mission_sequences SET next_number = next_number + 1 WHERE type = ?')->execute([$type]);

        $statut = choix('statut', STATUTS[$type], STATUTS[$type][0]);
        $now = gmdate('Y-m-d H:i:s');
        $gravite = $type === 'incident' ? ($alerte ? 'haute' : choix('gravite', GRAVITES, 'moyenne')) : null;
        $resolution = $statut === 'Résolu' ? texte('resolution', 3000, true) : null;
        $dateResolution = $statut === 'Résolu' ? $now : null;
        
        // La version confidentielle de l'alerte n'expose que le titre vague et les passages masqués.
        $titreBrut = texte('titre', 140, true);
        $descriptionBrute = texte('description', 6000, true);
        $titreCensure = $alerte ? texte('titre_censure', 140, true) : $titreBrut;
        $titre = $alerte ? $titreCensure : $titreBrut;
        $description = $alerte ? censurer($descriptionBrute) : $descriptionBrute;
        $titreOriginal = $alerte ? preg_replace('/\[\[(.+?)\]\]/su', '$1', $titreBrut) : null;
        $descriptionOriginale = $alerte && $description !== $descriptionBrute
            ? preg_replace('/\[\[(.+?)\]\]/su', '$1', $descriptionBrute)
            : null;

        $stmt = $db->prepare('INSERT INTO missions (reference, type, date_rapport, titre, nature, gravite, statut, description, resolution, date_resolution, emetteur, alerte, titre_original, description_original) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            $reference, $type, date_saisie('date'), $titre, texte('nature', 60, true), $gravite,
            $statut, $description, $resolution, $dateResolution,
            texte('emetteur', 80) ?: 'Cellule Les Crackathons', $alerte ? 1 : 0,
            $titreOriginal, $descriptionOriginale,
        ]);
        $id = (int)$db->lastInsertId();
        $db->prepare('INSERT INTO mission_history (mission_id, date_evenement, statut, note) VALUES (?, ?, ?, ?)')->execute([$id, $now, $statut, 'Ouverture du rapport']);
        $db->commit();
        repondre(['ok' => true, 'rapport' => lire_rapport($db, $id)]);
    }

    if ($action === 'maj') {
        $ref = (string)($_POST['reference'] ?? '');
        $db->beginTransaction();
        $stmt = $db->prepare('SELECT id, type, statut, alerte, est_public FROM missions WHERE reference = ? FOR UPDATE');
        $stmt->execute([$ref]);
        $mission = $stmt->fetch();
        if (!$mission) { $db->rollBack(); repondre(['erreur' => 'Rapport introuvable.'], 404); }
        $statut = choix('statut', STATUTS[$mission['type']], $mission['statut']);
        $note = texte('note', 500);
        $resolution = null;
        $dateResolution = null;
        if ($mission['type'] === 'incident' && $statut === 'Résolu') {
            $resolution = texte('resolution', 3000, true);
            if ($mission['statut'] !== 'Résolu') $dateResolution = gmdate('Y-m-d H:i:s');
        }
        $update = $db->prepare("UPDATE missions SET statut = ?, resolution = CASE WHEN ? IS NULL THEN resolution ELSE ? END, date_resolution = COALESCE(date_resolution, ?) WHERE id = ?");
        $update->execute([$statut, $resolution, $resolution, $dateResolution, $mission['id']]);
        if ($mission['alerte']) {
            if ($statut === 'Résolu') {
                $db->prepare('UPDATE mission_alert_banner SET est_actif = 0, mission_id = NULL WHERE singleton_id = 1 AND mission_id = ?')
                    ->execute([$mission['id']]);
            } elseif ($mission['est_public']) {
                $db->prepare('UPDATE mission_alert_banner SET est_actif = 1, mission_id = ? WHERE singleton_id = 1')
                    ->execute([$mission['id']]);
            }
        }
        $note = $note ?: ($statut === 'Résolu' ? 'Incident résolu' : 'Mise à jour');
        $db->prepare('INSERT INTO mission_history (mission_id, date_evenement, statut, note) VALUES (?, ?, ?, ?)')->execute([$mission['id'], gmdate('Y-m-d H:i:s'), $statut, $note]);
        $db->commit();
        repondre(['ok' => true, 'rapport' => lire_rapport($db, (int)$mission['id'])]);
    }

    // Passer une alerte de « confidentiel » à « public » (ou l'inverse). Enregistré en base, sans note dans l'historique.
    if ($action === 'niveau') {
        $public = choix('niveau', ['public', 'confidentiel'], 'confidentiel') === 'public';
        $db->beginTransaction();
        $stmt = $db->prepare('SELECT id, statut FROM missions WHERE reference = ? AND alerte = 1 FOR UPDATE');
        $stmt->execute([(string)($_POST['reference'] ?? '')]);
        $mission = $stmt->fetch();
        if (!$mission) { $db->rollBack(); repondre(['erreur' => 'Alerte introuvable.'], 404); }
        $bandeau = $db->query('SELECT mission_id FROM mission_alert_banner WHERE singleton_id = 1 FOR UPDATE')->fetch();
        if (!$bandeau) throw new RuntimeException('Alert banner configuration is missing.');
        $db->prepare('UPDATE missions SET est_public = ? WHERE id = ?')->execute([$public ? 1 : 0, $mission['id']]);
        if ($public && $mission['statut'] !== 'Résolu') {
            $db->prepare('UPDATE mission_alert_banner SET est_actif = 1, mission_id = ? WHERE singleton_id = 1')
                ->execute([$mission['id']]);
        } elseif ((int)($bandeau['mission_id'] ?? 0) === (int)$mission['id']) {
            $db->prepare('UPDATE mission_alert_banner SET est_actif = 0, mission_id = NULL WHERE singleton_id = 1')
                ->execute();
        }
        $db->prepare("DELETE FROM mission_history WHERE mission_id = ? AND note IN ('Information rendue publique', 'Information repassée en confidentiel')")->execute([$mission['id']]);
        $db->commit();
        repondre(['ok' => true, 'rapport' => lire_rapport($db, (int)$mission['id'])]);
    }

    if ($action === 'supprimer') {
        $db->beginTransaction();
        $stmt = $db->prepare('SELECT id FROM missions WHERE reference = ? FOR UPDATE');
        $stmt->execute([(string)($_POST['reference'] ?? '')]);
        $missionId = $stmt->fetchColumn();
        if ($missionId === false) { $db->rollBack(); repondre(['erreur' => 'Rapport introuvable.'], 404); }
        $db->prepare('UPDATE mission_alert_banner SET est_actif = 0, mission_id = NULL WHERE singleton_id = 1 AND mission_id = ?')
            ->execute([$missionId]);
        $db->prepare('DELETE FROM missions WHERE id = ?')->execute([$missionId]);
        $db->commit();
        repondre(['ok' => true]);
    }
    repondre(['erreur' => 'Action inconnue.'], 400);
} catch (Throwable $e) {
    if ($db->inTransaction()) $db->rollBack();
    error_log('Aurora report write failed: ' . $e->getMessage());
    repondre(['erreur' => 'Impossible d’enregistrer le rapport.'], 500);
}
