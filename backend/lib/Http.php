<?php

final class Http
{
    private static ?array $body = null;

    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    public static function header(string $name): ?string
    {
        $key = strtoupper(str_replace('-', '_', $name));
        foreach (['HTTP_' . $key, $key, 'REDIRECT_HTTP_' . $key] as $candidate) {
            if (isset($_SERVER[$candidate]) && $_SERVER[$candidate] !== '') {
                return (string) $_SERVER[$candidate];
            }
        }
        if ($key === 'AUTHORIZATION' && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            foreach ($headers as $name2 => $value) {
                if (strcasecmp($name2, 'Authorization') === 0) {
                    return (string) $value;
                }
            }
        }
        return null;
    }

    public static function bearerToken(): ?string
    {
        $header = self::header('Authorization');
        if ($header === null) {
            return null;
        }
        if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
            return trim($matches[1]);
        }
        return null;
    }

    public static function query(): array
    {
        return $_GET ?? [];
    }

    /** Normalised route path (no leading slash, no /api prefix, no script dir). */
    public static function path(): string
    {
        $route = trim((string) (self::query()['route'] ?? ''), "/ \t\n\r\0\x0B");
        if ($route !== '') {
            return self::clean($route);
        }

        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        $path = parse_url($uri, PHP_URL_PATH);
        $path = is_string($path) ? rawurldecode($path) : '/';

        $script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
        if ($script !== '') {
            $directory = rtrim(str_replace('\\', '/', dirname($script)), '/');
            if ($directory !== '' && $directory !== '.' && str_starts_with($path, $directory)) {
                $path = substr($path, strlen($directory));
            }
            if (str_ends_with($path, basename($script))) {
                $path = substr($path, 0, -strlen(basename($script)));
            }
        }

        return self::clean($path);
    }

    private static function clean(string $path): string
    {
        $path = str_replace('\\', '/', $path);
        $path = trim($path, '/');
        if ($path === 'index.php') {
            return '';
        }
        if (preg_match('#^api/?#i', $path)) {
            $path = ltrim(substr($path, 3), '/');
        }
        $parts = [];
        foreach (explode('/', $path) as $part) {
            if ($part === '' || $part === '.' || $part === '..') {
                continue;
            }
            $parts[] = $part;
        }
        return implode('/', $parts);
    }

    public static function body(): array
    {
        if (self::$body !== null) {
            return self::$body;
        }
        self::$body = Json::body();
        return self::$body;
    }

    public static function cors(): void
    {
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, X-HTTP-Method-Override');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Max-Age: 86400');
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
    }

    public static function send(int $status, array $payload): void
    {
        http_response_code($status);
        echo Json::encode($payload);
    }
}
