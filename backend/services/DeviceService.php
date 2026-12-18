<?php

final class DeviceService extends BaseService
{
    public function types(): array
    {
        $rows = $this->db->query('SELECT * FROM device_types ORDER BY id ASC')->fetchAll();
        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'category' => (string) $row['category'],
                'defaultPowerWatts' => Format::float($row['default_power_watts'] ?? null),
                'description' => $row['description'] ?? null,
                'deviceKey' => $row['device_key'] ?? null,
            ];
        }, $rows);
    }

    public function byHome(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $stmt = $this->db->prepare(
            'SELECT d.*, dt.device_key, dt.category, dt.name AS device_type_name
               FROM devices d
               JOIN rooms r ON r.id = d.room_id
               JOIN device_types dt ON dt.id = d.device_type_id
              WHERE r.home_id = ? ORDER BY d.id ASC'
        );
        $stmt->execute([$homeId]);
        return array_map([$this, 'formatDeviceRow'], $stmt->fetchAll());
    }

    public function byRoom(int $roomId, int $userId): array
    {
        $this->findRoom($roomId, $userId);
        $stmt = $this->db->prepare(
            'SELECT d.*, dt.device_key, dt.category, dt.name AS device_type_name
               FROM devices d JOIN device_types dt ON dt.id = d.device_type_id
              WHERE d.room_id = ? ORDER BY d.id ASC'
        );
        $stmt->execute([$roomId]);
        return array_map([$this, 'formatDeviceRow'], $stmt->fetchAll());
    }

    public function find(int $deviceId, int $userId): array
    {
        $device = $this->findDevice($deviceId, $userId);
        $stmt = $this->db->prepare('SELECT device_key, category, name AS device_type_name FROM device_types WHERE id = ? LIMIT 1');
        $stmt->execute([$device['device_type_id']]);
        $type = $stmt->fetch() ?: [];
        return $this->formatDeviceRow(array_merge($device, $type));
    }

    public function create(int $roomId, int $userId, array $data): array
    {
        $room = $this->findRoom($roomId, $userId);
        $name = Validator::string($data, 'name', true, 100);
        $typeId = null;
        if (!empty($data['deviceKey'])) {
            $key = Validator::string($data, 'deviceKey', true, 50);
            $stmt = $this->db->prepare('SELECT * FROM device_types WHERE device_key = ? LIMIT 1');
            $stmt->execute([$key]);
            $type = $stmt->fetch();
            if (!$type) {
                throw new ValidationException('Validation failed', ['deviceKey' => 'Unknown device key: ' . $key]);
            }
            $typeId = (int) $type['id'];
        } elseif (isset($data['deviceTypeId']) || isset($data['device_type_id'])) {
            $typeId = Validator::int($data['deviceTypeId'] ?? $data['device_type_id'], 'deviceTypeId');
            $stmt = $this->db->prepare('SELECT * FROM device_types WHERE id = ? LIMIT 1');
            $stmt->execute([$typeId]);
            $type = $stmt->fetch();
            if (!$type) {
                throw new ValidationException('Validation failed', ['deviceTypeId' => 'Unknown device type']);
            }
        } else {
            throw new ValidationException('Validation failed', ['deviceKey' => 'deviceKey or deviceTypeId is required']);
        }

        $power = Validator::float($data['powerWatts'] ?? $data['power_watts'] ?? $type['default_power_watts'], 'powerWatts', 0.0);
        $isOn = Validator::bool($data['isOn'] ?? $data['is_on'] ?? false, 'isOn', false) ?? false;
        $properties = $data['properties'] ?? new stdClass();
        if (!is_array($properties) && !is_object($properties)) {
            throw new ValidationException('Validation failed', ['properties' => 'Must be an object']);
        }
        $x = Validator::float($data['positionX'] ?? $data['position_x'] ?? 0, 'positionX');
        $y = Validator::float($data['positionY'] ?? $data['position_y'] ?? 0, 'positionY');
        $z = Validator::float($data['positionZ'] ?? $data['position_z'] ?? 0, 'positionZ');

        $stmt = $this->db->prepare(
            'INSERT INTO devices (room_id, device_type_id, name, power_watts, is_on, properties, position_x, position_y, position_z)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $roomId, $typeId, $name, $power, $isOn ? 1 : 0,
            json_encode($properties, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $x, $y, $z,
        ]);
        $deviceId = (int) $this->db->lastInsertId();
        $this->activity()->log(
            (int) $room['home_id'],
            'Device "' . $name . '" added to ' . $room['name'],
            'DEVICE',
            'SUCCESS',
            $deviceId,
            $roomId,
            ['deviceId' => $deviceId, 'isOn' => $isOn],
            $userId
        );
        return $this->find($deviceId, $userId);
    }

    public function update(int $deviceId, int $userId, array $data): array
    {
        $this->findDevice($deviceId, $userId);
        $fields = [];
        $params = [];
        $map = [
            'name' => ['name', 'string'],
            'powerWatts' => ['power_watts', 'float'],
            'power_watts' => ['power_watts', 'float'],
            'isOn' => ['is_on', 'bool'],
            'is_on' => ['is_on', 'bool'],
            'positionX' => ['position_x', 'float'],
            'position_x' => ['position_x', 'float'],
            'positionY' => ['position_y', 'float'],
            'position_y' => ['position_y', 'float'],
            'positionZ' => ['position_z', 'float'],
            'position_z' => ['position_z', 'float'],
        ];
        foreach ($map as $key => [$column, $type]) {
            if (!array_key_exists($key, $data)) {
                continue;
            }
            if ($type === 'string') {
                $value = Validator::string($data, $key, true, 100);
            } elseif ($type === 'bool') {
                $value = Validator::bool($data[$key], $key, false);
                $value = $value === null ? null : ($value ? 1 : 0);
            } else {
                $value = Validator::float($data[$key], $key, 0.0);
            }
            if ($value === null) {
                continue;
            }
            $fields[] = $column . ' = ?';
            $params[] = $value;
        }
        if (array_key_exists('properties', $data)) {
            $props = $data['properties'];
            if ($props === null) {
                $props = new stdClass();
            }
            if (!is_array($props) && !is_object($props)) {
                throw new ValidationException('Validation failed', ['properties' => 'Must be an object']);
            }
            $fields[] = 'properties = ?';
            $params[] = json_encode($props, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        if ($fields) {
            $params[] = $deviceId;
            $stmt = $this->db->prepare('UPDATE devices SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);
        }
        return $this->find($deviceId, $userId);
    }

    public function control(int $deviceId, int $userId, array $data): array
    {
        $device = $this->findDevice($deviceId, $userId);
        $fields = [];
        $params = [];
        $isOn = null;
        if (array_key_exists('isOn', $data) || array_key_exists('is_on', $data)) {
            $isOn = Validator::bool($data['isOn'] ?? $data['is_on'], 'isOn', false);
            if ($isOn !== null) {
                $fields[] = 'is_on = ?';
                $params[] = $isOn ? 1 : 0;
            }
        }
        $properties = null;
        if (array_key_exists('properties', $data)) {
            $properties = $data['properties'];
            if (!is_array($properties) && !is_object($properties)) {
                throw new ValidationException('Validation failed', ['properties' => 'Must be an object']);
            }
            $existing = Json::objectValue($device['properties'] ?? null, []);
            if (is_object($existing)) {
                $existing = (array) $existing;
            }
            $merged = array_merge($existing, is_object($properties) ? (array) $properties : $properties);
            $fields[] = 'properties = ?';
            $params[] = json_encode($merged ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        if ($fields) {
            $params[] = $deviceId;
            $stmt = $this->db->prepare('UPDATE devices SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);
        }

        $effectiveOn = $isOn ?? Format::bool($device['is_on']);
        if ($effectiveOn && isset($data['seconds']) && is_numeric($data['seconds']) && (float) $data['seconds'] > 0) {
            $seconds = (float) $data['seconds'];
            $kwh = (float) $device['power_watts'] * ($seconds / 3600) / 1000;
            $sessionId = $this->liveSessionId((int) $device['home_id']);
            $stmt = $this->db->prepare(
                'INSERT INTO energy_readings (session_id, device_id, simulated_seconds, energy_kwh, estimated_cost, source)
                 VALUES (?, ?, ?, ?, ?, \'SIMULATED\')'
            );
            $stmt->execute([
                $sessionId, $deviceId, 0, $kwh,
                $kwh * (float) ($device['electricity_tariff'] ?? 0.25),
            ]);
        }

        $this->activity()->log(
            (int) $device['home_id'],
            $device['name'] . ($effectiveOn ? ' turned on' : ' turned off'),
            'DEVICE',
            $effectiveOn ? 'SUCCESS' : 'INFO',
            $deviceId,
            (int) $device['room_id'],
            ['isOn' => $effectiveOn, 'properties' => $properties],
            $userId
        );
        return $this->find($deviceId, $userId);
    }

    public function delete(int $deviceId, int $userId): array
    {
        $device = $this->findDevice($deviceId, $userId);
        $stmt = $this->db->prepare('DELETE FROM devices WHERE id = ?');
        $stmt->execute([$deviceId]);
        return ['deleted' => true, 'id' => (int) $device['id']];
    }

    private function formatDeviceRow(array $row): array
    {
        $deviceId = (int) $row['id'];
        $last = $this->db->prepare('SELECT MAX(created_at) FROM activities WHERE device_id = ?');
        $last->execute([$deviceId]);
        $today = $this->db->prepare(
            'SELECT COALESCE(SUM(energy_kwh), 0) FROM energy_readings
              WHERE device_id = ? AND created_at >= CURDATE()'
        );
        $today->execute([$deviceId]);
        return [
            'id' => $deviceId,
            'roomId' => Format::int($row['room_id'] ?? null),
            'homeId' => Format::int($row['home_id'] ?? null),
            'name' => (string) $row['name'],
            'powerWatts' => Format::float($row['power_watts'] ?? null),
            'isOn' => Format::bool($row['is_on'] ?? 0),
            'properties' => Format::json($row['properties'] ?? null),
            'positionX' => Format::float($row['position_x'] ?? null),
            'positionY' => Format::float($row['position_y'] ?? null),
            'positionZ' => Format::float($row['position_z'] ?? null),
            'createdAt' => Format::date($row['created_at'] ?? null),
            'deviceKey' => $row['device_key'] ?? null,
            'category' => (string) ($row['category'] ?? 'OTHER'),
            'deviceTypeName' => (string) ($row['device_type_name'] ?? 'Device'),
            'lastActivity' => Format::date($last->fetchColumn() ?: null),
            'energyTodayKwh' => Format::float($today->fetchColumn() ?: 0),
        ];
    }
}
