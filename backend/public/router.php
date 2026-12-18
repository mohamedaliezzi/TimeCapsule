<?php

/**
 * PHP built-in server front controller:
 *   php -S 127.0.0.1:8100 -t backend/public backend/public/router.php
 */
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$uriPath = is_string($uriPath) ? $uriPath : '/';
$file = __DIR__ . $uriPath;

// Let the dev server serve real files (test-db.php, assets, ...) directly.
if ($uriPath !== '/' && $uriPath !== '/index.php' && is_file($file)) {
    return false;
}

require __DIR__ . '/index.php';
