<?php
// API du registre des rapports officiels
//  GET  rapports.php            -> liste des rapports (JSON)
//  POST rapports.php action=creer     -> ajoute un rapport (mot de passe requis)
//  POST rapports.php action=supprimer -> supprime un rapport (mot de passe requis)

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Empreinte du mot de passe de publication (le mot de passe lui-même n'est pas stocké ici).
// Pour le changer : php -r 'echo password_hash("nouveau-mot-de-passe", PASSWORD_DEFAULT);'
const MOT_DE_PASSE_HASH = '$2y$10$PBLbfzCOqg71kVAA4WQ4juzncxQ2tyaHqPm1yzX9mHZ.kE4t/kCYO';

const FICHIER = __DIR__ . '/data/rapports.json';
const CATEGORIES = ['Science', 'Vie à bord', 'Alerte', 'Communication'];
const CLASSIFICATIONS = ['Public', 'Restreint', 'Confidentiel'];
const STATUTS = ['Validé', 'En attente', 'En révision', 'Archivé'];

function repondre($donnees, $code = 200) {
    http_response_code($code);
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function lire_rapports() {
    if (!file_exists(FICHIER)) return [];
    $contenu = json_decode(file_get_contents(FICHIER), true);
    return is_array($contenu) ? $contenu : [];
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

// lien accepté seulement s'il commence par http(s):// ou est un chemin du site
function lien($cle) {
    $valeur = texte($cle, 500);
    if ($valeur === '') return '';
    if (!preg_match('#^(https?://|\.\./|/|assets/)#i', $valeur)) {
        repondre(['erreur' => "Le lien « $cle » doit commencer par http:// ou https://."], 400);
    }
    return $valeur;
}

// --- Lecture ---
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    repondre(lire_rapports());
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    repondre(['erreur' => 'Méthode non autorisée.'], 405);
}

// --- Écriture : vérification du mot de passe ---
if (!password_verify((string)($_POST['mot_de_passe'] ?? ''), MOT_DE_PASSE_HASH)) {
    sleep(1); // ralentit les essais au hasard
    repondre(['erreur' => 'Code d’accès incorrect.'], 403);
}

// on verrouille le fichier pendant l'écriture (deux personnes qui publient en même temps)
if (!is_dir(dirname(FICHIER))) mkdir(dirname(FICHIER), 0755, true);
$f = fopen(FICHIER, 'c+');
flock($f, LOCK_EX);
$rapports = json_decode(stream_get_contents($f), true);
if (!is_array($rapports)) $rapports = [];

$action = $_POST['action'] ?? '';

if ($action === 'creer') {
    // numéro suivant : RPT-0001, RPT-0002...
    $dernier = 0;
    foreach ($rapports as $r) {
        $dernier = max($dernier, (int)substr($r['reference'] ?? '', 4));
    }

    $nouveau = [
        'reference'      => sprintf('RPT-%04d', $dernier + 1),
        'date'           => date('c'),
        'objet'          => texte('objet', 140, true),
        'categorie'      => choix('categorie', CATEGORIES, 'Communication'),
        'classification' => choix('classification', CLASSIFICATIONS, 'Public'),
        'statut'         => choix('statut', STATUTS, 'En attente'),
        'mission'        => strtoupper(texte('mission', 20)),
        'emetteur'       => texte('emetteur', 80) ?: 'Cellule Les Crackathons',
        'resume'         => texte('resume', 400),
        'contenu'        => texte('contenu', 8000, true),
        'lien'           => lien('lien'),
        'image'          => lien('image'),
    ];
    array_unshift($rapports, $nouveau); // le plus récent en premier
    $reponse = ['ok' => true, 'rapport' => $nouveau];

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
