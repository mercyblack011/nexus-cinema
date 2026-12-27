<?php
// TMDB pass-through for Audio check and Watch, so the TMDB token stays on the server.
//   GET api/tmdb.php?path=search/multi&query=leo&page=1
//   GET api/tmdb.php?path=tv/1399/season/8/episode/1/videos&include_video_language=ta,en
// Only the paths and parameters the site uses are allowed. Answers are cached on disk.

declare(strict_types=1);
require __DIR__ . '/_lib.php';

$path = trim((string) ($_GET['path'] ?? ''), '/');
$allowed = '#^(search/multi|(movie|tv)/\d{1,9}(/videos)?|tv/\d{1,9}/season/\d{1,3}(/episode/\d{1,4})?(/videos)?)$#';
if (!preg_match($allowed, $path)) api_json(400, ['error' => 'Path not allowed']);

$params = [];
foreach (['query', 'page', 'language', 'include_adult', 'append_to_response', 'include_video_language'] as $k) {
    if (isset($_GET[$k]) && is_string($_GET[$k]) && strlen($_GET[$k]) <= 200) $params[$k] = $_GET[$k];
}
if (isset($params['page']) && !ctype_digit($params['page'])) api_json(400, ['error' => 'Bad page']);
if (isset($params['append_to_response']) && !preg_match('#^[a-z_/,]+$#', $params['append_to_response'])) api_json(400, ['error' => 'Bad append_to_response']);
ksort($params);

$url = 'https://api.themoviedb.org/3/' . $path . ($params ? '?' . http_build_query($params) : '');
$ttl = str_starts_with($path, 'search/') ? 3600 : 6 * 3600; // searches 1 hour, title data 6 hours
$file = api_cache_dir('tmdb') . '/' . md5($url) . '.json';

if ($hit = api_cache_get($file, $ttl)) api_json((int) $hit['status'], $hit['body'], 600);

$token = (string) (api_config()['TMDB_TOKEN'] ?? '');
if ($token === '') api_json(500, ['error' => 'TMDB_TOKEN missing in api/config.php']);

[$status, $body] = api_get($url, ["Authorization: Bearer $token", 'Accept: application/json']);
if ($status === 0) api_json(502, ['error' => 'TMDB not reachable']);
if ($status === 200 || $status === 404) api_cache_put($file, $status, $body);
api_json($status, $body, $status === 200 ? 600 : 0);
