<?php

/**
 * Database connection factory.
 *
 * Credentials are env-overridable but default to the verified local XAMPP
 * MySQL database connection configuration.
 */
class Database
{
    private static ?PDO $pdo = null;

    public static function env(string $key, string $default): string
    {
        $value = getenv($key);
        if ($value === false || $value === '') {
            $value = $_ENV[$key] ?? null;
        }
        if ($value === null || $value === '') {
            $value = $_SERVER[$key] ?? null;
        }
        return ($value === null || $value === '') ? $default : (string) $value;
    }

    public static function dsn(): string
    {
        return sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            self::env('DB_HOST', '127.0.0.1'),
            self::env('DB_PORT', '3307'),
            self::env('DB_NAME', 'timecapsule')
        );
    }

    /**
     * Single reusable PDO instance for the whole request/CLI process.
     */
    public static function connect(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        self::$pdo = new PDO(
            self::dsn(),
            self::env('DB_USER', 'root'),
            self::env('DB_PASS', ''),
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::ATTR_PERSISTENT         => false,
            ]
        );

        return self::$pdo;
    }

    /** Backward-compatible instance call. */
    public function getConnection(): PDO
    {
        return self::connect();
    }
}
