<?php


header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const CODE_HASH = '$2y$10$YYD/ZoXapnJjPZpjpwQizOrwnCQ1ECr.7VBNKfX3wvhxn93PYc932';

const FICHIER = __DIR__ . '/data/rapports.json';
const TYPES = ['incident', 'communication'];
const GRAVITES = ['faible', 'moyenne', 'haute'];
const STATUTS = [
    'incident'      => ['En cours', 'Résolu'],
    'communication' => ['Publié'],
];

function repondre($donnees, $code = 200) {
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function texte($cle, $max, $obligatoire = false) {
    $valeur = trim((string)($_POST[$cle] ?? ''));
    if ($obligatoire && $valeur === '') repondre(['erreur' => "Le champ « $cle » est obligatoire."], 400);
    if (mb_strlen($valeur) > $max) repondre(['erreur' => "Le champ « $cle » est trop long ($max caractères max)."], 400);
    return $valeur;
}

function choix($cle, $liste, $defaut) {
    $valeur = (string)($_POST[$cle] ?? $defaut);
    return in_array($valeur, $liste, true) ? $valeur : $defaut;
}

// date venant du formulaire (format 2079-12-03T09:45) -> ISO, sinon maintenant
function date_saisie($cle) {
    $valeur = trim((string)($_POST[$cle] ?? ''));
    $d = $valeur !== '' ? date_create($valeur) : false;
    return ($d ?: date_create())->format('c');
}

// --- Lecture ---
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rapports = file_exists(FICHIER) ? json_decode(file_get_contents(FICHIER), true) : [];
    repondre(is_array($rapports) ? $rapports : []);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(['erreur' => 'Méthode non autorisée.'], 405);

// --- Toutes les écritures demandent le code ---
// (on enlève les espaces autour, pour éviter les erreurs de copier-coller)
// En local (php -S localhost…), pas de code : la requête doit venir de la machine elle-même
// ET viser localhost. Sur l'hébergement en ligne, ces deux conditions ne sont jamais réunies.
$en_local = in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
    && preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '');

if (!$en_local && !password_verify(trim((string)($_POST['code'] ?? '')), CODE_HASH)) {
    sleep(1);
    repondre(['erreur' => 'Code d’accès incorrect.'], 403);
}

$action = $_POST['action'] ?? '';
if ($action === 'verifier') repondre(['ok' => true]);

// verrou : deux personnes qui enregistrent en même temps
if (!is_dir(dirname(FICHIER))) mkdir(dirname(FICHIER), 0755, true);
$f = fopen(FICHIER, 'c+');
flock($f, LOCK_EX);
$rapports = json_decode(stream_get_contents($f), true);
if (!is_array($rapports)) $rapports = [];

function trouver(&$rapports, $ref) {
    foreach ($rapports as $i => $r) if (($r['reference'] ?? '') === $ref) return $i;
    return -1;
}

if ($action === 'creer') {
    $type_saisi = choix('type', array_merge(TYPES, ['alerte']), 'incident');
    $alerte = $type_saisi === 'alerte';
    $type = $alerte ? 'incident' : $type_saisi;
    $prefixe = $type === 'incident' ? 'INC' : 'COM';

    // numéro suivant pour ce type : INC-0001, INC-0002…
    $dernier = 0;
    foreach ($rapports as $r) {
        if (strpos($r['reference'] ?? '', $prefixe) === 0) $dernier = max($dernier, (int)substr($r['reference'], 4));
    }

    $statut = choix('statut', STATUTS[$type], STATUTS[$type][0]);
    $date = date_saisie('date');
    $nouveau = [
        'reference'   => sprintf('%s-%04d', $prefixe, $dernier + 1),
        'type'        => $type,
        'date'        => $date,
        'alerte'      => $alerte,
        'titre'       => texte('titre', 140, true),
        'nature'      => texte('nature', 60, true),
        'gravite'     => $type === 'incident' ? ($alerte ? 'haute' : choix('gravite', GRAVITES, 'moyenne')) : null,
        'statut'      => $statut,
        'description' => texte('description', 6000, true),
        'resolution'  => $statut === 'Résolu' ? texte('resolution', 3000, true) : '',
        'date_resolution' => $statut === 'Résolu' ? date('c') : null,
        'emetteur'    => texte('emetteur', 80) ?: 'Cellule Les Crackathons',
        'historique'  => [['date' => date('c'), 'statut' => $statut, 'note' => 'Ouverture du rapport']],
    ];
    array_unshift($rapports, $nouveau);
    $reponse = ['ok' => true, 'rapport' => $nouveau];

} elseif ($action === 'maj') {
    $i = trouver($rapports, (string)($_POST['reference'] ?? ''));
    if ($i < 0) { flock($f, LOCK_UN); fclose($f); repondre(['erreur' => 'Rapport introuvable.'], 404); }
    $r = &$rapports[$i];
    $statut = choix('statut', STATUTS[$r['type']], $r['statut']);
    $note = texte('note', 500);
    if ($statut === 'Résolu') {
        $r['resolution'] = texte('resolution', 3000, true);
        if ($r['statut'] !== 'Résolu') $r['date_resolution'] = date('c');
    }
    $r['statut'] = $statut;
    $r['historique'][] = ['date' => date('c'), 'statut' => $statut, 'note' => $note ?: ($statut === 'Résolu' ? 'Incident résolu' : 'Mise à jour')];
    $reponse = ['ok' => true, 'rapport' => $r];
    unset($r);

} elseif ($action === 'supprimer') {
    $ref = (string)($_POST['reference'] ?? '');
    $rapports = array_values(array_filter($rapports, fn($r) => ($r['reference'] ?? '') !== $ref));
    $reponse = ['ok' => true];

} else {
    flock($f, LOCK_UN); fclose($f);
    repondre(['erreur' => 'Action inconnue.'], 400);
}

ftruncate($f, 0);
rewind($f);
fwrite($f, json_encode($rapports, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
fflush($f);
flock($f, LOCK_UN);
fclose($f);

repondre($reponse);
