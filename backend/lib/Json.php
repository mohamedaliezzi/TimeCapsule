<?php

final class Json
{
    /** Decode the JSON request body once. */
    public static function body(): array
    {
        static $cached = null;
        if ($cached !== null) {
            return $cached;
        }

        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            $cached = is_array($_POST) ? $_POST : [];
            return $cached;
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            throw new ValidationException('Request body must be a JSON object', ['body' => 'Invalid JSON']);
        }
        $cached = $decoded;
        return $cached;
    }

    public static function ok(mixed $data = null, ?string $message = null): array
    {
        $response = ['success' => true, 'data' => $data];
        if ($message !== null) {
            $response['message'] = $message;
        }
        return $response;
    }

    public static function fail(string $message, ?array $errors = null): array
    {
        $response = ['success' => false, 'message' => $message];
        if ($errors !== null) {
            $response['errors'] = $errors;
        }
        return $response;
    }

    /** Decode a JSON column into an object (so `{}` stays `{}` in JSON output). */
    public static function objectValue(mixed $raw, mixed $default = null): mixed
    {
        if ($raw === null || $raw === '') {
            return $default ?? new stdClass();
        }
        if (is_array($raw) || is_object($raw)) {
            return $raw;
        }
        $decoded = json_decode((string) $raw, true);
        if (!is_array($decoded)) {
            return $default ?? new stdClass();
        }
        return $decoded === [] ? new stdClass() : $decoded;
    }

    public static function encode(mixed $payload): string
    {
        return json_encode(
            $payload,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION
        ) ?: '{"success":false,"message":"JSON encoding failed"}';
    }
}
