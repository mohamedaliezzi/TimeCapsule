<?php

final class EnergyService extends BaseService
{
    public function summary(int $homeId, int $userId, string $range = 'day'): array
    {
        $home = $this->findHome($homeId, $userId);
        $range = in_array($range, ['day', 'week', 'month'], true) ? $range : 'day';
        $tariff = Format::float($home['electricity_tariff'] ?? null, 0.25);
        $currency = (string) ($home['currency_code'] ?? 'TND');

        $wattsStmt = $this->db->prepare(
            'SELECT COALESCE(SUM(d.power_watts), 0) FROM devices d JOIN rooms r ON r.id = d.room_id
              WHERE r.home_id = ? AND d.is_on = 1'
        );
        $wattsStmt->execute([$homeId]);
        $currentWatts = Format::float($wattsStmt->fetchColumn() ?: 0);

        $dayStart = date('Y-m-d 00:00:00');
        $weekStart = date('Y-m-d 00:00:00', strtotime('-6 days'));
        $monthStart = date('Y-m-d 00:00:00', strtotime('-29 days'));

        $todayKwh = $this->sum($homeId, $dayStart);
        $weekKwh = $this->sum($homeId, $weekStart);
        $monthKwh = $this->sum($homeId, $monthStart);

        $byRoom = $this->breakdown($homeId, $monthStart, 'r.id', 'r.name');
        $byDevice = $this->breakdown($homeId, $monthStart, 'd.id', 'd.name');

        return [
            'currentWatts' => $currentWatts,
            'todayKwh' => $todayKwh,
            'weekKwh' => $weekKwh,
            'monthKwh' => $monthKwh,
            'estimatedCost' => round($monthKwh * $tariff, 6),
            'currencyCode' => $currency,
            'tariff' => $tariff,
            'byRoom' => array_map(fn(array $row) => [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'kwh' => Format::float($row['kwh'] ?? null),
                'cost' => round(Format::float($row['kwh'] ?? null) * $tariff, 6),
            ], $byRoom),
            'byDevice' => array_map(fn(array $row) => [
                'id' => (int) $row['id'],
                'name' => (string) $row['name'],
                'kwh' => Format::float($row['kwh'] ?? null),
                'cost' => round(Format::float($row['kwh'] ?? null) * $tariff, 6),
            ], $byDevice),
            'series' => $this->series($homeId, $range, $tariff),
            'recommendations' => $this->recommendations($byDevice, $currentWatts, $homeId),
        ];
    }

