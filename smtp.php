<?php
declare(strict_types=1);

// Der öffentliche Git-Stand enthält keine Zugangsdaten. Nur der PHP-Webserver
// liest beim Versand die zwei Zeilen eine Ebene oberhalb des Webordners.
const SMTP_URL = 'smtp://smtp.albguard4mail.de:25';

function smtpSenden(string $postfach, string $ziel, string $betreff, string $inhalt, string $kopf, int $zeitlimit): bool
{
    $zugang = dirname(__DIR__) . '/ahhs-smtp.txt';
    if (($_SERVER['HTTPS'] ?? '') !== 'on'
        || realpath($_SERVER['DOCUMENT_ROOT'] ?? '') !== __DIR__
        || !function_exists('curl_init') || !in_array('smtp', curl_version()['protocols'], true)
        || !is_file($zugang) || is_link($zugang) || !is_readable($zugang)
        || (DIRECTORY_SEPARATOR === '/' && (fileperms($zugang) & 0007) !== 0)) {
        return false;
    }
    $daten = @file_get_contents($zugang, false, null, 0, 4097);
    if ($daten === false || strlen($daten) > 4096) {
        return false;
    }
    $daten = str_replace("\r\n", "\n", $daten);
    $zeilen = explode("\n", rtrim($daten, "\n"));
    if (count($zeilen) !== 2 || preg_match('/[\x00-\x09\x0b-\x1f\x7f]/', $daten)) {
        return false;
    }
    [$benutzer, $passwort] = $zeilen;
    $benutzer = trim(preg_replace('/^\xEF\xBB\xBF/', '', $benutzer));
    if ($benutzer === '' || $passwort === '') {
        return false;
    }

    $id = bin2hex(random_bytes(16)) . '@auktion-hohenstaufen.de';
    $kopf = 'Date: ' . date(DATE_RFC2822) . "\r\nMessage-ID: <$id>\r\n"
        . "To: $ziel\r\nSubject: $betreff\r\n$kopf\r\n\r\n";
    $offset = 0;
    $laenge = strlen($kopf);
    $smtp = curl_init(SMTP_URL);
    // Keine unverschlüsselte Anmeldung, kein Ausweichen auf andere Server
    // oder PHP mail(). Auch bei Fehlern nur eine neutrale Antwort ausgeben.
    if (!$smtp || !curl_setopt_array($smtp, [
        CURLOPT_PROXY => '',
        CURLOPT_USE_SSL => CURLUSESSL_ALL,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_USERNAME => $benutzer,
        CURLOPT_PASSWORD => $passwort,
        CURLOPT_MAIL_FROM => "<$postfach>",
        CURLOPT_MAIL_RCPT => ["<$ziel>"],
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => $zeitlimit,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_UPLOAD => true,
        CURLOPT_INFILESIZE => $laenge + strlen($inhalt),
        CURLOPT_READFUNCTION => static function ($handle, $stream, int $max) use (&$offset, $kopf, $laenge, $inhalt): string {
            $teil = $offset < $laenge ? substr($kopf, $offset, $max) : substr($inhalt, $offset - $laenge, $max);
            $offset += strlen($teil);
            return $teil;
        },
    ])) {
        return false;
    }
    return curl_exec($smtp) !== false && curl_getinfo($smtp, CURLINFO_RESPONSE_CODE) === 250;
}
