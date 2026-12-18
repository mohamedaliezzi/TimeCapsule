<?php

/**
 * Idempotent synthetic demo data.
 * Usage: php backend/scripts/seed.php
 */
require_once __DIR__ . '/../config/bootstrap.php';

$db = Database::connect();

foreach (['auth_tokens', 'room_states', 'home_states', 'activities', 'rule_executions'] as $requiredTable) {
    $stmt = $db->prepare('SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?');
    $stmt->execute([$requiredTable]);
    if (!(int) $stmt->fetchColumn()) {
        fwrite(STDERR, "Missing table $requiredTable. Run scripts/migrate.php first.\n");
        exit(1);
    }
}

$counts = [
    'users' => 0, 'deviceTypes' => 0, 'rooms' => 0, 'devices' => 0,
    'roomStates' => 0, 'homeStates' => 0, 'energyReadings' => 0,
    'automationRules' => 0, 'activities' => 0,
];

function rowExists(PDO $db, string $sql, array $params): bool
{
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    return (bool) $stmt->fetchColumn();
}

function scalar(PDO $db, string $sql, array $params = []): mixed
{
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchColumn();
}

/**
 * Demo accounts. The placeholder hash is only replaced when it is still the
 * original TEST_ONLY marker, so a real user password is never overwritten.
 */
$demo = $db->query("SELECT * FROM users WHERE email = 'demo@timecapsule.test' LIMIT 1")->fetch();
if (!$demo) {
    $db->exec("INSERT INTO users (full_name, email, password_hash) VALUES ('Demo User', 'demo@timecapsule.test', '" .
        password_hash('Demo@1234', PASSWORD_BCRYPT) . "')");
    $counts['users']++;
} elseif (str_starts_with((string) $demo['password_hash'], 'TEST_ONLY')) {
    $update = $db->prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?');
    $update->execute([password_hash('Demo@1234', PASSWORD_BCRYPT), $demo['id'], $demo['password_hash']]);
    echo "Upgraded demo password hash for user #" . $demo['id'] . "\n";
}

if (!rowExists($db, 'SELECT 1 FROM users WHERE email = ?', ['alex@timecapsule.test'])) {
    $stmt = $db->prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)');
    $stmt->execute(['Alex Morgan', 'alex@timecapsule.test', password_hash('Demo@1234', PASSWORD_BCRYPT)]);
    $counts['users']++;
}

/** Device types: the existing seven keep their ids, new keys are appended. */
$typeCatalogue = [
    'bulb' => ['LED Lamp', 'LIGHTING', 10, 'Energy-efficient LED lamp'],
    'rgb_light' => ['RGB Light', 'LIGHTING', 12, 'Colour-changing smart light'],
    'dimmer' => ['Dimmable Light', 'LIGHTING', 18, 'Dimmable smart bulb'],
    'tv' => ['Television', 'ENTERTAINMENT', 100, 'Smart television'],
    'smart_tv' => ['Television', 'ENTERTAINMENT', 100, 'Smart television'],
    'ac' => ['Air Conditioner', 'CLIMATE', 1200, 'Room air conditioning unit'],
    'thermostat' => ['Thermostat', 'CLIMATE', 5, 'Smart thermostat'],
    'heater' => ['Electric Heater', 'CLIMATE', 1500, 'Electric heating device'],
    'fan' => ['Fan', 'CLIMATE', 60, 'Electric fan'],
    'refrigerator' => ['Refrigerator', 'APPLIANCE', 150, 'Domestic refrigerator'],
    'temp_sensor' => ['Temperature Sensor', 'SENSOR', 1, 'Room temperature sensor'],
    'humidity_sensor' => ['Humidity Sensor', 'SENSOR', 1, 'Room humidity sensor'],
    'motion_sensor' => ['Motion Sensor', 'SENSOR', 1, 'Passive infrared motion sensor'],
    'door_sensor' => ['Door Sensor', 'SECURITY', 1, 'Door open/close sensor'],
    'smart_lock' => ['Smart Lock', 'SECURITY', 5, 'Connected door lock'],
    'smart_plug' => ['Smart Plug', 'APPLIANCE', 10, 'Controllable power outlet'],
    'energy_meter' => ['Energy Meter', 'SENSOR', 2, 'Electricity consumption meter'],
    'camera' => ['Camera', 'SECURITY', 8, 'Security camera'],
    'computer' => ['Computer', 'ELECTRONICS', 200, 'Desktop computer'],
    'blinds' => ['Smart Blinds', 'AUTOMATION', 25, 'Motorised window blinds'],
];

