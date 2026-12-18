<?php

/**
 * Lightweight class loader for the backend layers.
 */
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/../lib/ApiException.php';

spl_autoload_register(function (string $class): void {
    if ($class === 'Database') {
        return;
    }

    $directories = ['lib', 'middleware', 'services', 'controllers', 'models'];
    foreach ($directories as $directory) {
        $file = dirname(__DIR__) . '/' . $directory . '/' . $class . '.php';
        if (is_file($file)) {
            require_once $file;
            return;
        }
    }
});
