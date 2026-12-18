<?php

/**
 * Additive, idempotent migration. Never drops, truncates or rewrites data.
 * Usage: php backend/scripts/migrate.php
 */
require_once __DIR__ . '/../config/bootstrap.php';

$db = Database::connect();
$added = [];
$skipped = [];

function tableExists(PDO $db, string $table): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) FROM information_schema.TABLES
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?'
    );
    $stmt->execute([$table]);
    return (int) $stmt->fetchColumn() > 0;
}

function columnExists(PDO $db, string $table, string $column): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
    );
    $stmt->execute([$table, $column]);
    return (int) $stmt->fetchColumn() > 0;
}

function indexExists(PDO $db, string $table, string $index): bool
{
    $stmt = $db->prepare(
        'SELECT COUNT(*) FROM information_schema.STATISTICS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?'
    );
    $stmt->execute([$table, $index]);
    return (int) $stmt->fetchColumn() > 0;
}

function createTable(PDO $db, string $table, string $ddl, array &$added, array &$skipped): void
{
    if (tableExists($db, $table)) {
        $skipped[] = "table $table (exists)";
        return;
    }
    $db->exec($ddl);
    $added[] = "table $table";
}

function addColumn(PDO $db, string $table, string $column, string $definition, array &$added, array &$skipped): void
{
    if (!tableExists($db, $table) || columnExists($db, $table, $column)) {
        $skipped[] = "column $table.$column (exists)";
        return;
    }
    $db->exec("ALTER TABLE `$table` ADD COLUMN `$column` $definition");
    $added[] = "column $table.$column";
}

function addIndex(PDO $db, string $table, string $index, string $definition, array &$added, array &$skipped): void
{
    if (!tableExists($db, $table) || indexExists($db, $table, $index)) {
        $skipped[] = "index $table.$index (exists)";
        return;
    }
    $db->exec("ALTER TABLE `$table` ADD $definition");
    $added[] = "index $table.$index";
}

echo "TimeCapsule additive migration\n";
echo "Target: " . Database::dsn() . "\n";

