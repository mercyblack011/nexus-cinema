<?php
// Shared helpers for tmdb.php and audio.php. Not reachable from the web (see .htaccess).

declare(strict_types=1);

function api_config(): array {
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        if (!is_file($file)) api_json(500, ['error' => 'Server not set up: copy api/config.sample.php to api/config.php and add the keys.']);
        $cfg = require $file;
    }
    return $cfg;
}

function api_json(int $status, $body, int $maxAge = 0): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: ' . ($maxAge > 0 ? "public, max-age=$maxAge" : 'no-store'));
    header('X-Content-Type-Options: nosniff');
    echo is_string($body) ? $body : json_encode($body);
    exit;
}

/** Folder for cached answers, created on first use and closed to the web. */
function api_cache_dir(string $sub = ''): string {
    $dir = __DIR__ . '/cache' . ($sub !== '' ? "/$sub" : '');
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $deny = __DIR__ . '/cache/.htaccess';
    if (!is_file($deny)) @file_put_contents($deny, "Require all denied\nDeny from all\n");
    return $dir;
}

/** Reads a cached entry ['status', 'body', 'at'] if younger than $ttl seconds. */
function api_cache_get(string $file, int $ttl): ?array {
    if (!is_file($file)) return null;
    $entry = json_decode((string) @file_get_contents($file), true);
    if (!is_array($entry) || !isset($entry['at']) || time() - (int) $entry['at'] > $ttl) return null;
    return $entry;
}

function api_cache_put(string $file, int $status, string $body): void {
    @file_put_contents($file, json_encode(['status' => $status, 'body' => $body, 'at' => time()]), LOCK_EX);
}

/** GET with headers; returns [status, body]. Status 0 means the request itself failed. */
function api_get(string $url, array $headers): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_FOLLOWLOCATION => false,
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return [$body === false ? 0 : $status, $body === false ? '' : (string) $body];
}
