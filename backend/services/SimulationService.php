<?php

final class SimulationService extends BaseService
{
    private const EVENT_TYPES = ['MOTION', 'DOOR_OPEN', 'DOOR_CLOSE', 'OCCUPANCY', 'TEMPERATURE', 'LUX'];

    public function state(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        return $this->formatState($homeId);
    }

    public function start(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $this->ensureHomeState($homeId);
        $speed = Validator::float($data['speed'] ?? $data['speedMultiplier'] ?? 1, 'speed', 0.01);
        $stmt = $this->db->prepare(
            'UPDATE home_states SET simulation_running = 1, speed_multiplier = ?, last_tick = NOW() WHERE home_id = ?'
        );
        $stmt->execute([$speed, $homeId]);
        $sessionId = $this->liveSessionId($homeId);
        $this->db->prepare("UPDATE simulation_sessions SET status = 'RUNNING' WHERE id = ?")->execute([$sessionId]);
        $this->activity()->log($homeId, 'Simulation started (speed x' . $speed . ')', 'SYSTEM', 'SUCCESS', null, null, ['sessionId' => $sessionId], $userId);
        return $this->formatState($homeId);
    }

    public function pause(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $this->ensureHomeState($homeId);
        $this->db->prepare('UPDATE home_states SET simulation_running = 0, last_tick = NOW() WHERE home_id = ?')->execute([$homeId]);
        $this->db->prepare("UPDATE simulation_sessions SET status = 'PAUSED' WHERE home_id = ? AND name = 'Live Simulation'")->execute([$homeId]);
        $this->activity()->log($homeId, 'Simulation paused', 'SYSTEM', 'INFO', null, null, [], $userId);
        return $this->formatState($homeId);
    }

    public function reset(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $this->ensureHomeState($homeId);
        $this->db->prepare(
            'UPDATE home_states SET simulated_seconds = 0, sim_clock_minutes = 480,
             simulation_running = 0, active_scenario = NULL, last_tick = NULL WHERE home_id = ?'
        )->execute([$homeId]);
        $this->db->prepare("UPDATE simulation_sessions SET status = 'PAUSED' WHERE home_id = ? AND name = 'Live Simulation'")->execute([$homeId]);
        $this->activity()->log($homeId, 'Simulation reset', 'SYSTEM', 'INFO', null, null, [], $userId);
        return $this->formatState($homeId);
    }

    public function tick(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $seconds = Validator::float($data['seconds'] ?? 60, 'seconds', 0.0);
        $seconds = min(86400, max(0, $seconds));
        $stateRow = $this->homeState($homeId);
        $speed = Format::float($stateRow['speed_multiplier'] ?? null, 1.0);
        $effective = (int) round($seconds * $speed);
        $simulatedSeconds = Format::int($stateRow['simulated_seconds'] ?? 0) + $effective;
        $clock = (Format::int($stateRow['sim_clock_minutes'] ?? 480) + intdiv($effective, 60)) % 1440;

        $this->db->prepare(
            'UPDATE home_states SET simulated_seconds = ?, sim_clock_minutes = ?, last_tick = NOW() WHERE home_id = ?'
        )->execute([$simulatedSeconds, $clock, $homeId]);

        $minutes = $effective / 60;
        $this->decayMotion($homeId, $simulatedSeconds);
        $this->applyClimate($homeId, $minutes);

        $energyAdded = $this->accrueEnergy($homeId, $simulatedSeconds, $effective);
        $firedRules = (new AutomationService($this->db))->evaluate($homeId);

        return [
            'state' => $this->formatState($homeId),
            'firedRules' => $firedRules,
            'events' => [],
            'energyAddedKwh' => round($energyAdded, 6),
        ];
    }

