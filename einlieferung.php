<?php
declare(strict_types=1);

// Nur auf dem eigenen HTTPS-Webserver mit eingerichtetem PHP-Mailversand.
const FORMULAR_ABSENDER = 'mail@auktion-hohenstaufen.de';
const HAUSPOSTFACH = 'info@auktion-hohenstaufen.de';
const FOTOLIMIT = 15 * 1024 * 1024;
const NICHT_VERFUEGBAR = 'Der Versand ist derzeit nicht möglich. Bitte versuchen Sie es später erneut.';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function antwort(int $status, string $fehler = '', bool $bestaetigung = false): never
{
    http_response_code($status);
    echo json_encode($fehler === '' ? ['ok' => true, 'bestaetigung' => $bestaetigung]
                                   : ['ok' => false, 'fehler' => $fehler]);
    exit;
}

set_exception_handler(static function (Throwable $fehler): never {
    antwort(503, NICHT_VERFUEGBAR);
});

function feld(string $name, int $max, bool $pflicht = false): string
{
    $wert = $_POST[$name] ?? '';
    // Browser senden Zeilenumbrüche im Multipart-Format als CRLF. Beim
    // Zählen der Zeichen gilt wie im Eingabefeld ein Umbruch als ein Zeichen.
    if ($name === 'nachricht' && is_string($wert)) {
        $wert = str_replace(["\r\n", "\r"], "\n", $wert);
    }
    $steuerzeichen = $name === 'nachricht' ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
    if (!is_string($wert) || strlen($wert) > 4 * $max || preg_match($steuerzeichen, $wert)
        || !preg_match('/\A.{0,' . $max . '}\z/us', $wert) || ($pflicht && !preg_match('/\S/u', $wert))) {
        antwort(422, 'Bitte prüfen Sie die Eingaben und die Länge der Textfelder.');
    }
    return trim($wert);
}

// Gemeinsame, gesperrte Zählerdatei außerhalb des Webordners. Pro Zeitfenster
// wird ein neuer Schlüssel erzeugt. Keine Klartextadressen oder Formulardaten.
function versandBegrenzen(string $email): bool
{
    $ordner = sys_get_temp_dir() . '/ahhs-' . hash('sha256', __FILE__);
    if ((!is_dir($ordner) && !@mkdir($ordner, 0700) && !is_dir($ordner)) || is_link($ordner)) {
        antwort(503, NICHT_VERFUEGBAR);
    }
    $pfad = $ordner . '/versand.json';
    $datei = is_link($pfad) ? false : fopen($pfad, 'c+');
    if (!$datei || !flock($datei, LOCK_EX)) {
        antwort(503, NICHT_VERFUEGBAR);
    }
    $jetzt = time();
    $daten = json_decode(stream_get_contents($datei), true);
    if (($daten['bis'] ?? 0) <= $jetzt) {
        $daten = ['bis' => $jetzt + 600, 'schluessel' => bin2hex(random_bytes(32)), 'anzahl' => []];
    }
    $kennung = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $daten['schluessel']);
    $anzahl = $daten['anzahl'][$kennung] ?? 0;
    if ($anzahl >= 5 || array_sum($daten['anzahl']) >= 80) {
        header('Retry-After: ' . ($daten['bis'] - $jetzt));
        antwort(429, 'Zu viele Anfragen. Bitte versuchen Sie es in einigen Minuten erneut.');
    }
    $daten['anzahl'][$kennung] = $anzahl + 1;
    // Auch bei wechselnden IP-Adressen höchstens fünf Bestätigungen je
    // Zieladresse und Zeitfenster. Weitere Anfragen erreichen das Haus dennoch.
    $ziel = hash_hmac('sha256', strtolower($email), $daten['schluessel']);
    $anzahlZiel = ($daten['ziele'][$ziel] ?? 0) + 1;
    $daten['ziele'][$ziel] = $anzahlZiel;
    $json = json_encode($daten, JSON_THROW_ON_ERROR);
    if (!rewind($datei) || !ftruncate($datei, 0) || fwrite($datei, $json) !== strlen($json) || !fflush($datei)) {
        antwort(503, NICHT_VERFUEGBAR);
    }
    fclose($datei);
    return $anzahlZiel <= 5;
}

function versenden(string $absender, string $ziel, string $betreff, string $inhalt, string $kopf, int $zeitlimit): bool
{
    $kopf = "From: Auktionshaus Hohenstaufen <$absender>\r\n" . $kopf;
    require_once __DIR__ . '/smtp.php';
    return smtpSenden($absender, $ziel, $betreff, $inhalt, $kopf, $zeitlimit);
}

