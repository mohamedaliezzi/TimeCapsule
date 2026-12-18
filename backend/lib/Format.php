<?php

final class Format
{
    public static function user(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'fullName' => (string) $row['full_name'],
            'email' => (string) $row['email'],
            'createdAt' => self::date($row['created_at'] ?? null),
        ];
    }

    public static function bool(mixed $value): bool
    {
        return filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }

    public static function int(mixed $value, int $default = 0): int
    {
        return $value === null ? $default : (int) $value;
    }

    public static function float(mixed $value, float $default = 0.0): float
    {
        return $value === null ? $default : round((float) $value, 6);
    }

    public static function date(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if ($value instanceof DateTimeInterface) {
            return $value->format('Y-m-d H:i:s');
        }
        return (string) $value;
    }

    public static function json(mixed $raw): mixed
    {
        return Json::objectValue($raw);
    }
}
