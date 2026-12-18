<?php

abstract class BaseController
{
    protected function userId(array &$context): int
    {
        AuthMiddleware::requireUser($context);
        return AuthMiddleware::currentUserId($context);
    }

    protected function id(array $context, string $key = 'id'): int
    {
        $value = $context['params'][$key] ?? null;
        if ($value === null || !ctype_digit((string) $value) || (int) $value <= 0) {
            throw new ValidationException('Validation failed', [$key => 'Invalid identifier']);
        }
        return (int) $value;
    }

    protected function body(): array
    {
        return Http::body();
    }

    protected function limit(array $context, string $key = 'limit', int $default = 100): int
    {
        $value = Http::query()[$key] ?? $default;
        if (!is_numeric($value)) {
            return $default;
        }
        return max(1, min(500, (int) $value));
    }

    protected function ok(mixed $data, ?string $message = null): array
    {
        return Json::ok($data, $message);
    }
}