// DDL implicitly commits in MySQL/MariaDB; statements are individually idempotent.
try {
    createTable($db, 'auth_tokens', '
        CREATE TABLE `auth_tokens` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NOT NULL,
          `token_hash` VARCHAR(64) NOT NULL,
          `expires_at` DATETIME NOT NULL,
          `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uniq_auth_token_hash` (`token_hash`),
          KEY `idx_auth_tokens_user` (`user_id`),
          CONSTRAINT `fk_auth_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', $added, $skipped);

    createTable($db, 'room_states', '
        CREATE TABLE `room_states` (
          `room_id` INT UNSIGNED NOT NULL,
          `temperature` DECIMAL(6,2) NOT NULL DEFAULT 22.00,
          `humidity` DECIMAL(6,2) NOT NULL DEFAULT 50.00,
          `lux` DECIMAL(8,2) NOT NULL DEFAULT 350.00,
          `motion` TINYINT(1) NOT NULL DEFAULT 0,
          `occupied` TINYINT(1) NOT NULL DEFAULT 0,
          `door_open` TINYINT(1) NOT NULL DEFAULT 0,
          `motion_until` BIGINT UNSIGNED NOT NULL DEFAULT 0,
          `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`room_id`),
          CONSTRAINT `fk_room_states_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', $added, $skipped);

    createTable($db, 'home_states', '
        CREATE TABLE `home_states` (
          `home_id` INT UNSIGNED NOT NULL,
          `active_scenario` VARCHAR(50) NULL DEFAULT NULL,
          `simulation_running` TINYINT(1) NOT NULL DEFAULT 0,
          `speed_multiplier` DECIMAL(6,2) NOT NULL DEFAULT 1.00,
          `simulated_seconds` BIGINT UNSIGNED NOT NULL DEFAULT 0,
          `sim_clock_minutes` INT UNSIGNED NOT NULL DEFAULT 480,
          `last_tick` DATETIME NULL DEFAULT NULL,
          PRIMARY KEY (`home_id`),
          CONSTRAINT `fk_home_states_home` FOREIGN KEY (`home_id`) REFERENCES `homes` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', $added, $skipped);

    createTable($db, 'activities', '
        CREATE TABLE `activities` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `user_id` INT UNSIGNED NULL DEFAULT NULL,
          `home_id` INT UNSIGNED NOT NULL,
          `device_id` INT UNSIGNED NULL DEFAULT NULL,
          `room_id` INT UNSIGNED NULL DEFAULT NULL,
          `type` VARCHAR(30) NOT NULL DEFAULT \'SYSTEM\',
          `severity` VARCHAR(20) NOT NULL DEFAULT \'INFO\',
          `message` VARCHAR(500) NOT NULL,
          `meta` JSON NULL DEFAULT NULL,
          `is_read` TINYINT(1) NOT NULL DEFAULT 0,
          `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_activities_home` (`home_id`),
          KEY `idx_activities_type` (`type`),
          KEY `idx_activities_user` (`user_id`),
          CONSTRAINT `fk_activities_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
          CONSTRAINT `fk_activities_home` FOREIGN KEY (`home_id`) REFERENCES `homes` (`id`) ON DELETE CASCADE,
          CONSTRAINT `fk_activities_device` FOREIGN KEY (`device_id`) REFERENCES `devices` (`id`) ON DELETE SET NULL,
          CONSTRAINT `fk_activities_room` FOREIGN KEY (`room_id`) REFERENCES `rooms` (`id`) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', $added, $skipped);

    createTable($db, 'rule_executions', '
        CREATE TABLE `rule_executions` (
          `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
          `rule_id` INT UNSIGNED NOT NULL,
          `home_id` INT UNSIGNED NOT NULL,
          `fired` TINYINT(1) NOT NULL DEFAULT 0,
          `reason` VARCHAR(1000) NOT NULL DEFAULT \'\',
          `conditions` JSON NULL DEFAULT NULL,
          `actions` JSON NULL DEFAULT NULL,
          `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_executions_rule` (`rule_id`),
          KEY `idx_executions_home` (`home_id`),
          CONSTRAINT `fk_executions_rule` FOREIGN KEY (`rule_id`) REFERENCES `automation_rules` (`id`) ON DELETE CASCADE,
          CONSTRAINT `fk_executions_home` FOREIGN KEY (`home_id`) REFERENCES `homes` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', $added, $skipped);

    addColumn($db, 'device_types', 'device_key', 'VARCHAR(50) NULL DEFAULT NULL', $added, $skipped);
    addIndex($db, 'device_types', 'uniq_device_type_key', 'UNIQUE KEY `uniq_device_type_key` (`device_key`)', $added, $skipped);

    addColumn($db, 'automation_rules', 'last_fired_at', 'DATETIME NULL DEFAULT NULL', $added, $skipped);
    addColumn($db, 'automation_rules', 'last_result', 'VARCHAR(50) NULL DEFAULT NULL', $added, $skipped);
    addColumn($db, 'automation_rules', 'fire_count', 'INT UNSIGNED NOT NULL DEFAULT 0', $added, $skipped);

    addColumn($db, 'energy_readings', 'source', "VARCHAR(20) NOT NULL DEFAULT 'SIMULATED'", $added, $skipped);
    addColumn($db, 'energy_readings', 'seed_key', 'VARCHAR(64) NULL DEFAULT NULL', $added, $skipped);
    addIndex($db, 'energy_readings', 'idx_energy_seed_key', 'KEY `idx_energy_seed_key` (`seed_key`)', $added, $skipped);

} catch (Throwable $exception) {
    fwrite(STDERR, 'Migration failed: ' . $exception->getMessage() . PHP_EOL);
    exit(1);
}

echo 'Added (' . count($added) . '): ' . ($added ? implode(', ', $added) : 'nothing') . PHP_EOL;
echo 'Skipped (' . count($skipped) . '): ' . (count($skipped) > 8 ? implode(', ', array_slice($skipped, 0, 8)) . ', ...' : implode(', ', $skipped)) . PHP_EOL;
echo "Migration complete.\n";
