<?php
/**
 * Deamlow Sites · receptor del formulario de contacto (misma fórmula que Deamlow Security).
 * - Solo acepta POST desde sites.deamlow.com.
 * - Valida y limpia todos los campos; evita la inyección de cabeceras de correo.
 * - Campo trampa (honeypot) y límite de envíos por IP contra spam.
 * - No guarda los mensajes: solo los envía por correo a CONTACT_TO.
 * - Envío por SMTP autenticado (ver send_contact_mail) para que no llegue a spam.
 */

declare(strict_types=1);

const CONTACT_TO   = 'info@deamlow.com';
const CONTACT_FROM = 'no-reply@deamlow.com';
const ALLOWED_HOST = 'sites.deamlow.com';
const MAX_PER_HOUR = 5;
const TOPICS = [
    'landing'     => 'Landing de captación',
    'corporativo' => 'Sitio corporativo',
    'medida'      => 'Proyecto a medida',
    'otro'        => 'Otro',
];

function go(string $path): never {
    header('Location: https://' . ALLOWED_HOST . $path, true, 303);
    exit;
}

function field(string $name, int $max): string {
    $value = isset($_POST[$name]) && is_string($_POST[$name]) ? trim($_POST[$name]) : '';
    $value = str_replace("\0", '', $value);
    return mb_substr($value, 0, $max);
}

function one_line(string $value): string {
    // Quita saltos de línea y caracteres de control: imposible inyectar cabeceras.
    return trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value));
}

// 1. Solo POST.
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST', true, 405);
    exit('Method not allowed');
}

// 2. Solo desde nuestro propio sitio.
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
$source  = $origin !== '' ? $origin : $referer;
if (parse_url($source, PHP_URL_HOST) !== ALLOWED_HOST) {
    go('/error-contacto/');
}

// 3. Honeypot: si un bot rellena el campo oculto, fingimos éxito y no enviamos nada.
if (field('website', 200) !== '') {
    go('/gracias/');
}

// 4. Límite de envíos por IP (solo se guarda un contador, no la IP en claro).
$ip   = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$file = sys_get_temp_dir() . '/dl-sites-' . hash('sha256', $ip . '|deamlow-sites') . '.json';
$now  = time();
$hits = [];
if (is_file($file)) {
    $hits = json_decode((string) file_get_contents($file), true) ?: [];
    $hits = array_values(array_filter($hits, static fn($t) => is_int($t) && $t > $now - 3600));
}
if (count($hits) >= MAX_PER_HOUR) {
    go('/error-contacto/');
}

// 5. Validación.
$name    = one_line(field('name', 100));
$email   = one_line(field('email', 160));
$topic   = field('topic', 20);
$message = field('message', 4000);
$consent = field('consent', 10);

if ($name === '' || $message === '' || $consent !== 'yes'
    || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || !array_key_exists($topic, TOPICS)) {
    go('/error-contacto/');
}

// 6. Envío.
$subject = 'Deamlow Sites · ' . TOPICS[$topic] . ' · ' . $name;
$body = "Nuevo mensaje desde sites.deamlow.com\n\n"
      . "Nombre:  {$name}\n"
      . "Correo:  {$email}\n"
      . "Tipo:    " . TOPICS[$topic] . "\n"
      . "Fecha:   " . gmdate('Y-m-d H:i') . " UTC\n\n"
      . "Mensaje:\n{$message}\n";
$sent = send_contact_mail(CONTACT_TO, $subject, $body, $email);

if ($sent) {
    $hits[] = $now;
    @file_put_contents($file, json_encode($hits), LOCK_EX);
    go('/gracias/');
}
go('/error-contacto/');

/**
 * Envía por el SMTP autenticado de Hostinger (firma DKIM + SPF alineados: no cae en spam).
 * La cuenta se lee de _privado/smtp.php (fuera de este archivo y bloqueado por .htaccess).
 * Si la configuración falta o el SMTP falla, usa mail() como antes para no perder consultas.
 */
function send_contact_mail(string $to, string $subject, string $body, string $replyTo): bool {
    $cfgFile = __DIR__ . '/_privado/smtp.php';
    $cfg = is_file($cfgFile) ? include $cfgFile : null;
    if (is_array($cfg) && ($cfg['user'] ?? '') !== '' && ($cfg['pass'] ?? '') !== '') {
        if (smtp_send($cfg, $to, $subject, $body, $replyTo)) {
            return true;
        }
        error_log('deamlow-sites-contact: SMTP falló, se usa mail()');
    }
    $headers = [
        'From: Deamlow Sites <' . CONTACT_FROM . '>',
        'Reply-To: ' . $replyTo,
        'Content-Type: text/plain; charset=UTF-8',
        'X-Mailer: deamlow-sites-contact',
    ];
    return mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\r\n", $headers), '-f' . CONTACT_FROM);
}

function smtp_send(array $c, string $to, string $subject, string $body, string $replyTo): bool {
    $host = (string) ($c['host'] ?? 'smtp.hostinger.com');
    $port = (int) ($c['port'] ?? 465);
    $user = (string) $c['user'];
    $ctx  = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
    $fp   = @stream_socket_client('ssl://' . $host . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) {
        error_log("deamlow-sites-contact: conexión SMTP fallida ($errno)");
        return false;
    }
    stream_set_timeout($fp, 20);
    $read = static function () use ($fp): string {
        $data = '';
        while (($line = fgets($fp, 1024)) !== false) {
            $data .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }
        return $data;
    };
    $cmd = static function (string $line, array $ok) use ($fp, $read): bool {
        if ($line !== '') {
            fwrite($fp, $line . "\r\n");
        }
        return in_array((int) substr($read(), 0, 3), $ok, true);
    };

    $ok = $cmd('', [220])
        && $cmd('EHLO ' . ALLOWED_HOST, [250])
        && $cmd('AUTH LOGIN', [334])
        && $cmd(base64_encode($user), [334])
        && $cmd(base64_encode((string) $c['pass']), [235])
        && $cmd('MAIL FROM:<' . $user . '>', [250])
        && $cmd('RCPT TO:<' . $to . '>', [250, 251])
        && $cmd('DATA', [354]);

    if ($ok) {
        $headers = 'Date: ' . date('r') . "\r\n"
            . 'From: Deamlow Sites <' . $user . ">\r\n"
            . 'To: <' . $to . ">\r\n"
            . 'Reply-To: ' . $replyTo . "\r\n"
            . 'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n"
            . 'Message-ID: <' . bin2hex(random_bytes(12)) . '@deamlow.com>' . "\r\n"
            . "MIME-Version: 1.0\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n"
            . "X-Mailer: deamlow-sites-contact\r\n";
        // Cuerpo en base64: ninguna línea empieza con "." y no hay que escapar nada.
        $ok = $cmd($headers . "\r\n" . chunk_split(base64_encode($body)) . '.', [250]);
    }
    @fwrite($fp, "QUIT\r\n");
    fclose($fp);
    return $ok;
}