    public function event(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $eventType = Validator::oneOf($data['eventType'] ?? $data['event_type'] ?? null, self::EVENT_TYPES, 'eventType');
        $roomStmt = $this->db->prepare('SELECT id, name FROM rooms WHERE home_id = ? ORDER BY id ASC LIMIT 1');
        $roomStmt->execute([$homeId]);
        $firstRoom = $roomStmt->fetch() ?: ['id' => 0, 'name' => 'Home'];
        $roomId = isset($data['roomId']) ? Validator::int($data['roomId'], 'roomId') : (int) $firstRoom['id'];
        $stmt = $this->db->prepare('SELECT id, name FROM rooms WHERE id = ? AND home_id = ? LIMIT 1');
        $stmt->execute([$roomId, $homeId]);
        $room = $stmt->fetch();
        if (!$room) {
            throw new NotFoundException('Room not found');
        }
        $roomId = (int) $room['id'];

        $value = $data['value'] ?? null;
        $this->ensureRoomState($roomId);
        $stateRow = $this->homeState($homeId);
        $simulatedSeconds = Format::int($stateRow['simulated_seconds'] ?? 0);
        $fields = [];
        $params = [];
        $description = '';
        $severity = 'INFO';
        $type = 'ENVIRONMENT';

        switch ($eventType) {
            case 'MOTION':
                $fields['motion'] = 1;
                $fields['motion_until'] = $simulatedSeconds + 300;
                $description = 'Motion detected in ' . $room['name'];
                $severity = 'INFO';
                $type = 'SECURITY';
                break;
            case 'DOOR_OPEN':
                $fields['door_open'] = 1;
                $description = 'Door opened in ' . $room['name'];
                $severity = 'WARNING';
                $type = 'SECURITY';
                break;
            case 'DOOR_CLOSE':
                $fields['door_open'] = 0;
                $description = 'Door closed in ' . $room['name'];
                $type = 'SECURITY';
                break;
            case 'OCCUPANCY':
                $occupied = $value === null ? null : Validator::bool($value, 'value', false);
                $fields['occupied'] = ($occupied ?? true) ? 1 : 0;
                $description = $room['name'] . ($occupied ?? true ? ' is now occupied' : ' is now empty');
                break;
            case 'TEMPERATURE':
                $temperature = Validator::float($value ?? 22, 'value');
                $fields['temperature'] = $temperature;
                $description = 'Temperature in ' . $room['name'] . ' set to ' . $temperature . '°C';
                break;
            case 'LUX':
                $lux = Validator::float($value ?? 350, 'value', 0.0);
                $fields['lux'] = $lux;
                $description = 'Light level in ' . $room['name'] . ' set to ' . $lux . ' lux';
                break;
        }
        if ($fields) {
            $assignments = [];
            foreach ($fields as $column => $fieldValue) {
                $assignments[] = $column . ' = ?';
                $params[] = $fieldValue;
            }
            $assignments[] = 'updated_at = NOW()';
            $params[] = $roomId;
            $this->db->prepare('UPDATE room_states SET ' . implode(', ', $assignments) . ' WHERE room_id = ?')->execute($params);
        }

        $sessionId = $this->liveSessionId($homeId);
        $eventData = ['eventType' => $eventType, 'value' => $value, 'roomId' => $roomId];
        $insert = $this->db->prepare(
            'INSERT INTO simulation_events (session_id, device_id, rule_id, event_type, description, event_data, simulated_seconds)
             VALUES (?, NULL, NULL, ?, ?, ?, ?)'
        );
        $insert->execute([
            $sessionId, $eventType, $description,
            json_encode($eventData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $simulatedSeconds,
        ]);
        $eventId = (int) $this->db->lastInsertId();
        $this->activity()->log($homeId, $description, $type, $severity, null, $roomId, ['eventType' => $eventType, 'eventId' => $eventId], $userId);

        $firedRules = (new AutomationService($this->db))->evaluate($homeId);

        return [
            'state' => $this->formatState($homeId),
            'firedRules' => $firedRules,
            'events' => [$this->formatEventRow($this->eventRow($eventId))],
            'energyAddedKwh' => 0.0,
        ];
    }

    public function events(int $homeId, int $userId, int $limit = 50): array
    {
        $this->findHome($homeId, $userId);
        $limit = max(1, min(500, $limit));
        $stmt = $this->db->prepare(
            'SELECT e.* FROM simulation_events e
              JOIN simulation_sessions s ON s.id = e.session_id
             WHERE s.home_id = ? ORDER BY e.created_at DESC, e.id DESC LIMIT ' . $limit
        );
        $stmt->execute([$homeId]);
        return array_map([$this, 'formatEventRow'], $stmt->fetchAll());
    }

    private function eventRow(int $eventId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM simulation_events WHERE id = ? LIMIT 1');
        $stmt->execute([$eventId]);
        return $stmt->fetch() ?: [];
    }

    private function decayMotion(int $homeId, int $simulatedSeconds): void
    {
        $stmt = $this->db->prepare(
            'SELECT rs.room_id, r.name FROM room_states rs JOIN rooms r ON r.id = rs.room_id
              WHERE r.home_id = ? AND rs.motion = 1 AND rs.motion_until > 0 AND rs.motion_until <= ?'
        );
        $stmt->execute([$homeId, $simulatedSeconds]);
        foreach ($stmt->fetchAll() as $room) {
            $this->db->prepare('UPDATE room_states SET motion = 0, motion_until = 0, updated_at = NOW() WHERE room_id = ?')
                ->execute([$room['room_id']]);
            $this->activity()->log($homeId, 'Motion cleared in ' . $room['name'], 'ENVIRONMENT', 'INFO', null, (int) $room['room_id'], ['eventType' => 'MOTION_END'], null);
        }
    }

    private function applyClimate(int $homeId, float $minutes): void
    {
        if ($minutes <= 0) {
            return;
        }
        $stmt = $this->db->prepare(
            'SELECT d.id, d.room_id, d.properties, dt.device_key
               FROM devices d
               JOIN rooms r ON r.id = d.room_id
               LEFT JOIN device_types dt ON dt.id = d.device_type_id
              WHERE r.home_id = ? AND d.is_on = 1'
        );
        $stmt->execute([$homeId]);
        $heaters = ['ac', 'thermostat', 'heater'];
        foreach ($stmt->fetchAll() as $device) {
            $properties = Json::objectValue($device['properties'] ?? null, []);
            if (is_object($properties)) {
                $properties = (array) $properties;
            }
            $roomId = (int) $device['room_id'];
            $stateStmt = $this->db->prepare('SELECT temperature FROM room_states WHERE room_id = ? LIMIT 1');
            $stateStmt->execute([$roomId]);
            $current = $stateStmt->fetchColumn();
            if ($current === false) {
                $this->ensureRoomState($roomId);
                $current = 22.0;
            }
            $current = (float) $current;
            $key = (string) ($device['device_key'] ?? '');
            if (in_array($key, $heaters, true)) {
                $target = null;
                foreach ($properties as $propertyKey => $propertyValue) {
                    if (strtolower(str_replace('_', '', (string) $propertyKey)) === 'targettemperature' && is_numeric($propertyValue)) {
                        $target = (float) $propertyValue;
                    }
                }
                $target ??= 22.0;
                $step = 0.08 * $minutes;
                $next = $current < $target ? min($target, $current + $step) : max($target, $current - $step);
            } else {
                // lights and electronics add a small amount of heat
                $next = $current + 0.01 * $minutes;
                if ($next > 32) {
                    $next = 32.0;
                }
            }
            $this->db->prepare('UPDATE room_states SET temperature = ?, updated_at = NOW() WHERE room_id = ?')
                ->execute([round($next, 2), $roomId]);
        }
    }

    private function accrueEnergy(int $homeId, int $simulatedSeconds, int $elapsedSeconds): float
    {
        $stmt = $this->db->prepare('SELECT electricity_tariff FROM homes WHERE id = ? LIMIT 1');
        $stmt->execute([$homeId]);
        $tariff = Format::float($stmt->fetchColumn() ?: 0.25, 0.25);
        $devices = $this->db->prepare(
            'SELECT d.id, d.power_watts FROM devices d JOIN rooms r ON r.id = d.room_id
              WHERE r.home_id = ? AND d.is_on = 1 AND d.power_watts > 0'
        );
        $devices->execute([$homeId]);
        $sessionId = $this->liveSessionId($homeId);
        $insert = $this->db->prepare(
            'INSERT INTO energy_readings (session_id, device_id, simulated_seconds, energy_kwh, estimated_cost, source)
             VALUES (?, ?, ?, ?, ?, \'SIMULATED\')'
        );
        $total = 0.0;
        foreach ($devices->fetchAll() as $device) {
            $kwh = (float) $device['power_watts'] * ($elapsedSeconds / 3600) / 1000;
            if ($kwh <= 0) {
                continue;
            }
            $insert->execute([$sessionId, $device['id'], $simulatedSeconds, $kwh, $kwh * $tariff]);
            $total += $kwh;
        }
        return $total;
    }

    private function formatState(int $homeId): array
    {
        $this->ensureHomeState($homeId);
        $stmt = $this->db->prepare('SELECT * FROM home_states WHERE home_id = ? LIMIT 1');
        $stmt->execute([$homeId]);
        $row = $stmt->fetch() ?: [];
        $roomService = new RoomService($this->db);
        $roomStmt = $this->db->prepare('SELECT id, initial_temperature, initial_humidity FROM rooms WHERE home_id = ? ORDER BY id ASC');
        $roomStmt->execute([$homeId]);
        $rooms = [];
        foreach ($roomStmt->fetchAll() as $room) {
            $state = $roomService->stateRow((int) $room['id'], $room);
            $rooms[] = RoomService::formatState($state);
        }
        return [
            'homeId' => $homeId,
            'running' => Format::bool($row['simulation_running'] ?? 0),
            'speedMultiplier' => Format::float($row['speed_multiplier'] ?? null, 1.0),
            'simulatedSeconds' => Format::int($row['simulated_seconds'] ?? 0),
            'simClockMinutes' => Format::int($row['sim_clock_minutes'] ?? 480),
            'lastTick' => Format::date($row['last_tick'] ?? null),
            'activeScenario' => ($row['active_scenario'] ?? null) === null ? null : (string) $row['active_scenario'],
            'rooms' => $rooms,
        ];
    }

    public static function formatEventRow(array $row): array
    {
        return [
            'id' => Format::int($row['id'] ?? 0),
            'sessionId' => Format::int($row['session_id'] ?? 0),
            'deviceId' => ($row['device_id'] ?? null) === null ? null : (int) $row['device_id'],
            'ruleId' => ($row['rule_id'] ?? null) === null ? null : (int) $row['rule_id'],
            'eventType' => (string) ($row['event_type'] ?? ''),
            'description' => (string) ($row['description'] ?? ''),
            'eventData' => Format::json($row['event_data'] ?? null),
            'simulatedSeconds' => Format::int($row['simulated_seconds'] ?? 0),
            'createdAt' => Format::date($row['created_at'] ?? null),
        ];
    }
}