    public function seriesShort(int $homeId, int $userId, int $days = 7): array
    {
        $this->findHome($homeId, $userId);
        $start = date('Y-m-d 00:00:00', strtotime('-' . max(0, $days - 1) . ' days'));
        $rows = $this->rawSeries($homeId, $start, '%Y-%m-%d');
        $result = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $key = date('Y-m-d', strtotime('-' . $i . ' days'));
            $result[] = ['label' => date('M j', strtotime($key)), 'kwh' => round($rows[$key] ?? 0, 6)];
        }
        return $result;
    }

    private function sum(int $homeId, string $since): float
    {
        $stmt = $this->db->prepare(
            'SELECT COALESCE(SUM(er.energy_kwh), 0) FROM energy_readings er
              JOIN devices d ON d.id = er.device_id JOIN rooms r ON r.id = d.room_id
             WHERE r.home_id = ? AND er.created_at >= ?'
        );
        $stmt->execute([$homeId, $since]);
        return Format::float($stmt->fetchColumn() ?: 0);
    }

    private function breakdown(int $homeId, string $since, string $idColumn, string $nameColumn): array
    {
        $stmt = $this->db->prepare(
            "SELECT $idColumn AS id, $nameColumn AS name, COALESCE(SUM(er.energy_kwh), 0) AS kwh
               FROM energy_readings er
               JOIN devices d ON d.id = er.device_id
               JOIN rooms r ON r.id = d.room_id
              WHERE r.home_id = ? AND er.created_at >= ?
              GROUP BY $idColumn, $nameColumn
              ORDER BY kwh DESC"
        );
        $stmt->execute([$homeId, $since]);
        return $stmt->fetchAll();
    }

    private function series(int $homeId, string $range, float $tariff): array
    {
        if ($range === 'day') {
            $start = date('Y-m-d 00:00:00');
            $rows = $this->rawSeries($homeId, $start, '%Y-%m-%d %H:00:00');
            $result = [];
            for ($hour = 0; $hour < 24; $hour++) {
                $key = date('Y-m-d') . ' ' . str_pad((string) $hour, 2, '0', STR_PAD_LEFT) . ':00:00';
                $kwh = round($rows[$key] ?? 0, 6);
                $result[] = [
                    'label' => str_pad((string) $hour, 2, '0', STR_PAD_LEFT) . ':00',
                    'kwh' => $kwh,
                    'cost' => round($kwh * $tariff, 6),
                ];
            }
            return $result;
        }

        $days = $range === 'week' ? 7 : 30;
        $start = date('Y-m-d 00:00:00', strtotime('-' . ($days - 1) . ' days'));
        $rows = $this->rawSeries($homeId, $start, '%Y-%m-%d');
        $result = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $key = date('Y-m-d', strtotime('-' . $i . ' days'));
            $kwh = round($rows[$key] ?? 0, 6);
            $result[] = [
                'label' => date('m-d', strtotime($key)),
                'kwh' => $kwh,
                'cost' => round($kwh * $tariff, 6),
            ];
        }
        return $result;
    }

    private function rawSeries(int $homeId, string $since, string $format): array
    {
        $stmt = $this->db->prepare(
            "SELECT DATE_FORMAT(er.created_at, '$format') AS bucket, COALESCE(SUM(er.energy_kwh), 0) AS kwh
               FROM energy_readings er
               JOIN devices d ON d.id = er.device_id
               JOIN rooms r ON r.id = d.room_id
              WHERE r.home_id = ? AND er.created_at >= ?
              GROUP BY bucket"
        );
        $stmt->execute([$homeId, $since]);
        $rows = [];
        foreach ($stmt->fetchAll() as $row) {
            $rows[(string) $row['bucket']] = Format::float($row['kwh'] ?? null);
        }
        return $rows;
    }

    private function recommendations(array $byDevice, float $currentWatts, int $homeId): array
    {
        $recommendations = [];
        $top = $byDevice[0] ?? null;
        if ($top && Format::float($top['kwh'] ?? null) > 0) {
            $recommendations[] = [
                'title' => 'Optimize ' . $top['name'],
                'description' => 'This device is the largest consumer over the last 30 days (' .
                    round(Format::float($top['kwh']), 2) . ' kWh). Try reducing its active time or its power rating.',
                'impact' => 'HIGH',
            ];
        }
        if ($currentWatts >= 1000) {
            $recommendations[] = [
                'title' => 'Stagger high-power devices',
                'description' => 'Current demand is ' . round($currentWatts) .
                    ' W. Avoid running climate appliances and entertainment devices at the same time.',
                'impact' => 'MEDIUM',
            ];
        }
        $climate = $this->db->prepare(
            'SELECT COUNT(*) FROM devices d JOIN rooms r ON r.id = d.room_id
              JOIN device_types dt ON dt.id = d.device_type_id
             WHERE r.home_id = ? AND d.is_on = 1 AND dt.device_key IN (\'ac\',\'heater\',\'thermostat\')'
        );
        $climate->execute([$homeId]);
        if ((int) $climate->fetchColumn() > 0) {
            $recommendations[] = [
                'title' => 'Fine-tune climate setpoints',
                'description' => 'A 1°C adjustment to your AC or heater setpoint can noticeably reduce daily consumption.',
                'impact' => 'MEDIUM',
            ];
        }
        if (!$recommendations) {
            $recommendations[] = [
                'title' => 'Keep up the good work',
                'description' => 'No significant waste was detected in the last 30 days of readings.',
                'impact' => 'LOW',
            ];
        }
        return array_slice($recommendations, 0, 4);
    }
}
