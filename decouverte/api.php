<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

function out(array $v, int $s = 200): never
{
    http_response_code($s);
    echo json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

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

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $q = $db->query("SELECT id,title,body,category,published_at FROM discovery_updates WHERE status='published' ORDER BY published_at DESC,id DESC LIMIT 50");
    $faq = $db->query('SELECT id,question,answer,sort_order FROM discovery_faq ORDER BY sort_order,id')->fetchAll();
    out(['updates' => $q->fetchAll(), 'faq' => $faq]);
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
    out([
        'drafts' => $db->query("SELECT id,title,body,category,created_at FROM discovery_updates WHERE status='draft' ORDER BY id DESC")->fetchAll(),
    ]);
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
    }

    out(['ok' => true]);
}

if ($action === 'faq_delete') {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) out(['error' => 'FAQ invalide.'], 400);

    $s = $db->prepare('DELETE FROM discovery_faq WHERE id=?');
    $s->execute([$id]);
    out(['ok' => true]);
}

if ($action === 'save' || $action === 'publish') {
    $draftId = filter_var($_POST['draft_id'] ?? null, FILTER_VALIDATE_INT);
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
            $stmt = $db->prepare("UPDATE discovery_updates SET title=?,body=?,category=?,status='published',published_at=UTC_TIMESTAMP() WHERE id=? AND status='draft'");
        } else {
            $stmt = $db->prepare("UPDATE discovery_updates SET title=?,body=?,category=? WHERE id=? AND status='draft'");
        }

        $stmt->execute([$title, $body, $cat, $draftId]);
        out(['ok' => true]);
    }

    $status = $action === 'publish' ? 'published' : 'draft';
    $stmt = $db->prepare('INSERT INTO discovery_updates(title,body,category,status,created_at,published_at) VALUES(?,?,?,?,UTC_TIMESTAMP(),?)');
    $stmt->execute([$title, $body, $cat, $status, $status === 'published' ? gmdate('Y-m-d H:i:s') : null]);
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

    $s = $db->prepare("UPDATE discovery_updates SET status='published',published_at=UTC_TIMESTAMP() WHERE id=?");
    $s->execute([$id]);
    out(['ok' => true]);
}

out(['error' => 'Action inconnue.'], 400);
