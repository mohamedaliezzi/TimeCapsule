<?php

/**
 * CLI integration smoke test.
 * Usage (with dev server on 8100): php backend/tests/smoke.php
 * Env: TC_API_BASE (default http://127.0.0.1:8100)
 */
require_once __DIR__ . '/../config/bootstrap.php';

$base = rtrim(Database::env('TC_API_BASE', 'http://127.0.0.1:8100'), '/');
$db = Database::connect();
$passed = 0;
$failed = 0;

function request(string $method, string $path, ?string $token = null, ?array $body = null): array
{
    global $base;
    $headers = ['Accept: application/json', 'Content-Type: application/json'];
    if ($token !== null) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }
    $context = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers),
            'content' => $body === null ? null : json_encode($body),
            'ignore_errors' => true,
            'timeout' => 20,
        ],
    ]);
    $raw = @file_get_contents($base . '/' . ltrim($path, '/'), false, $context);
    $status = 0;
    if (isset($http_response_header) && preg_match('/HTTP\/\S+\s+(\d+)/', $http_response_header[0] ?? '', $matches)) {
        $status = (int) $matches[1];
    }
    $decoded = $raw === false ? null : json_decode($raw, true);
    return ['status' => $status, 'body' => is_array($decoded) ? $decoded : [], 'raw' => $raw];
}

function check(string $label, bool $condition, string $detail = ''): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "PASS  $label" . ($detail !== '' ? " - $detail" : '') . PHP_EOL;
    } else {
        $failed++;
        echo "FAIL  $label" . ($detail !== '' ? " - $detail" : '') . PHP_EOL;
    }
}

function countRows(PDO $db, string $table, string $where = '1', array $params = []): int
{
    $stmt = $db->prepare("SELECT COUNT(*) FROM `$table` WHERE $where");
    $stmt->execute($params);
    return (int) $stmt->fetchColumn();
}

echo "TimeCapsule smoke test against $base\n";

$status = request('GET', '/status');
check('GET /status', $status['status'] === 200 && ($status['body']['data']['simulated'] ?? false) === true, 'HTTP ' . $status['status']);
if ($status['status'] !== 200) {
    fwrite(STDERR, "Start the dev server on port 8100 first.\n");
    exit(1);
}

$demoLogin = request('POST', '/auth/login', null, ['email' => 'demo@timecapsule.test', 'password' => 'Demo@1234']);
check('Demo login', $demoLogin['status'] === 200 && !empty($demoLogin['body']['data']['token']), 'HTTP ' . $demoLogin['status']);
$demoToken = $demoLogin['body']['data']['token'] ?? null;

$alexLogin = request('POST', '/auth/login', null, ['email' => 'alex@timecapsule.test', 'password' => 'Demo@1234']);
check('Alex login', $alexLogin['status'] === 200 && !empty($alexLogin['body']['data']['token']));
$alexToken = $alexLogin['body']['data']['token'] ?? null;

check('Invalid login rejected', request('POST', '/auth/login', null, ['email' => 'demo@timecapsule.test', 'password' => 'wrongpass'] )['status'] === 401);
check('Protected route without token', request('GET', '/homes')['status'] === 401);

if (!$demoToken || !$alexToken) {
    fwrite(STDERR, "Cannot continue without tokens.\n");
    exit(1);
}

$me = request('GET', '/auth/me', $demoToken);
check('GET /auth/me', $me['status'] === 200 && ($me['body']['data']['user']['email'] ?? '') === 'demo@timecapsule.test');

$homes = request('GET', '/homes', $demoToken);
check('GET /homes (demo)', $homes['status'] === 200 && count($homes['body']['data'] ?? []) >= 5, 'count=' . count($homes['body']['data'] ?? []));

$foreignHome = request('GET', '/homes/1', $alexToken);
check('Ownership: other user home -> 404', $foreignHome['status'] === 404, 'HTTP ' . $foreignHome['status']);
$foreignRooms = request('GET', '/homes/1/rooms', $alexToken);
check('Ownership: other user rooms -> 404', $foreignRooms['status'] === 404);
$foreignDevice = request('GET', '/devices/1', $alexToken);
check('Ownership: other user device -> 404', $foreignDevice['status'] === 404);

$homeBefore = countRows($db, 'homes');
$createdHome = request('POST', '/homes', $demoToken, [
    'name' => 'Smoke Test Home', 'address' => 'Test', 'electricityTariff' => 0.3, 'currencyCode' => 'TND',
]);
$newHomeId = $createdHome['body']['data']['id'] ?? 0;
check('POST /homes', $createdHome['status'] === 200 && $newHomeId > 0 && countRows($db, 'homes') === $homeBefore + 1, 'id=' . $newHomeId);
$updatedHome = request('PUT', '/homes/' . $newHomeId, $demoToken, ['name' => 'Smoke Test Home Updated']);
check('PUT /homes/{id}', $updatedHome['status'] === 200 && ($updatedHome['body']['data']['name'] ?? '') === 'Smoke Test Home Updated');
$showHome = request('GET', '/homes/' . $newHomeId, $demoToken);
check('GET /homes/{id}', $showHome['status'] === 200 && ($showHome['body']['data']['id'] ?? 0) === $newHomeId);

