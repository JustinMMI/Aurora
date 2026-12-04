<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
function json_out(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function is_local_request(): bool {
    $host=parse_url('http://'.(string)($_SERVER['HTTP_HOST']??''),PHP_URL_HOST);
    $host=strtolower(trim((string)$host,'[]'));
    $remote=trim((string)($_SERVER['REMOTE_ADDR']??''),'[]');
    return in_array($host,['localhost','127.0.0.1','::1'],true)
        && in_array($remote,['127.0.0.1','::1'],true);
}
function is_local_code(string $code): bool {
    return is_local_request()&&hash_equals('local',trim($code));
}
$action=(string)($_POST['action']??'');
$submittedCode=trim((string)($_POST['code']??''));
if ($_SERVER['REQUEST_METHOD']==='POST'&&$action==='verifier'&&is_local_code($submittedCode)) json_out(['ok'=>true]);
try {
    $cfg=require dirname(__DIR__).'/config.php';
    $db=new PDO($cfg['dsn'],$cfg['username'],$cfg['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
} catch(Throwable $e) { error_log('EVA database connection failed: '.$e->getMessage()); json_out(['erreur'=>'Base de données indisponible. Vérifiez que la migration EVA a été importée.'],503); }
if ($_SERVER['REQUEST_METHOD']==='GET') {
    try {
        $state=$db->query('SELECT status, started_at, finished_at, position_q, position_r FROM eva_state WHERE id=1')->fetch();
        if (!$state) json_out(['erreur'=>'Initialisez les tables EVA avec migration.sql.'],503);
        $route=$db->query('SELECT q,r FROM eva_route ORDER BY step_order')->fetchAll();
        $events=$db->query('SELECT q,r,title,issuer,message,created_at FROM eva_events ORDER BY id DESC LIMIT 100')->fetchAll();
        json_out(['status'=>$state['status'],'started_at'=>$state['started_at'],'finished_at'=>$state['finished_at'],'position'=>$state['position_q']===null?null:['q'=>(int)$state['position_q'],'r'=>(int)$state['position_r']],'route'=>array_map(static fn($x)=>['q'=>(int)$x['q'],'r'=>(int)$x['r']],$route),'events'=>array_map(static fn($x)=>['q'=>(int)$x['q'],'r'=>(int)$x['r'],'title'=>$x['title'],'issuer'=>$x['issuer'],'message'=>$x['message'],'created_at'=>gmdate('c',strtotime($x['created_at'].' UTC'))],$events)]);
    } catch(Throwable $e) { error_log('EVA read failed: '.$e->getMessage()); json_out(['erreur'=>'Impossible de lire la mission EVA.'],500); }
}
if ($_SERVER['REQUEST_METHOD']!=='POST') json_out(['erreur'=>'Méthode non autorisée.'],405);
try { $hash=$db->query("SELECT setting_value FROM app_settings WHERE setting_key='access_code_hash'")->fetchColumn(); }
catch(Throwable $e) { json_out(['erreur'=>'Code d’accès indisponible.'],503); }
if (!is_local_code($submittedCode)&&(!is_string($hash)||!password_verify($submittedCode,$hash))) { usleep(700000); json_out(['erreur'=>'Code d’accès incorrect.'],403); }
if ($action==='verifier') json_out(['ok'=>true]);
function coord(string $name): int { $v=filter_var($_POST[$name]??null,FILTER_VALIDATE_INT); if ($v===false||$v < -100||$v>100) json_out(['erreur'=>'Coordonnées X/Y invalides.'],400); return $v; }
try {
    if ($action==='reset') {
        $db->beginTransaction();
        $db->exec('DELETE FROM eva_events');
        $db->exec('DELETE FROM eva_route');
        $db->exec("UPDATE eva_state SET status='preparation', started_at=NULL, finished_at=NULL, position_q=NULL, position_r=NULL WHERE id=1");
        $db->commit();
        json_out(['ok'=>true]);
    }
    if ($action==='route') {
        $route=json_decode((string)($_POST['route']??''),true);
        if (!is_array($route)||count($route)===0||count($route)>144) json_out(['erreur'=>'Tracé invalide (1 à 144 tuiles).'],400);
        $normalized=[];
        foreach($route as $i=>$t){ if(!is_array($t)||!isset($t['q'],$t['r'])||!is_numeric($t['q'])||!is_numeric($t['r'])) json_out(['erreur'=>'Coordonnée X/Y invalide.'],400); $q=(int)$t['q'];$r=(int)$t['r']; if(abs($q)>100||abs($r)>100) json_out(['erreur'=>'Coordonnée X/Y hors secteur.'],400); if($i>0){$p=$normalized[$i-1];if(max(abs($q-$p['q']),abs($r-$p['r']),abs(($q+$r)-($p['q']+$p['r'])))!==1)json_out(['erreur'=>'Deux étapes du tracé ne sont pas voisines.'],400);} $normalized[]=['q'=>$q,'r'=>$r]; }
        $db->beginTransaction();
        $status=$db->query('SELECT status FROM eva_state WHERE id=1 FOR UPDATE')->fetchColumn();
        $routeExists=(int)$db->query('SELECT COUNT(*) FROM eva_route')->fetchColumn()>0;
        if($status!=='preparation'||$routeExists){$db->rollBack();json_out(['erreur'=>'Le parcours a déjà été validé et ne peut plus être modifié.'],409);}
        $ins=$db->prepare('INSERT INTO eva_route(step_order,q,r) VALUES(?,?,?)');
        foreach($normalized as $i=>$t)$ins->execute([$i+1,$t['q'],$t['r']]);
        $first=$normalized[0];
        $state=$db->prepare("UPDATE eva_state SET status='en_cours',started_at=UTC_TIMESTAMP(),finished_at=NULL,position_q=?,position_r=? WHERE id=1");
        $state->execute([$first['q'],$first['r']]);
        $db->commit();json_out(['ok'=>true]);
    }
    if($action==='launch'){ $n=$db->exec("UPDATE eva_state SET status='en_cours',started_at=UTC_TIMESTAMP(),finished_at=NULL WHERE id=1 AND status='preparation'");if(!$n)json_out(['erreur'=>'La mission est déjà lancée ou terminée.'],409);json_out(['ok'=>true]); }
    if($action==='finish'){ $n=$db->exec("UPDATE eva_state SET status='terminee',finished_at=UTC_TIMESTAMP() WHERE id=1 AND status='en_cours'");if(!$n)json_out(['erreur'=>'Aucune EVA en cours.'],409);json_out(['ok'=>true]); }
    if($action==='position'){
        $q=coord('q');$r=coord('r');
        $title=trim((string)($_POST['title']??''));
        $issuer=trim((string)($_POST['issuer']??''));
        $message=trim((string)($_POST['message']??''));
        $createdAtInput=trim((string)($_POST['created_at']??''));
        $hasUpdate=$title!==''||$issuer!==''||$message!==''||$createdAtInput!=='';
        $createdAt=null;
        if($hasUpdate){
            if($title===''||$issuer===''||$message==='')json_out(['erreur'=>'Renseignez le rapport complet ou validez sans rapport.'],400);
            if(mb_strlen($title)>140||mb_strlen($issuer)>80||mb_strlen($message)>500)json_out(['erreur'=>'Un des champs dépasse la longueur autorisée.'],400);
            if(!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/D',$createdAtInput))json_out(['erreur'=>'La date ou l’heure est invalide.'],400);
            try{$createdAt=(new DateTimeImmutable($createdAtInput))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');}
            catch(Throwable $e){json_out(['erreur'=>'La date ou l’heure est invalide.'],400);}
        }
        $db->beginTransaction();
        $state=$db->query('SELECT status FROM eva_state WHERE id=1 FOR UPDATE')->fetchColumn();
        $routeExists=(int)$db->query('SELECT COUNT(*) FROM eva_route')->fetchColumn()>0;
        if(!$routeExists||$state==='terminee'){$db->rollBack();json_out(['erreur'=>'Aucun parcours actif ne permet de modifier la position.'],409);}
        if($state==='preparation')$db->exec("UPDATE eva_state SET status='en_cours',started_at=COALESCE(started_at,UTC_TIMESTAMP()) WHERE id=1");
        $update=$db->prepare('UPDATE eva_state SET position_q=?,position_r=? WHERE id=1');
        $update->execute([$q,$r]);
        if($hasUpdate){
            $insert=$db->prepare('INSERT INTO eva_events(q,r,title,issuer,message,created_at) VALUES(?,?,?,?,?,?)');
            $insert->execute([$q,$r,$title,$issuer,$message,$createdAt]);
        }
        $db->commit();json_out(['ok'=>true]);
    }
    json_out(['erreur'=>'Action inconnue.'],400);
} catch(Throwable $e) { if($db->inTransaction())$db->rollBack();error_log('EVA write failed: '.$e->getMessage());json_out(['erreur'=>'Impossible d’enregistrer la modification.'],500); }
