<?php

/**
 * TimeCapsule front controller.
 *
 * Accepts clean paths (/homes/1/rooms, /api/homes with a stripping proxy)
 * and the legacy ?route=homes/1/rooms query form.
 */
require_once __DIR__ . '/../config/bootstrap.php';

register_shutdown_function(static function (): void {
    $error = error_get_last();
    if ($error && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        error_log('[TimeCapsule] Fatal error: ' . $error['message']);
        if (!headers_sent()) {
            Http::cors();
            Http::send(500, Json::fail('Internal server error'));
        }
    }
});

Http::cors();

if (Http::method() === 'OPTIONS') {
    http_response_code(204);
    exit;
}

/** Compile "homes/{homeId}/rooms" into an anchored regex with named captures. */
function tc_compile_pattern(string $pattern): string
{
    $parts = preg_split('/(\{[A-Za-z_][A-Za-z0-9_]*\})/', $pattern, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [];
    $regex = '';
    foreach ($parts as $part) {
        if (preg_match('/^\{([A-Za-z_][A-Za-z0-9_]*)\}$/', $part, $matches)) {
            $name = $matches[1];
            $numeric = $name === 'id' || str_ends_with($name, 'Id') || str_ends_with($name, '_id');
            $regex .= '(?P<' . $name . '>' . ($numeric ? '[0-9]+' : '[^/]+') . ')';
        } else {
            $regex .= preg_quote($part, '#');
        }
    }
    return '#^/' . $regex . '/?$#';
}

$path = Http::path();
$method = Http::method();
$routes = require __DIR__ . '/../routes/api.php';
$legacy = isset($_GET['route']) && trim((string) $_GET['route']) !== '';

$context = [
    'params' => [],
    'path' => $path,
    'method' => $method,
    'legacy' => $legacy,
];

try {
    // Legacy ?route=... URLs are still supported, but they require the same
    // bearer token as clean paths. The old user_id fallback is an opt-in dev
    // compatibility shim and is DISABLED by default for security.
    if ($legacy && Http::bearerToken() === null && empty($_GET['token']) && Database::env('TC_LEGACY_AUTH', '0') === '1') {
        $candidate = $_GET['user_id'] ?? 1;
        $legacyUserId = ctype_digit((string) $candidate) && (int) $candidate > 0 ? (int) $candidate : 1;
        $stmt = Database::connect()->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$legacyUserId]);
        $legacyUser = $stmt->fetch();
        if ($legacyUser) {
            $context['user'] = $legacyUser;
            $context['legacyAuth'] = true;
        }
    }

    $matchedHandler = null;
    $matchedParams = [];
    foreach ($routes as $key => $handler) {
        $parts = explode(' ', $key, 2);
        if (count($parts) !== 2 || $parts[0] !== $method) {
            continue;
        }
        if (preg_match(tc_compile_pattern($parts[1]), '/' . $path, $matches)) {
            $matchedHandler = $handler;
            foreach ($matches as $name => $value) {
                if (is_string($name)) {
                    $matchedParams[$name] = $value;
                }
            }
            break;
        }
    }

    if ($matchedHandler === null) {
        throw new NotFoundException('Route not found');
    }

    $context['params'] = $matchedParams;
    if (is_array($matchedHandler) && count($matchedHandler) === 2) {
        [$controllerClass, $action] = $matchedHandler;
        if (!class_exists($controllerClass) || !method_exists($controllerClass, $action)) {
            throw new RuntimeException('Controller action missing: ' . $controllerClass . '::' . $action);
        }
        $controller = new $controllerClass();
        $response = $controller->{$action}($context);
    } elseif (is_callable($matchedHandler)) {
        $response = $matchedHandler($context);
    } else {
        throw new RuntimeException('Invalid route handler');
    }

    if (!is_array($response)) {
        $response = Json::ok($response);
    }
    if (!array_key_exists('success', $response)) {
        $response = Json::ok($response);
    }
    Http::send(200, $response);
} catch (ApiException $exception) {
    $payload = Json::fail($exception->getMessage(), $exception->errors());
    Http::send($exception->statusCode(), $payload);
} catch (Throwable $exception) {
    error_log('[TimeCapsule] ' . $exception->getMessage());
    Http::send(500, Json::fail('Internal server error'));
}