$newRoom = request('POST', '/homes/' . $newHomeId . '/rooms', $demoToken, ['name' => 'Smoke Room', 'roomType' => 'OFFICE']);
$newRoomId = $newRoom['body']['data']['id'] ?? 0;
check('POST /homes/{id}/rooms', $newRoom['status'] === 200 && $newRoomId > 0, 'id=' . $newRoomId);
$newDevice = request('POST', '/rooms/' . $newRoomId . '/devices', $demoToken, [
    'deviceKey' => 'bulb', 'name' => 'Smoke Bulb', 'powerWatts' => 40, 'isOn' => false,
]);
$newDeviceId = $newDevice['body']['data']['id'] ?? 0;
check('POST /rooms/{id}/devices', $newDevice['status'] === 200 && $newDeviceId > 0, 'id=' . $newDeviceId);
$deletedDevice = request('DELETE', '/devices/' . $newDeviceId, $demoToken);
check('DELETE /devices/{id}', $deletedDevice['status'] === 200 && ($deletedDevice['body']['data']['deleted'] ?? false) === true);
$deletedRoom = request('DELETE', '/rooms/' . $newRoomId, $demoToken);
check('DELETE /rooms/{id}', $deletedRoom['status'] === 200);
$deletedHome = request('DELETE', '/homes/' . $newHomeId, $demoToken);
check('DELETE /homes/{id}', $deletedHome['status'] === 200 && countRows($db, 'homes') === $homeBefore);

$rooms = request('GET', '/homes/1/rooms', $demoToken);
check('GET /homes/1/rooms', $rooms['status'] === 200 && count($rooms['body']['data'] ?? []) === 6, 'rooms=' . count($rooms['body']['data'] ?? []));
$devices = request('GET', '/homes/1/devices', $demoToken);
$lamp = null;
$motion = null;
foreach ($devices['body']['data'] ?? [] as $device) {
    if (($device['name'] ?? '') === 'Main LED Lamp') {
        $lamp = $device;
    }
    if (($device['name'] ?? '') === 'Living Room Motion Sensor') {
        $motion = $device;
    }
}
check('GET /homes/1/devices', $devices['status'] === 200 && $lamp && $motion, 'devices=' . count($devices['body']['data'] ?? []));

$energyBefore = request('GET', '/homes/1/energy?range=day', $demoToken);
$readingsBefore = countRows($db, 'energy_readings');
$control = request('POST', '/devices/' . $lamp['id'] . '/control', $demoToken, ['isOn' => true, 'seconds' => 600]);
check('POST /devices/{id}/control', $control['status'] === 200 && ($control['body']['data']['isOn'] ?? false) === true);
$readingsAfter = countRows($db, 'energy_readings');
check('Control accrues energy reading', $readingsAfter > $readingsBefore, '+' . ($readingsAfter - $readingsBefore));
$energyAfter = request('GET', '/homes/1/energy?range=day', $demoToken);
check('Energy summary shape', $energyAfter['status'] === 200
    && array_key_exists('currentWatts', $energyAfter['body']['data'] ?? [])
    && array_key_exists('monthKwh', $energyAfter['body']['data'] ?? [])
    && is_array($energyAfter['body']['data']['series'] ?? null));
check('Energy totals present', ($energyAfter['body']['data']['monthKwh'] ?? 0) > 0, 'monthKwh=' . ($energyAfter['body']['data']['monthKwh'] ?? 0));

$ruleName = 'Smoke Rule ' . date('His');
$rulePayload = [
    'name' => $ruleName,
    'description' => 'Created by smoke test',
    'logicalOperator' => 'AND',
    'isActive' => true,
    'conditions' => [[
        'targetType' => 'DEVICE', 'targetId' => $motion['id'],
        'fieldName' => 'motion', 'operator' => '=', 'comparisonValue' => 'true',
    ]],
    'actions' => [[
        'targetDeviceId' => $lamp['id'], 'actionType' => 'TURN_ON', 'actionValue' => new stdClass(),
    ]],
];
$createdRule = request('POST', '/homes/1/automations', $demoToken, $rulePayload);
$ruleId = $createdRule['body']['data']['id'] ?? 0;
check('POST /homes/1/automations', $createdRule['status'] === 200 && $ruleId > 0 && count($createdRule['body']['data']['conditions'] ?? []) === 1, 'id=' . $ruleId);
$testResult = request('POST', '/automations/' . $ruleId . '/test', $demoToken);
check('POST /automations/{id}/test', $testResult['status'] === 200 && array_key_exists('fired', $testResult['body']['data'] ?? []), 'fired=' . json_encode($testResult['body']['data']['fired'] ?? null));
$toggleResult = request('POST', '/automations/' . $ruleId . '/toggle', $demoToken, ['isActive' => true]);
check('POST /automations/{id}/toggle', $toggleResult['status'] === 200 && ($toggleResult['body']['data']['isActive'] ?? false) === true);

