<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
function auth_reply(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') auth_reply(['error'=>'Méthode non autorisée.'],405);
$code=trim((string)($_POST['code']??''));
$host=strtolower((string)parse_url('http://'.($_SERVER['HTTP_HOST']??''),PHP_URL_HOST));
$remote=trim((string)($_SERVER['REMOTE_ADDR']??''),'[]');
if (in_array($host,['localhost','127.0.0.1','::1'],true) && in_array($remote,['127.0.0.1','::1'],true)) {
    if (hash_equals('local',$code)) auth_reply(['ok'=>true]);
    auth_reply(['error'=>'Code local incorrect.'],403);
}
try {
    $config=require __DIR__.'/config.php';
    $db=new PDO($config['dsn'],$config['username'],$config['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $hash=$db->query("SELECT setting_value FROM app_settings WHERE setting_key='access_code_hash'")->fetchColumn();
    if (is_string($hash) && password_verify($code,$hash)) auth_reply(['ok'=>true]);
} catch(Throwable $e) { error_log('Aurora admin authentication failed: '.$e->getMessage()); auth_reply(['error'=>'Vérification indisponible. Réessayez plus tard.'],503); }
usleep(700000);
auth_reply(['error'=>'Code d’accès incorrect.'],403);
