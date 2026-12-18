<?php

final class HomeService extends BaseService
{
    public function all(int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT h.*, hs.active_scenario,
                    (SELECT COUNT(*) FROM rooms r WHERE r.home_id = h.id) AS room_count,
                    (SELECT COUNT(*) FROM devices d JOIN rooms r ON r.id = d.room_id WHERE r.home_id = h.id) AS device_count
               FROM homes h LEFT JOIN home_states hs ON hs.home_id = h.id
              WHERE h.user_id = ? ORDER BY h.created_at DESC, h.id DESC'
        );
        $stmt->execute([$userId]);
        return array_map([self::class, 'format'], $stmt->fetchAll());
    }

    public function find(int $homeId, int $userId): array
    {
        $home = $this->findHome($homeId, $userId);
        $this->ensureHomeState($homeId);
        $counts = $this->db->prepare(
            'SELECT
                (SELECT COUNT(*) FROM rooms WHERE home_id = ?) AS room_count,
                (SELECT COUNT(*) FROM devices d JOIN rooms r ON r.id = d.room_id WHERE r.home_id = ?) AS device_count'
        );
        $counts->execute([$homeId, $homeId]);
        $row = array_merge($home, $counts->fetch() ?: [], ['active_scenario' => $this->homeState($homeId)['active_scenario'] ?? null]);
        return self::format($row);
    }

    public function create(int $userId, array $data): array
    {
        $name = Validator::string($data, 'name', true, 100);
        $address = Validator::string($data, 'address', false, 255);
        $tariff = Validator::float($data['electricityTariff'] ?? $data['electricity_tariff'] ?? 0.25, 'electricityTariff', 0.0);
        $currency = Validator::string($data, 'currencyCode', false, 3);
        $currency = $currency ? strtoupper($currency) : 'TND';

        $stmt = $this->db->prepare(
            'INSERT INTO homes (user_id, name, address, electricity_tariff, currency_code) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$userId, $name, $address, $tariff, $currency]);
        $homeId = (int) $this->db->lastInsertId();
        $this->ensureHomeState($homeId);
        $this->activity()->log($homeId, 'Home "' . $name . '" created', 'SYSTEM', 'SUCCESS', null, null, ['homeId' => $homeId], $userId);
        return $this->find($homeId, $userId);
    }

    public function update(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $fields = [];
        $params = [];
        $map = [
            'name' => ['name', 'string', 100],
            'address' => ['address', 'string', 255],
            'electricityTariff' => ['electricity_tariff', 'float', null],
            'electricity_tariff' => ['electricity_tariff', 'float', null],
            'currencyCode' => ['currency_code', 'string', 3],
            'currency_code' => ['currency_code', 'string', 3],
        ];
        foreach ($map as $key => [$column, $type, $limit]) {
            if (!array_key_exists($key, $data)) {
                continue;
            }
            if ($type === 'string') {
                $value = Validator::string($data, $key, $key === 'name', $limit ?? 255);
                if ($key === 'name' && ($value === null || $value === '')) {
                    throw new ValidationException('Validation failed', ['name' => 'Home name is required']);
                }
                if (in_array($key, ['currencyCode', 'currency_code'], true) && $value !== null) {
                    $value = strtoupper($value);
                }
            } else {
                $value = Validator::float($data[$key], $key, 0.0, false);
            }
            if ($value === null) {
                continue;
            }
            $fields[] = $column . ' = ?';
            $params[] = $value;
        }
        if ($fields) {
            $params[] = $homeId;
            $stmt = $this->db->prepare('UPDATE homes SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);
        }
        return $this->find($homeId, $userId);
    }

    public function delete(int $homeId, int $userId): array
    {
        $home = $this->findHome($homeId, $userId);
        $stmt = $this->db->prepare('DELETE FROM homes WHERE id = ? AND user_id = ?');
        $stmt->execute([$homeId, $userId]);
        return ['deleted' => true, 'id' => (int) $home['id']];
    }

    public static function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'home_id' => (int) $row['id'],
            'userId' => Format::int($row['user_id'] ?? null),
            'name' => (string) $row['name'],
            'address' => $row['address'] ?? null,
            'electricityTariff' => Format::float($row['electricity_tariff'] ?? null, 0.25),
            'currencyCode' => (string) ($row['currency_code'] ?? 'TND'),
            'createdAt' => Format::date($row['created_at'] ?? null),
            'roomCount' => Format::int($row['room_count'] ?? 0),
            'deviceCount' => Format::int($row['device_count'] ?? 0),
            'activeScenario' => ($row['active_scenario'] ?? null) === null ? null : (string) $row['active_scenario'],
        ];
    }
}
