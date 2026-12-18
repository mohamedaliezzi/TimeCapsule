<?php

final class RoomService extends BaseService
{
    private const ROOM_TYPES = ['LIVING_ROOM', 'BEDROOM', 'KITCHEN', 'BATHROOM', 'OFFICE', 'OUTDOOR', 'HALLWAY', 'OTHER'];

    public function byHome(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $stmt = $this->db->prepare(
            'SELECT r.*, (SELECT COUNT(*) FROM devices d WHERE d.room_id = r.id) AS device_count
               FROM rooms r WHERE r.home_id = ? ORDER BY r.id ASC'
        );
        $stmt->execute([$homeId]);
        $rows = $stmt->fetchAll();
        return array_map([$this, 'formatRoomRow'], $rows);
    }

    public function find(int $roomId, int $userId): array
    {
        return $this->formatRoomRow($this->findRoom($roomId, $userId));
    }

    public function create(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $name = Validator::string($data, 'name', true, 100);
        $type = Validator::oneOf($data['roomType'] ?? 'OTHER', self::ROOM_TYPES, 'roomType');
        $width = Validator::float($data['width'] ?? 4, 'width', 0.1);
        $depth = Validator::float($data['depth'] ?? 4, 'depth', 0.1);
        $x = Validator::float($data['positionX'] ?? $data['position_x'] ?? 0, 'positionX');
        $z = Validator::float($data['positionZ'] ?? $data['position_z'] ?? 0, 'positionZ');
        $temperature = Validator::float($data['temperature'] ?? 22, 'temperature');
        $humidity = Validator::float($data['humidity'] ?? 50, 'humidity', 0.0);

        $stmt = $this->db->prepare(
            'INSERT INTO rooms (home_id, name, room_type, width, depth, position_x, position_z, initial_temperature, initial_humidity)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$homeId, $name, $type, $width, $depth, $x, $z, $temperature, $humidity]);
        $roomId = (int) $this->db->lastInsertId();
        $this->ensureRoomState($roomId, $temperature, $humidity);
        $this->activity()->log($homeId, 'Room "' . $name . '" created', 'SYSTEM', 'SUCCESS', null, $roomId, ['roomId' => $roomId], $userId);
        return $this->find($roomId, $userId);
    }

    public function update(int $roomId, int $userId, array $data): array
    {
        $room = $this->findRoom($roomId, $userId);
        $fields = [];
        $params = [];
        $map = [
            'name' => ['name', 'string'],
            'roomType' => ['room_type', 'enum'],
            'room_type' => ['room_type', 'enum'],
            'width' => ['width', 'float'],
            'depth' => ['depth', 'float'],
            'positionX' => ['position_x', 'float'],
            'position_x' => ['position_x', 'float'],
            'positionZ' => ['position_z', 'float'],
            'position_z' => ['position_z', 'float'],
            'temperature' => ['initial_temperature', 'float'],
            'initialTemperature' => ['initial_temperature', 'float'],
            'humidity' => ['initial_humidity', 'float'],
            'initialHumidity' => ['initial_humidity', 'float'],
        ];
        foreach ($map as $key => [$column, $type]) {
            if (!array_key_exists($key, $data)) {
                continue;
            }
            if ($type === 'string') {
                $value = Validator::string($data, $key, true, 100);
            } elseif ($type === 'enum') {
                $value = Validator::oneOf($data[$key], self::ROOM_TYPES, $key);
            } else {
                $value = Validator::float($data[$key], $key, in_array($column, ['width', 'depth', 'initial_humidity'], true) ? 0.0 : null);
            }
            if ($value === null) {
                continue;
            }
            $fields[] = $column . ' = ?';
            $params[] = $value;
        }
        if ($fields) {
            $params[] = $roomId;
            $stmt = $this->db->prepare('UPDATE rooms SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);
        }
        return $this->find($roomId, $userId);
    }

    public function delete(int $roomId, int $userId): array
    {
        $this->findRoom($roomId, $userId);
        $stmt = $this->db->prepare('DELETE FROM rooms WHERE id = ?');
        $stmt->execute([$roomId]);
        return ['deleted' => true, 'id' => $roomId];
    }

    public function setEnvironment(int $roomId, int $userId, array $data): array
    {
        $room = $this->findRoom($roomId, $userId);
        $this->ensureRoomState($roomId, (float) $room['initial_temperature'], (float) $room['initial_humidity']);
        $fields = [];
        $params = [];
        foreach (['temperature' => 'temperature', 'humidity' => 'humidity', 'lux' => 'lux'] as $key => $column) {
            if (array_key_exists($key, $data)) {
                $fields[] = $column . ' = ?';
                $params[] = Validator::float($data[$key], $key, 0.0);
            }
        }
        foreach (['motion' => 'motion', 'occupied' => 'occupied', 'doorOpen' => 'door_open', 'door_open' => 'door_open'] as $key => $column) {
            if (array_key_exists($key, $data)) {
                $value = Validator::bool($data[$key], $key, false);
                if ($value === null) {
                    continue;
                }
                $fields[] = $column . ' = ?';
                $params[] = $value ? 1 : 0;
                if ($key === 'motion') {
                    $homeState = $this->homeState((int) $room['home_id']);
                    $until = Format::int($homeState['simulated_seconds'] ?? 0) + 300;
                    $fields[] = 'motion_until = ?';
                    $params[] = $value ? $until : 0;
                }
            }
        }
        if ($fields) {
            $fields[] = 'updated_at = NOW()';
            $params[] = $roomId;
            $stmt = $this->db->prepare('UPDATE room_states SET ' . implode(', ', $fields) . ' WHERE room_id = ?');
            $stmt->execute($params);
        }
        $state = $this->stateRow($roomId, $room);
        $this->activity()->log(
            (int) $room['home_id'],
            'Environment updated in ' . $room['name'],
            'ENVIRONMENT',
            'INFO',
            null,
            $roomId,
            ['state' => self::formatState($state)],
            $userId
        );
        return self::formatState($state);
    }

    public function stateRow(int $roomId, ?array $room = null): array
    {
        if ($room === null) {
            $stmt = $this->db->prepare('SELECT r.*, h.id AS hid FROM rooms r JOIN homes h ON h.id = r.home_id WHERE r.id = ? LIMIT 1');
            $stmt->execute([$roomId]);
            $room = $stmt->fetch() ?: [];
        }
        $this->ensureRoomState($roomId, (float) ($room['initial_temperature'] ?? 22), (float) ($room['initial_humidity'] ?? 50));
        $stmt = $this->db->prepare('SELECT * FROM room_states WHERE room_id = ? LIMIT 1');
        $stmt->execute([$roomId]);
        return $stmt->fetch() ?: [];
    }

    private function formatRoomRow(array $row): array
    {
        $roomId = (int) $row['id'];
        $state = $this->stateRow($roomId, $row);
        return [
            'id' => $roomId,
            'homeId' => (int) $row['home_id'],
            'name' => (string) $row['name'],
            'roomType' => (string) $row['room_type'],
            'width' => Format::float($row['width'] ?? null, 4.0),
            'depth' => Format::float($row['depth'] ?? null, 4.0),
            'positionX' => Format::float($row['position_x'] ?? null),
            'positionZ' => Format::float($row['position_z'] ?? null),
            'initialTemperature' => Format::float($row['initial_temperature'] ?? null, 22.0),
            'initialHumidity' => Format::float($row['initial_humidity'] ?? null, 50.0),
            'createdAt' => Format::date($row['created_at'] ?? null),
            'deviceCount' => Format::int($row['device_count'] ?? 0),
            'state' => self::formatState($state),
        ];
    }

    public static function formatState(array $row): array
    {
        $motion = Format::bool($row['motion'] ?? 0);
        return [
            'roomId' => Format::int($row['room_id'] ?? 0),
            'temperature' => Format::float($row['temperature'] ?? null, 22.0),
            'humidity' => Format::float($row['humidity'] ?? null, 50.0),
            'lux' => Format::float($row['lux'] ?? null, 350.0),
            'motion' => $motion,
            'occupied' => Format::bool($row['occupied'] ?? 0),
            'doorOpen' => Format::bool($row['door_open'] ?? 0),
            'motionSince' => $motion ? Format::date($row['updated_at'] ?? null) : null,
            'updatedAt' => Format::date($row['updated_at'] ?? null),
        ];
    }
}