$tickBefore = request('GET', '/homes/1/simulation', $demoToken);
$energyBeforeTick = countRows($db, 'energy_readings');
$tick = request('POST', '/homes/1/simulation/tick', $demoToken, ['seconds' => 60]);
check('POST /simulation/tick', $tick['status'] === 200
    && ($tick['body']['data']['state']['simulatedSeconds'] ?? 0) > ($tickBefore['body']['data']['simulatedSeconds'] ?? 0)
    && ($tick['body']['data']['energyAddedKwh'] ?? 0) > 0,
    'added=' . ($tick['body']['data']['energyAddedKwh'] ?? 0));
check('Tick writes simulated energy', countRows($db, 'energy_readings', "source = 'SIMULATED'") > 0);

$activitiesBeforeEvent = countRows($db, 'activities');
$event = request('POST', '/homes/1/simulation/event', $demoToken, [
    'eventType' => 'MOTION', 'roomId' => 1, 'value' => true,
]);
// A manual test followed by a tick can legitimately fire the rule before the
// motion event; the cooldown then suppresses a duplicate execution. Assert
// that the rule fired during the simulation cycle (tick or event).
$firedNames = array_values(array_unique(array_merge(
    array_column($tick['body']['data']['firedRules'] ?? [], 'name'),
    array_column($event['body']['data']['firedRules'] ?? [], 'name')
)));
check('POST /simulation/event MOTION', $event['status'] === 200 && in_array($ruleName, $firedNames, true), 'fired=' . json_encode($firedNames));
check('Rule firing logs activity', countRows($db, 'activities') > $activitiesBeforeEvent, '+' . (countRows($db, 'activities') - $activitiesBeforeEvent));
check('Rule firing logged execution', countRows($db, 'rule_executions', 'rule_id = ?', [$ruleId]) > 0);
$executions = request('GET', '/automations/' . $ruleId . '/executions', $demoToken);
check('GET /automations/{id}/executions', $executions['status'] === 200 && count($executions['body']['data'] ?? []) > 0);

$activityList = request('GET', '/homes/1/activities?limit=5', $demoToken);
check('GET /homes/1/activities', $activityList['status'] === 200 && count($activityList['body']['data'] ?? []) <= 5);
$notifications = request('GET', '/homes/1/notifications?limit=5', $demoToken);
check('GET /homes/1/notifications', $notifications['status'] === 200);

$scenario = request('POST', '/homes/1/scenarios/apply', $demoToken, ['scenario' => 'ENERGY_SAVING']);
check('POST /scenarios/apply', $scenario['status'] === 200 && ($scenario['body']['data']['scenario'] ?? '') === 'ENERGY_SAVING');
$scenarioDefinitions = request('GET', '/scenarios', $demoToken);
check('GET /scenarios', $scenarioDefinitions['status'] === 200 && count($scenarioDefinitions['body']['data'] ?? []) === 5);

$dashboard = request('GET', '/homes/1/dashboard', $demoToken);
$dashboardData = $dashboard['body']['data'] ?? [];
$expectedKeys = ['stats', 'rooms', 'devices', 'recentActivities', 'energySeries', 'deviceStatus', 'scenario', 'simulationRunning', 'simClockMinutes'];
$missing = array_diff($expectedKeys, array_keys($dashboardData));
check('GET /homes/1/dashboard shape', $dashboard['status'] === 200 && !$missing && is_array($dashboardData['stats'] ?? null), 'missing=' . json_encode(array_values($missing)));
$statsKeys = ['homes', 'rooms', 'devices', 'activeDevices', 'currentWatts', 'energyTodayKwh', 'avgTemperature', 'humidity', 'activeRules'];
check('Dashboard stats shape', !array_diff($statsKeys, array_keys($dashboardData['stats'] ?? [])));

$deletedRule = request('DELETE', '/automations/' . $ruleId, $demoToken);
check('DELETE /automations/{id}', $deletedRule['status'] === 200 && ($deletedRule['body']['data']['deleted'] ?? false) === true);

$legacy = request('GET', '/?route=homes/1/rooms', $demoToken);
check('Legacy ?route=homes/1/rooms', $legacy['status'] === 200 && is_array($legacy['body']['data'] ?? null));

echo PHP_EOL . "RESULT: $passed passed, $failed failed" . PHP_EOL;
exit($failed > 0 ? 1 : 0);