function eingangBestaetigen(string $email, bool $englisch): bool
{
    // Keine Formulardaten oder Anhänge an eine vom Besucher angegebene Adresse zurücksenden.
    if ($englisch) {
        $betreff = 'Your consignment enquiry at Auktionshaus Hohenstaufen';
        $text = "Hello,\r\n\r\nThank you for your message. We have received your consignment enquiry.\r\n\r\n"
            . "The Auktionshaus Hohenstaufen team\r\n";
    } else {
        $betreff = 'Ihre Einlieferungsanfrage beim Auktionshaus Hohenstaufen';
        $text = "Guten Tag,\r\n\r\nvielen Dank für Ihre Nachricht. Wir haben Ihre Einlieferungsanfrage erhalten.\r\n\r\n"
            . "Ihr Team vom Auktionshaus Hohenstaufen\r\n";
    }
    $kopf = 'Reply-To: ' . HAUSPOSTFACH . "\r\n"
        . "Auto-Submitted: auto-replied\r\nMIME-Version: 1.0\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64";
    return versenden(HAUSPOSTFACH, $email, $betreff, chunk_split(base64_encode($text)), $kopf, 10);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    antwort(405, 'Bitte verwenden Sie das Einlieferungsformular.');
}
if (($_SERVER['HTTP_X_AHHS_FORMULAR'] ?? '') !== 'Einlieferung'
    || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    antwort(403, 'Bitte öffnen Sie das Formular direkt auf unserer Website.');
}
if (!preg_match('~^multipart/form-data\s*;~i', $_SERVER['CONTENT_TYPE'] ?? '')) {
    antwort(415, 'Bitte verwenden Sie das Einlieferungsformular.');
}
if (!$_POST || (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > FOTOLIMIT + 1024 * 1024) {
    antwort(413, 'Die Anfrage ist zu groß oder unvollständig. Bitte wählen Sie kleinere Fotos.');
}
if (($_POST['datenschutz'] ?? '') !== 'ja' || ($_POST['website'] ?? '') !== '') {
    antwort(422, 'Bitte prüfen Sie Ihre Angaben und bestätigen Sie die Datenschutzerklärung.');
}

$name = feld('vorname', 80, true) . ' ' . feld('nachname', 80, true);
$email = feld('email', 254, true);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\s,;<>]/', $email)) {
    antwort(422, 'Bitte prüfen Sie Ihre E-Mail-Adresse.');
}
$telefon = trim(feld('vorwahl', 10) . ' ' . feld('telefon', 32));
$ort = trim(feld('plz', 12) . ' ' . feld('ort', 100));
$text = "Einlieferungsanfrage\r\n\r\nName: $name\r\nE-Mail: $email\r\nTelefon: $telefon\r\n"
    . 'Straße: ' . feld('strasse', 150) . "\r\nOrt: $ort\r\n\r\n"
    . preg_replace('/\R/u', "\r\n", feld('nachricht', 4000, true));

// Auch durch PHP-Limits still ausgelassene Anhänge erkennen.
$fotos = $_FILES['fotos'] ?? [];
$fehler = $fotos['error'] ?? [];
if ($fehler === [UPLOAD_ERR_NO_FILE]) {
    $fehler = [];
}
if (!is_array($fehler) || !array_is_list($fehler) || count($fehler) > 25
    || ($_POST['fotoanzahl'] ?? '') !== (string)count($fehler) || array_diff_key($_FILES, ['fotos' => true])) {
    antwort(422, 'Die Fotoauswahl ist unvollständig. Bitte wählen Sie höchstens 25 Fotos.');
}

$grenze = 'AHHS-' . bin2hex(random_bytes(20));
$inhalt = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
    . chunk_split(base64_encode($text));
$gesamt = 0;
foreach ($fehler as $index => $code) {
    $pfad = $fotos['tmp_name'][$index] ?? '';
    if ($code !== UPLOAD_ERR_OK || !is_uploaded_file($pfad)) {
        antwort(422, 'Ein Foto konnte nicht vollständig hochgeladen werden.');
    }
    $groesse = filesize($pfad);
    $gesamt += $groesse;
    if ($gesamt > FOTOLIMIT) {
        antwort(413, 'Alle Fotos zusammen dürfen höchstens 15 MB groß sein.');
    }
    // Niemals Dateinamen oder Typangaben aus dem Browser in Mail-Header übernehmen.
    $bild = @getimagesize($pfad);
    $bytes = file_get_contents($pfad);
    $typ = match ($bild[2] ?? null) {
        IMAGETYPE_JPEG => str_ends_with($bytes, "\xFF\xD9") ? 'jpeg' : null,
        IMAGETYPE_PNG => str_ends_with($bytes, "IEND\xAE\x42\x60\x82") ? 'png' : null,
        IMAGETYPE_WEBP => substr($bytes, 4, 4) === pack('V', $groesse - 8) ? 'webp' : null,
        default => null,
    };
    if (!$typ || !$bild[0] || !$bild[1] || strlen($bytes) !== $groesse) {
        antwort(422, 'Bitte wählen Sie gültige Fotos im Format JPEG, PNG oder WebP.');
    }
    $datei = 'Foto-' . ($index + 1) . '.' . $typ;
    $inhalt .= "--$grenze\r\nContent-Type: image/$typ\r\nContent-Transfer-Encoding: base64\r\n"
        . "Content-Disposition: attachment; filename=\"$datei\"\r\n\r\n" . chunk_split(base64_encode($bytes));
    unset($bytes);
}
$inhalt .= "--$grenze--\r\n";
$kopf = "Reply-To: $email\r\n"
    . "MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$grenze\"";
$bestaetigungErlaubt = versandBegrenzen($email);
if (!versenden(FORMULAR_ABSENDER, HAUSPOSTFACH, 'Einlieferungsanfrage', $inhalt, $kopf, 45)) {
    antwort(503, NICHT_VERFUEGBAR);
}
// Das Haus hat die Anfrage bereits angenommen. Auch wenn die zweite E-Mail
// scheitert, darf das Formular keinen erneuten Versand der Anfrage anbieten.
try {
    $bestaetigt = $bestaetigungErlaubt && eingangBestaetigen($email, ($_POST['sprache'] ?? '') === 'en');
} catch (Throwable) {
    $bestaetigt = false;
}
antwort(200, '', $bestaetigt);
