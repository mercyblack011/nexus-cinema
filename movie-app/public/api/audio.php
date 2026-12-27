<?php
// Audio tracks for one title from Streaming Availability, so its key stays on the server.
//   GET api/audio.php?type=movie&id=12345
// Answers are cached (7 days when found, 3 days when not listed), and new lookups stop at
// MOTN_MONTHLY_LIMIT per month because the key's 1000-call quota is shared with the GitHub build.

declare(strict_types=1);
require __DIR__ . '/_lib.php';

$type = (string) ($_GET['type'] ?? '');
$id = (string) ($_GET['id'] ?? '');
if (!in_array($type, ['movie', 'tv'], true) || !preg_match('/^\d{1,9}$/', $id)) api_json(400, ['error' => 'Bad type or id']);

$file = api_cache_dir('audio') . "/$type-$id.json";
$entry = api_cache_get($file, 7 * 86400);
if ($entry && (int) $entry['status'] === 404 && time() - (int) $entry['at'] > 3 * 86400) $entry = null;
if ($entry) api_json((int) $entry['status'], $entry['body'], 3600);

$cfg = api_config();
$key = (string) ($cfg['MOTN_KEY'] ?? '');
if ($key === '') api_json(503, ['error' => 'MOTN_KEY missing in api/config.php']);

// Monthly budget for new lookups
$limit = (int) ($cfg['MOTN_MONTHLY_LIMIT'] ?? 150);
$usageFile = api_cache_dir() . '/motn-usage.json';
$month = gmdate('Y-m');
$usage = json_decode((string) @file_get_contents($usageFile), true);
if (!is_array($usage) || ($usage['month'] ?? '') !== $month) $usage = ['month' => $month, 'calls' => 0];
if ($usage['calls'] >= $limit) api_json(429, ['error' => 'Monthly audio lookup limit reached']);
$usage['calls']++;
@file_put_contents($usageFile, json_encode($usage), LOCK_EX);

[$status, $body] = api_get("https://api.movieofthenight.com/v4/shows/$type/$id", ["X-API-Key: $key", 'Accept: application/json']);
if ($status === 0) api_json(502, ['error' => 'Audio service not reachable']);
if ($status === 200 || $status === 404) api_cache_put($file, $status, $body);
api_json($status, $body, $status === 200 ? 3600 : 0);