$legacyTypeKeys = [1 => 'bulb', 2 => 'smart_tv', 3 => 'ac', 4 => 'refrigerator', 5 => 'fan', 6 => 'computer', 7 => 'heater'];
foreach ($legacyTypeKeys as $id => $key) {
    $assign = $db->prepare("UPDATE device_types SET device_key = ? WHERE id = ? AND (device_key IS NULL OR device_key = '')");
    $assign->execute([$key, $id]);
    $counts['deviceTypes'] += $assign->rowCount();
}
foreach ($typeCatalogue as $key => [$name, $category, $power, $description]) {
    if (rowExists($db, 'SELECT 1 FROM device_types WHERE device_key = ?', [$key])) {
        continue;
    }
    $insert = $db->prepare(
        'INSERT INTO device_types (name, category, default_power_watts, description, device_key)
         VALUES (?, ?, ?, ?, ?)'
    );
    $insert->execute([$name, $category, $power, $description, $key]);
    $counts['deviceTypes']++;
}

/** Demo home: keep the original room and add five more. */
$homeId = 1;
$roomSeeds = [
    ['Bedroom', 'BEDROOM', 4.0, 4.0, 6.0, 0.0, 20.5, 48.0],
    ['Kitchen', 'KITCHEN', 4.5, 3.5, 0.0, 6.0, 22.5, 52.0],
    ['Bathroom', 'BATHROOM', 2.5, 2.5, 6.0, 6.0, 23.0, 58.0],
    ['Office', 'OFFICE', 3.5, 3.5, 12.0, 0.0, 21.5, 46.0],
    ['Outdoor', 'OUTDOOR', 8.0, 6.0, 12.0, 6.0, 18.5, 62.0],
];
$roomIds = [];
foreach ($db->query('SELECT id, name FROM rooms WHERE home_id = 1')->fetchAll() as $room) {
    $roomIds[$room['name']] = (int) $room['id'];
}
foreach ($roomSeeds as [$name, $type, $width, $depth, $x, $z, $temp, $humidity]) {
    if (isset($roomIds[$name])) {
        continue;
    }
    $insert = $db->prepare(
        'INSERT INTO rooms (home_id, name, room_type, width, depth, position_x, position_z, initial_temperature, initial_humidity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $insert->execute([$homeId, $name, $type, $width, $depth, $x, $z, $temp, $humidity]);
    $roomIds[$name] = (int) $db->lastInsertId();
    $counts['rooms']++;
}

/** Virtual devices with 3D positions and JSON properties. */
$deviceSeeds = [
    'Living Room' => [
        ['bulb', 'Main LED Lamp', 10, 1, ['brightness' => 80, 'color' => '#22d3ee'], -1.5, 1.2, 1.5],
        ['smart_tv', 'Living Room TV', 100, 0, ['channel' => 1, 'volume' => 18], -2.0, 1.0, -1.8],
        ['ac', 'Living Room AC', 1200, 1, ['targetTemperature' => 22, 'mode' => 'COOL', 'fanSpeed' => 2], 2.0, 1.8, -1.5],
        ['motion_sensor', 'Living Room Motion Sensor', 1, 0, ['sensitivity' => 'HIGH'], -2.2, 1.7, -1.6],
        ['door_sensor', 'Living Room Door Sensor', 1, 0, ['open' => false], 2.2, 1.2, 1.9],
    ],
    'Bedroom' => [
        ['rgb_light', 'Bedside Lamp', 12, 0, ['brightness' => 60, 'color' => '#f59e0b'], 0.5, 1.0, 0.5],
        ['ac', 'Bedroom AC', 1200, 0, ['targetTemperature' => 21, 'mode' => 'COOL'], 1.2, 1.9, -1.0],
        ['motion_sensor', 'Bedroom Motion Sensor', 1, 0, ['sensitivity' => 'MEDIUM'], -1.0, 1.7, -1.0],
        ['blinds', 'Bedroom Blinds', 25, 0, ['position' => 100, 'closed' => false], 0.0, 1.8, 1.8],
    ],
    'Kitchen' => [
        ['bulb', 'Kitchen Ceiling Light', 10, 0, ['brightness' => 90], 0.0, 1.9, 0.0],
        ['refrigerator', 'Kitchen Refrigerator', 150, 1, ['targetTemperature' => 4], -1.0, 0.5, -1.0],
        ['smart_plug', 'Coffee Machine Plug', 10, 0, ['appliance' => 'coffee'], 1.0, 0.8, -0.5],
        ['energy_meter', 'Kitchen Energy Meter', 2, 1, ['unit' => 'kWh'], 1.5, 1.2, 0.5],
    ],
    'Bathroom' => [
        ['heater', 'Bathroom Heater', 1500, 0, ['targetTemperature' => 24, 'mode' => 'HEAT'], 0.5, 1.8, -1.0],
        ['humidity_sensor', 'Bathroom Humidity Sensor', 1, 0, ['unit' => '%'], -0.5, 1.5, 0.5],
        ['bulb', 'Bathroom Light', 10, 0, ['brightness' => 70], 0.0, 1.9, 0.0],
    ],
    'Office' => [
        ['dimmer', 'Desk Lamp', 18, 1, ['brightness' => 75], -0.8, 1.0, 0.5],
        ['computer', 'Office Computer', 200, 1, ['state' => 'ON'], 0.8, 0.9, -0.5],
        ['camera', 'Office Camera', 8, 0, ['recording' => false], 1.2, 1.9, 1.2],
        ['smart_lock', 'Office Smart Lock', 5, 0, ['locked' => true], 1.5, 1.1, 1.5],
    ],
    'Outdoor' => [
        ['rgb_light', 'Garden Light', 12, 0, ['brightness' => 40, 'color' => '#8b5cf6'], -2.0, 1.2, 1.0],
        ['motion_sensor', 'Garden Motion Sensor', 1, 0, ['sensitivity' => 'HIGH'], 2.0, 1.5, -1.0],
        ['door_sensor', 'Gate Sensor', 1, 0, ['open' => false], 3.0, 1.0, 0.0],
        ['camera', 'Garden Camera', 8, 1, ['recording' => true], 0.0, 2.1, -2.0],
    ],
];

function deviceIdByKey(PDO $db, string $key): int
{
    return (int) scalar($db, 'SELECT id FROM device_types WHERE device_key = ? LIMIT 1', [$key]);
}

function seedDevice(PDO $db, int $roomId, string $key, string $name, int $power, bool $on, array $properties, float $x, float $y, float $z, int &$created = 0): int
{
    $created = 0;
    $stmt = $db->prepare('SELECT id FROM devices WHERE room_id = ? AND name = ? LIMIT 1');
    $stmt->execute([$roomId, $name]);
    $existing = $stmt->fetchColumn();
    if ($existing) {
        return (int) $existing;
    }
    $typeId = deviceIdByKey($db, $key);
    $insert = $db->prepare(
        'INSERT INTO devices (room_id, device_type_id, name, power_watts, is_on, properties, position_x, position_y, position_z)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $insert->execute([
        $roomId, $typeId, $name, $power, $on ? 1 : 0,
        json_encode($properties, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $x, $y, $z,
    ]);
    $created = 1;
    return (int) $db->lastInsertId();
}

foreach ($deviceSeeds as $roomName => $devices) {
    $roomId = $roomIds[$roomName] ?? null;
    if (!$roomId) {
        continue;
    }
    foreach ($devices as [$key, $name, $power, $on, $properties, $x, $y, $z]) {
        // The two original devices keep their ids but gain 3D data/properties.
        if (in_array($name, ['Main LED Lamp', 'Living Room TV'], true)) {
            $upgrade = $db->prepare(
                'UPDATE devices SET properties = ?, position_x = ?, position_y = ?, position_z = ?
                  WHERE name = ? AND room_id = ?'
            );
            $upgrade->execute([
                json_encode($properties, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $x, $y, $z, $name, $roomId,
            ]);
            continue;
        }
        $deviceCreated = 0;
        seedDevice($db, $roomId, $key, $name, $power, (bool) $on, $properties, $x, $y, $z, $deviceCreated);
        $counts['devices'] += $deviceCreated;
    }
}

/** State rows for every home and room; existing rows are untouched. */
foreach ($db->query('SELECT id FROM homes')->fetchAll() as $home) {
    $insert = $db->prepare('INSERT IGNORE INTO home_states (home_id, sim_clock_minutes) VALUES (?, 480)');
    $insert->execute([$home['id']]);
    $counts['homeStates'] += $insert->rowCount();
}
foreach ($db->query('SELECT id, initial_temperature, initial_humidity FROM rooms')->fetchAll() as $room) {
    $insert = $db->prepare(
        'INSERT IGNORE INTO room_states (room_id, temperature, humidity, lux) VALUES (?, ?, ?, 350.00)'
    );
    $insert->execute([$room['id'], $room['initial_temperature'], $room['initial_humidity']]);
    $counts['roomStates'] += $insert->rowCount();
}
$db->exec("UPDATE home_states SET active_scenario = 'HOME' WHERE home_id = 1 AND active_scenario IS NULL");

/** 30 days of energy history, tagged so it is seeded exactly once. */
$seedKey = 'demo-energy-v1';
if (!rowExists($db, 'SELECT 1 FROM energy_readings WHERE seed_key = ? LIMIT 1', [$seedKey])) {
    $tariff = (float) scalar($db, 'SELECT electricity_tariff FROM homes WHERE id = 1');
    $sessionInsert = $db->prepare(
        'INSERT INTO simulation_sessions
         (home_id, name, status, simulated_seconds, speed_multiplier, initial_state, final_state, started_at, created_at)
         VALUES (?, ?, \'COMPLETED\', ?, 1.00, ?, ?, ?, ?)'
    );
    $started = date('Y-m-d H:i:s', strtotime('-30 days'));
    $sessionInsert->execute([
        1, 'Demo History', 30 * 86400,
        json_encode(['seeded' => true, 'seedKey' => $seedKey]),
        json_encode(['seeded' => true, 'seedKey' => $seedKey, 'days' => 30]),
        $started, $started,
    ]);
    $sessionId = (int) $db->lastInsertId();

    $powered = $db->prepare(
        'SELECT d.id, d.power_watts FROM devices d JOIN rooms r ON r.id = d.room_id
          WHERE r.home_id = 1 AND d.power_watts > 0 ORDER BY d.id ASC'
    );
    $powered->execute();
    $devicesForHistory = $powered->fetchAll();

    $readingInsert = $db->prepare(
        'INSERT INTO energy_readings
         (session_id, device_id, simulated_seconds, energy_kwh, estimated_cost, source, seed_key, created_at)
         VALUES (?, ?, ?, ?, ?, \'SEEDED\', ?, ?)'
    );
    foreach ($devicesForHistory as $index => $device) {
        $baseHours = 1.2 + ($index % 5) * 0.35;
        for ($daysAgo = 29; $daysAgo >= 0; $daysAgo--) {
            $hours = $baseHours + (($daysAgo + $index) % 4) * 0.15;
            $kwh = (float) $device['power_watts'] * $hours / 1000;
            $createdAt = date('Y-m-d H:i:s', strtotime('-' . $daysAgo . ' days 12:30:00'));
            $readingInsert->execute([
                $sessionId, $device['id'], (29 - $daysAgo) * 86400 + 45000,
                $kwh, $kwh * $tariff, $seedKey, $createdAt,
            ]);
            $counts['energyReadings']++;
        }
    }
    // Hourly samples for the last two days give the daily chart real resolution.
    $currentHour = (int) date('G');
    for ($daysAgo = 1; $daysAgo >= 0; $daysAgo--) {
        $maxHour = $daysAgo === 0 ? $currentHour : 23;
        for ($hour = 0; $hour <= $maxHour; $hour++) {
            foreach ($devicesForHistory as $index => $device) {
                $kwh = (float) $device['power_watts'] * (0.08 + ($index % 3) * 0.02) / 1000;
                $createdAt = date('Y-m-d H:i:s', strtotime('-' . $daysAgo . ' days ' . $hour . ':15:00'));
                $readingInsert->execute([
                    $sessionId, $device['id'], (30 - $daysAgo) * 86400 + $hour * 3600,
                    $kwh, $kwh * $tariff, $seedKey, $createdAt,
                ]);
                $counts['energyReadings']++;
            }
        }
    }
}

/** Three real automation rules. */
$livingRoomId = (int) ($roomIds['Living Room'] ?? 0);
$lampId = (int) scalar($db, "SELECT id FROM devices WHERE name = 'Main LED Lamp' LIMIT 1");
$tvId = (int) scalar($db, "SELECT id FROM devices WHERE name = 'Living Room TV' LIMIT 1");
$motionId = (int) scalar($db, "SELECT id FROM devices WHERE name = 'Living Room Motion Sensor' LIMIT 1");
$acId = (int) scalar($db, "SELECT id FROM devices WHERE name = 'Living Room AC' LIMIT 1");

$ruleSeeds = [
    [
        'name' => 'Motion-activated living room light',
        'description' => 'Turn the main lamp on when motion is detected in the living room.',
        'logical' => 'AND',
        'conditions' => [['DEVICE', $motionId, 'motion', '=', 'true']],
        'actions' => [['TURN_ON', $lampId, []]],
    ],
    [
        'name' => 'Comfort cooling when warm',
        'description' => 'Cool the living room when the temperature rises above 26°C.',
        'logical' => 'AND',
        'conditions' => [['ENVIRONMENT', $livingRoomId, 'temperature', '>', '26']],
        'actions' => [
            ['SET_VALUE', $acId, ['targetTemperature' => 22, 'mode' => 'COOL']],
            ['TURN_ON', $acId, []],
        ],
    ],
    [
        'name' => 'Late night shutdown',
        'description' => 'Switch the TV off after 23:00 if it is still running.',
        'logical' => 'AND',
        'conditions' => [
            ['TIME', null, 'hour', '>=', '23'],
            ['DEVICE', $tvId, 'isOn', '=', 'true'],
        ],
        'actions' => [['TURN_OFF', $tvId, []]],
    ],
];

foreach ($ruleSeeds as $ruleSeed) {
    if ($motionId <= 0 || $lampId <= 0 || $tvId <= 0 || $acId <= 0 || $livingRoomId <= 0) {
        break;
    }
    if (rowExists($db, 'SELECT 1 FROM automation_rules WHERE home_id = ? AND name = ?', [1, $ruleSeed['name']])) {
        continue;
    }
    $insert = $db->prepare(
        'INSERT INTO automation_rules (home_id, name, description, logical_operator, is_active)
         VALUES (?, ?, ?, ?, 1)'
    );
    $insert->execute([1, $ruleSeed['name'], $ruleSeed['description'], $ruleSeed['logical']]);
    $ruleId = (int) $db->lastInsertId();
    $conditionInsert = $db->prepare(
        'INSERT INTO rule_conditions (rule_id, target_type, target_id, field_name, operator, comparison_value)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    foreach ($ruleSeed['conditions'] as [$targetType, $targetId, $field, $operator, $value]) {
        $conditionInsert->execute([$ruleId, $targetType, $targetId ?: null, $field, $operator, $value]);
    }
    $actionInsert = $db->prepare(
        'INSERT INTO rule_actions (rule_id, target_device_id, action_type, action_value) VALUES (?, ?, ?, ?)'
    );
    foreach ($ruleSeed['actions'] as [$actionType, $targetDeviceId, $value]) {
        $actionInsert->execute([
            $ruleId, $targetDeviceId, $actionType,
            json_encode($value ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);
    }
    $counts['automationRules']++;
}

/** Activity / notification history. */
$activitySeeds = [
    ['Demo home initialised', 'SYSTEM', 'SUCCESS', 28, ['source' => 'seed']],
    ['Main LED Lamp turned on', 'DEVICE', 'SUCCESS', 26, ['deviceId' => $lampId]],
    ['Motion detected in Living Room', 'SECURITY', 'INFO', 20, ['eventType' => 'MOTION']],
    ['Daily energy report generated', 'ENERGY', 'INFO', 14, ['kwh' => 12.4]],
    ['Automation "Motion-activated living room light" created', 'AUTOMATION', 'SUCCESS', 10, []],
    ['Scenario HOME applied', 'SCENARIO', 'SUCCESS', 6, ['scenario' => 'HOME']],
    ['Living Room temperature rose above 26°C', 'ENVIRONMENT', 'WARNING', 3, ['temperature' => 26.4]],
    ['Simulation session Demo History completed', 'SYSTEM', 'SUCCESS', 1, ['seedKey' => $seedKey]],
];
foreach ($activitySeeds as [$message, $type, $severity, $daysAgo, $meta]) {
    if (rowExists($db, 'SELECT 1 FROM activities WHERE home_id = ? AND message = ?', [1, $message])) {
        continue;
    }
    $insert = $db->prepare(
        'INSERT INTO activities (user_id, home_id, device_id, room_id, type, severity, message, meta, is_read, created_at)
         VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $insert->execute([
        1, ($type === 'DEVICE' ? $lampId : null), ($type === 'SECURITY' || $type === 'ENVIRONMENT' ? $livingRoomId : null),
        $type, $severity, $message,
        json_encode($meta ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        $daysAgo > 7 ? 1 : 0,
        date('Y-m-d H:i:s', strtotime('-' . $daysAgo . ' days')),
    ]);
    $counts['activities']++;
}

echo "Seed complete. New rows: " . json_encode($counts) . PHP_EOL;
echo 'Totals: users=' . scalar($db, 'SELECT COUNT(*) FROM users') .
    ', homes=' . scalar($db, 'SELECT COUNT(*) FROM homes') .
    ', rooms=' . scalar($db, 'SELECT COUNT(*) FROM rooms') .
    ', device_types=' . scalar($db, 'SELECT COUNT(*) FROM device_types') .
    ', devices=' . scalar($db, 'SELECT COUNT(*) FROM devices') .
    ', energy_readings=' . scalar($db, 'SELECT COUNT(*) FROM energy_readings') .
    ', automation_rules=' . scalar($db, 'SELECT COUNT(*) FROM automation_rules') .
    ', activities=' . scalar($db, 'SELECT COUNT(*) FROM activities') . PHP_EOL;
