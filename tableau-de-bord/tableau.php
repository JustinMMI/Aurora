<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function repondre(array $donnees, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

try {
    $cfg = require dirname(__DIR__) . '/config.php';
    $db = new PDO($cfg['dsn'], $cfg['username'], $cfg['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    $chiffres = $db->query('SELECT label, value, per_second FROM dashboard_stats ORDER BY sort_order, id')->fetchAll();
    $chronologie = $db->query("SELECT DATE_FORMAT(event_date, '%Y-%m-%dT%H:%i') AS date, type, title, body FROM dashboard_timeline ORDER BY event_date")->fetchAll();
    $points = $db->query('SELECT x, y, name, body FROM dashboard_points ORDER BY sort_order, id')->fetchAll();
} catch (Throwable $e) {
    error_log('Tableau de bord : ' . $e->getMessage());
    repondre(['erreur' => 'Base de données indisponible.'], 503);
}

repondre([
    'miseAJour' => $chronologie ? end($chronologie)['date'] : null,
    'chiffres' => array_map(fn($c) => [
        'nom' => $c['label'],
        'valeur' => is_numeric($c['value']) ? $c['value'] + 0 : $c['value'],
        'parSeconde' => $c['per_second'] === null ? null : (int) $c['per_second'],
    ], $chiffres),
    'chronologie' => array_map(fn($e) => [
        'date' => $e['date'],
        'type' => $e['type'],
        'titre' => $e['title'],
        'texte' => $e['body'],
    ], $chronologie),
    'pointsInteret' => array_map(fn($p) => [
        'x' => (int) $p['x'],
        'y' => (int) $p['y'],
        'nom' => $p['name'],
        'texte' => $p['body'],
    ], $points),
]);
