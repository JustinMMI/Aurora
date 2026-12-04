<?php
declare(strict_types=1);

ob_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

function out(array $v, int $s = 200): never
{
    if (ob_get_level() > 0) ob_clean();
    http_response_code($s);
    echo json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

set_exception_handler(static function (Throwable $error): void {
    error_log('Discovery API: ' . $error->getMessage());
    if (ob_get_level() > 0) ob_clean();
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Erreur interne du journal Découverte.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
});

register_shutdown_function(static function (): void {
    $error = error_get_last();
    if (!$error || !in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) return;
    error_log('Discovery API fatal: ' . $error['message']);
    if (ob_get_level() > 0) ob_clean();
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Erreur interne du journal Découverte.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
});

function local_access(string $c): bool
{
    $h = strtolower((string) parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST));
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $private = in_array($h, ['localhost', '127.0.0.1'], true)
        || preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $h) === 1;

    return $private
        && in_array($ip, ['127.0.0.1', '::1', $h], true)
        && hash_equals('local', trim($c));
}

try {
    $cfg = require dirname(__DIR__) . '/config.php';
    $db = new PDO(
        $cfg['dsn'],
        $cfg['username'],
        $cfg['password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    );
} catch (Throwable $e) {
    error_log('Discovery DB: ' . $e->getMessage());
    out(['error' => 'Base de données indisponible. Importez decouverte/migration.sql.'], 503);
}

$forbidden = ['vie', 'extraterrestre', 'alien', 'organisme', 'créature'];

function forbidden_terms(string $text, array $terms): array
{
    $found = [];

    foreach ($terms as $term) {
        if (preg_match('/(?<![\pL\pN])' . preg_quote($term, '/') . '(?![\pL\pN])/iu', $text)) {
            $found[] = $term;
        }
    }

    return $found;
}

function detail_data(PDO $db, int $updateId): array
{
    $query = $db->prepare('SELECT images_json, metrics_json FROM discovery_update_details WHERE update_id=?');
    $query->execute([$updateId]);
    $details = $query->fetch();

    return [
        'images' => $details ? (json_decode($details['images_json'], true) ?: []) : [],
        'metrics' => $details ? (json_decode($details['metrics_json'], true) ?: []) : [],
    ];
}

function submitted_science(): array
{
    $raw = json_decode((string) ($_POST['metrics'] ?? '{}'), true);
    if (!is_array($raw)) out(['error' => 'Les données scientifiques sont invalides.'], 400);

    if (!array_key_exists('metrics', $raw) && !array_key_exists('evolution', $raw) && !array_key_exists('charts', $raw)) {
        $raw = ['metrics' => $raw];
    }
    $rawMetrics = $raw['metrics'] ?? [];
    if (!is_array($rawMetrics)) out(['error' => 'Les mesures scientifiques sont invalides.'], 400);
    $metrics = [];
    foreach (array_slice($rawMetrics, 0, 12) as $metric) {
        if (!is_array($metric)) continue;
        $category = trim((string) ($metric['category'] ?? ''));
        $value = trim((string) ($metric['value'] ?? ''));
        $unit = trim((string) ($metric['unit'] ?? ''));
        if ($category === '' && $value === '' && $unit === '') continue;
        if ($category === '' || $value === '' || mb_strlen($category) > 40 || mb_strlen($value) > 80 || mb_strlen($unit) > 20) {
            out(['error' => 'Chaque donnée doit avoir une catégorie et une valeur valides.'], 400);
        }
        $metrics[] = ['category' => $category, 'value' => $value, 'unit' => $unit];
    }

    $normalizePoints = static function ($points, int $maximum, bool $nonNegative = false): array {
        if (!is_array($points)) out(['error' => 'Les points du graphique sont invalides.'], 400);
        $normalized = [];
        foreach (array_slice($points, 0, $maximum) as $point) {
            if (!is_array($point)) continue;
            $label = trim((string) ($point['label'] ?? ''));
            $value = filter_var($point['value'] ?? null, FILTER_VALIDATE_FLOAT);
            if ($label === '' || $value === false || !is_finite((float) $value) || ($nonNegative && $value < 0) || mb_strlen($label) > 40) {
                out(['error' => 'Chaque point doit avoir un nom et une valeur numérique valide.'], 400);
            }
            $normalized[] = ['label' => $label, 'value' => (float) $value];
        }
        return $normalized;
    };

    $evolution = null;
    if (is_array($raw['evolution'] ?? null)) {
        $points = $normalizePoints($raw['evolution']['points'] ?? [], 12);
        if (count($points) >= 2) {
            $name = trim((string) ($raw['evolution']['name'] ?? 'Évolution'));
            $evolution = ['name' => mb_substr($name ?: 'Évolution', 0, 60), 'points' => $points];
        }
    }

    $charts = [];
    $allowedTypes = ['bar', 'pie', 'doughnut', 'line'];
    foreach (array_slice(is_array($raw['charts'] ?? null) ? $raw['charts'] : [], 0, 6) as $chart) {
        if (!is_array($chart)) continue;
        $type = (string) ($chart['type'] ?? 'bar');
        if (!in_array($type, $allowedTypes, true)) out(['error' => 'Type de graphique non pris en charge.'], 400);
        $points = $normalizePoints($chart['points'] ?? [], 12, true);
        if (!$points) continue;
        if ($type === 'pie' || $type === 'doughnut') {
            $total = array_sum(array_column($points, 'value'));
            if ($total > 100 + 1e-9) {
                out(['error' => 'La somme des valeurs d’un camembert ou d’un anneau ne peut pas dépasser 100 %.'], 400);
            }
        }
        $charts[] = [
            'title' => mb_substr(trim((string) ($chart['title'] ?? 'Graphique scientifique')), 0, 80),
            'type' => $type,
            'points' => $points,
        ];
    }

    return ['metrics' => $metrics, 'evolution' => $evolution, 'charts' => $charts];
}

function save_update_details(PDO $db, int $updateId, array $metrics): void
{
    $details = detail_data($db, $updateId);
    $images = $details['images'];
    $files = $_FILES['images'] ?? null;

    if (is_array($files) && isset($files['name']) && is_array($files['name'])) {
        $fileCount = count($files['name']);
        for ($index = 0; $index < $fileCount; $index++) {
            $error = (int) ($files['error'][$index] ?? UPLOAD_ERR_NO_FILE);
            if ($error === UPLOAD_ERR_NO_FILE) continue;
            if ($error !== UPLOAD_ERR_OK) out(['error' => 'Le transfert d’une image a échoué.'], 400);
            if (count($images) >= 5) out(['error' => 'Une actualité peut contenir au maximum 5 images.'], 400);

            $temporaryPath = (string) ($files['tmp_name'][$index] ?? '');
            if ($temporaryPath === '' || !is_uploaded_file($temporaryPath) || (int) ($files['size'][$index] ?? 0) > 1024 * 1024) {
                out(['error' => 'Chaque image doit être valide et ne pas dépasser 1 Mo.'], 400);
            }

            $mime = (new finfo(FILEINFO_MIME_TYPE))->file($temporaryPath);
            $dimensions = @getimagesize($temporaryPath);
            $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            if (!is_string($mime) || !isset($extensions[$mime]) || !is_array($dimensions) || ($dimensions['mime'] ?? '') !== $mime || (int) $dimensions[0] * (int) $dimensions[1] > 60000000) {
                out(['error' => 'Format d’image invalide. Utilisez JPG, PNG ou WebP.'], 400);
            }

            $directory = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'discovery';
            if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
                out(['error' => 'Impossible de préparer le dossier des images.'], 500);
            }

            $filename = bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
            if (!move_uploaded_file($temporaryPath, $directory . DIRECTORY_SEPARATOR . $filename)) {
                out(['error' => 'Impossible d’enregistrer une image.'], 500);
            }
            $images[] = 'uploads/discovery/' . $filename;
        }
    }

    if (count($images) > 5) out(['error' => 'Une actualité peut contenir au maximum 5 images.'], 400);

    $save = $db->prepare('INSERT INTO discovery_update_details(update_id,images_json,metrics_json) VALUES(?,?,?) ON DUPLICATE KEY UPDATE images_json=VALUES(images_json),metrics_json=VALUES(metrics_json)');
    $save->execute([$updateId, json_encode($images, JSON_UNESCAPED_SLASHES), json_encode($metrics, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

function check_access(PDO $db, array $terms): string
{
    $code = trim((string) ($_POST['code'] ?? ''));
    if (local_access($code)) return $code;

    $hash = $db->query("SELECT setting_value FROM app_settings WHERE setting_key='access_code_hash'")->fetchColumn();
    if (!is_string($hash) || !password_verify($code, $hash)) {
        usleep(700000);
        out(['error' => 'Code d’accès incorrect.'], 403);
    }

    return $code;
}

function submitted_publication_time(): string
{
    $value = trim((string) ($_POST['published_at'] ?? ''));
    if ($value === '') return gmdate('Y-m-d H:i:s');

    try {
        $date = new DateTimeImmutable($value);
    } catch (Throwable $error) {
        out(['error' => 'La date et l’heure de publication sont invalides.'], 400);
    }

    return $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $q = $db->query("SELECT u.id,u.title,u.body,u.category,u.published_at,d.images_json,d.metrics_json FROM discovery_updates u LEFT JOIN discovery_update_details d ON d.update_id=u.id WHERE u.status='published' ORDER BY u.published_at DESC,u.id DESC LIMIT 50");
    $faq = $db->query('SELECT id,question,answer,sort_order FROM discovery_faq ORDER BY sort_order,id')->fetchAll();
    $updates = $q->fetchAll();
    foreach ($updates as &$update) {
        $update['images'] = json_decode((string) ($update['images_json'] ?? '[]'), true) ?: [];
        $update['metrics'] = json_decode((string) ($update['metrics_json'] ?? '[]'), true) ?: [];
        unset($update['images_json'], $update['metrics_json']);
    }
    unset($update);
    out(['updates' => $updates, 'faq' => $faq]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    out(['error' => 'Méthode non autorisée.'], 405);
}

$code = check_access($db, $forbidden);
$action = (string) ($_POST['action'] ?? '');

if ($action === 'verifier') {
    out([
        'ok' => true,
        'recommended' => [
            'phénomène naturel inexpliqué',
            'structure d’origine inconnue',
            'découverte scientifique majeure',
            'anomalie géologique active',
        ],
    ]);
}

if ($action === 'drafts') {
    $drafts = $db->query("SELECT u.id,u.title,u.body,u.category,u.created_at,u.published_at,d.images_json,d.metrics_json FROM discovery_updates u LEFT JOIN discovery_update_details d ON d.update_id=u.id WHERE u.status='draft' ORDER BY u.id DESC")->fetchAll();
    foreach ($drafts as &$draft) {
        $draft['images'] = json_decode((string) ($draft['images_json'] ?? '[]'), true) ?: [];
        $draft['metrics'] = json_decode((string) ($draft['metrics_json'] ?? '[]'), true) ?: [];
        unset($draft['images_json'], $draft['metrics_json']);
    }
    unset($draft);
    out(['drafts' => $drafts]);
}

if ($action === 'updates_reset') {
    $db->exec('DELETE FROM discovery_updates');
    out(['ok' => true]);
}

if ($action === 'faq_save') {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    $question = trim((string) ($_POST['question'] ?? ''));
    $answer = trim((string) ($_POST['answer'] ?? ''));
    $order = filter_var($_POST['sort_order'] ?? 0, FILTER_VALIDATE_INT);

    if ($question === '' || $answer === '' || $order === false || $order < 0 || $order > 9999) {
        out(['error' => 'Question, réponse et ordre valide obligatoires.'], 400);
    }

    if (mb_strlen($question) > 220 || mb_strlen($answer) > 3000) {
        out(['error' => 'Question ou réponse trop longue.'], 400);
    }

    $found = forbidden_terms($question . "\n" . $answer, $forbidden);
    if ($found) {
        out(['error' => 'Enregistrement bloqué : retirez les termes interdits.', 'terms' => $found], 422);
    }

    if ($id) {
        $check = $db->prepare('SELECT 1 FROM discovery_faq WHERE id=?');
        $check->execute([$id]);
        if (!$check->fetchColumn()) out(['error' => 'FAQ introuvable.'], 404);

        $s = $db->prepare('UPDATE discovery_faq SET question=?,answer=?,sort_order=? WHERE id=?');
        $s->execute([$question, $answer, $order, $id]);
    } else {
        $s = $db->prepare('INSERT INTO discovery_faq(question,answer,sort_order) VALUES(?,?,?)');
        $s->execute([$question, $answer, $order]);
        $id = (int) $db->lastInsertId();
    }

    out(['ok' => true, 'faq' => ['id' => (int) $id, 'question' => $question, 'answer' => $answer, 'sort_order' => $order]]);
}

if ($action === 'faq_delete') {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) out(['error' => 'FAQ invalide.'], 400);

    $s = $db->prepare('DELETE FROM discovery_faq WHERE id=?');
    $s->execute([$id]);
    out(['ok' => true, 'deleted_id' => (int) $id]);
}

if ($action === 'save' || $action === 'publish') {
    $draftId = filter_var($_POST['draft_id'] ?? null, FILTER_VALIDATE_INT);
    $publishedAt = submitted_publication_time();
    $metrics = submitted_science();
    $title = trim((string) ($_POST['title'] ?? ''));
    $body = trim((string) ($_POST['body'] ?? ''));
    $cat = trim((string) ($_POST['category'] ?? 'Observation'));

    if ($title === '' || $body === '') out(['error' => 'Titre et texte obligatoires.'], 400);
    if (mb_strlen($title) > 180 || mb_strlen($body) > 10000 || mb_strlen($cat) > 50) {
        out(['error' => 'Un champ dépasse la longueur autorisée.'], 400);
    }

    if ($action === 'publish') {
        $found = forbidden_terms($title . "\n" . $body, $forbidden);
        if ($found) {
            out(['error' => 'Publication bloquée : retirez les termes interdits du titre ou du texte.', 'terms' => $found], 422);
        }
    }

    if ($draftId) {
        $check = $db->prepare("SELECT 1 FROM discovery_updates WHERE id=? AND status='draft'");
        $check->execute([$draftId]);
        if (!$check->fetchColumn()) out(['error' => 'Brouillon introuvable.'], 404);

        if ($action === 'publish') {
            $stmt = $db->prepare("UPDATE discovery_updates SET title=?,body=?,category=?,status='published',published_at=? WHERE id=? AND status='draft'");
        } else {
            $stmt = $db->prepare("UPDATE discovery_updates SET title=?,body=?,category=?,published_at=? WHERE id=? AND status='draft'");
        }

        $stmt->execute([$title, $body, $cat, $publishedAt, $draftId]);
        save_update_details($db, (int) $draftId, $metrics);
        out(['ok' => true]);
    }

    $status = $action === 'publish' ? 'published' : 'draft';
    $stmt = $db->prepare('INSERT INTO discovery_updates(title,body,category,status,created_at,published_at) VALUES(?,?,?,?,UTC_TIMESTAMP(),?)');
    $stmt->execute([$title, $body, $cat, $status, $publishedAt]);
    save_update_details($db, (int) $db->lastInsertId(), $metrics);
    out(['ok' => true]);
}

if ($action === 'publish_draft') {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) out(['error' => 'Brouillon introuvable.'], 400);

    $s = $db->prepare("SELECT title,body FROM discovery_updates WHERE id=? AND status='draft'");
    $s->execute([$id]);
    $row = $s->fetch();
    if (!$row) out(['error' => 'Brouillon introuvable.'], 404);

    $found = forbidden_terms($row['title'] . "\n" . $row['body'], $forbidden);
    if ($found) {
        out(['error' => 'Publication bloquée : corrigez le brouillon puis enregistrez-le à nouveau.', 'terms' => $found], 422);
    }

    $s = $db->prepare("UPDATE discovery_updates SET status='published',published_at=COALESCE(published_at,UTC_TIMESTAMP()) WHERE id=?");
    $s->execute([$id]);
    out(['ok' => true]);
}

out(['error' => 'Action inconnue.'], 400);
