<?php
// Copy this file to config.php (same folder) on the hosting and fill in the keys.
// config.php is blocked from the web by api/.htaccess. Never put real keys in config.sample.php.
return [
    // TMDB "API Read Access Token" (themoviedb.org > Settings > API)
    'TMDB_TOKEN' => '',
    // Streaming Availability key (movieofthenight.com). Shared with the GitHub build: 1000 calls a month in total.
    'MOTN_KEY' => '',
    // Most Audio check lookups this site may spend per month (the GitHub build leaves 150 free)
    'MOTN_MONTHLY_LIMIT' => 150,
];
