<?php

final class Validator
{
    public static function string(array $data, string $key, bool $required = true, int $max = 255): ?string
    {
        if (!array_key_exists($key, $data) || $data[$key] === null || $data[$key] === '') {
            if ($required) {
                throw new ValidationException('Validation failed', [$key => 'This field is required']);
            }
            return null;
        }
        if (!is_scalar($data[$key])) {
            throw new ValidationException('Validation failed', [$key => 'Must be a string']);
        }
        $value = trim((string) $data[$key]);
        if ($value === '' && $required) {
            throw new ValidationException('Validation failed', [$key => 'This field is required']);
        }
        if (strlen($value) > $max) {
            throw new ValidationException('Validation failed', [$key => 'Must be at most ' . $max . ' characters']);
        }
        return $value;
    }

    public static function email(array $data, string $key = 'email', bool $required = true): ?string
    {
        $value = self::string($data, $key, $required, 150);
        if ($value === null) {
            return null;
        }
        if (!filter_var($value, FILTER_VALIDATE_EMAIL)) {
            throw new ValidationException('Validation failed', [$key => 'Must be a valid email address']);
        }
        return strtolower($value);
    }

    public static function password(array $data, string $key = 'password', int $min = 8, bool $required = true): ?string
    {
        if (!array_key_exists($key, $data) || !is_string($data[$key])) {
            if ($required) {
                throw new ValidationException('Validation failed', [$key => 'Password is required']);
            }
            return null;
        }
        $value = $data[$key];
        if (strlen($value) < $min) {
            throw new ValidationException('Validation failed', [$key => 'Must be at least ' . $min . ' characters']);
        }
        if (strlen($value) > 255) {
            throw new ValidationException('Validation failed', [$key => 'Must be at most 255 characters']);
        }
        return $value;
    }

    public static function int(mixed $value, string $field, bool $required = true): ?int
    {
        if ($value === null || $value === '') {
            if ($required) {
                throw new ValidationException('Validation failed', [$field => 'Must be an integer']);
            }
            return null;
        }
        if (!is_numeric($value) || (float) $value != (int) $value) {
            throw new ValidationException('Validation failed', [$field => 'Must be an integer']);
        }
        return (int) $value;
    }

    public static function float(mixed $value, string $field, ?float $min = null, bool $required = true): ?float
    {
        if ($value === null || $value === '') {
            if ($required) {
                throw new ValidationException('Validation failed', [$field => 'Must be a number']);
            }
            return null;
        }
        if (!is_numeric($value)) {
            throw new ValidationException('Validation failed', [$field => 'Must be a number']);
        }
        $number = (float) $value;
        if ($min !== null && $number < $min) {
            throw new ValidationException('Validation failed', [$field => 'Must be at least ' . $min]);
        }
        return $number;
    }

    public static function bool(mixed $value, string $field, bool $required = true): ?bool
    {
        if ($value === null) {
            if ($required) {
                throw new ValidationException('Validation failed', [$field => 'Must be a boolean']);
            }
            return null;
        }
        if (is_bool($value)) {
            return $value;
        }
        if (in_array($value, [1, '1', 'true', 'TRUE', 'on'], true)) {
            return true;
        }
        if (in_array($value, [0, '0', 'false', 'FALSE', 'off'], true)) {
            return false;
        }
        throw new ValidationException('Validation failed', [$field => 'Must be a boolean']);
    }

    public static function oneOf(mixed $value, array $allowed, string $field, bool $required = true): ?string
    {
        if ($value === null || $value === '') {
            if ($required) {
                throw new ValidationException('Validation failed', [$field => 'Invalid value']);
            }
            return null;
        }
        $string = (string) $value;
        if (!in_array($string, $allowed, true)) {
            throw new ValidationException('Validation failed', [$field => 'Must be one of: ' . implode(', ', $allowed)]);
        }
        return $string;
    }

    public static function objectArray(mixed $value, string $field): array
    {
        if (!is_array($value) || (!array_is_list($value) && $value === [])) {
            if ($value === []) {
                return [];
            }
            throw new ValidationException('Validation failed', [$field => 'Must be an array of objects']);
        }
        foreach ($value as $item) {
            if (!is_array($item)) {
                throw new ValidationException('Validation failed', [$field => 'Must be an array of objects']);
            }
        }
        return array_values($value);
    }
}
