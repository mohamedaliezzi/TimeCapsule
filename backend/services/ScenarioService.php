<?php

final class ScenarioService extends BaseService
{
    private const DEFINITIONS = [
        [
            'key' => 'HOME',
            'name' => 'Home',
            'description' => 'Welcome home: lights on, entertainment ready and a comfortable climate.',
            'icon' => 'home',
            'accent' => '#22d3ee',
            'actions' => ['Turn on living room lights', 'Turn on the TV', 'Set climate to 22°C', 'Mark rooms occupied'],
        ],
        [
            'key' => 'AWAY',
            'name' => 'Away',
            'description' => 'Switch off non-essential devices and leave the home in secure mode.',
            'icon' => 'log-out',
            'accent' => '#8b5cf6',
            'actions' => ['Switch off lights', 'Switch off entertainment', 'Mark rooms empty', 'Log security event'],
        ],
        [
            'key' => 'NIGHT',
            'name' => 'Night',
            'description' => 'Dim the lights, close the blinds and prepare the home for sleep.',
            'icon' => 'moon',
            'accent' => '#6366f1',
            'actions' => ['Dim lights to 15%', 'Turn off the TV', 'Close blinds', 'Keep climate comfortable'],
        ],
        [
            'key' => 'ENERGY_SAVING',
            'name' => 'Energy Saving',
            'description' => 'Cut high-power loads and reduce brightness to lower today’s consumption.',
            'icon' => 'leaf',
            'accent' => '#10b981',
            'actions' => ['Turn off AC and heater', 'Turn off entertainment', 'Dim lights to 50%', 'Log energy event'],
        ],
        [
            'key' => 'VACATION',
            'name' => 'Vacation',
            'description' => 'Maximum savings and security while you are away for an extended period.',
            'icon' => 'plane',
            'accent' => '#f59e0b',
            'actions' => ['Turn off all non-essential devices', 'Keep refrigeration running', 'Mark home empty', 'Log security event'],
        ],
    ];

    public function definitions(): array
    {
        return self::DEFINITIONS;
    }

    public function apply(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $key = Validator::oneOf($data['scenario'] ?? null, array_column(self::DEFINITIONS, 'key'), 'scenario');
        $definition = null;
        foreach (self::DEFINITIONS as $item) {
            if ($item['key'] === $key) {
                $definition = $item;
                break;
            }
        }
        $devices = $this->devicesByKey($homeId);
        $affected = 0;
        $severity = 'INFO';
        $type = 'SCENARIO';
        $occupied = true;

        switch ($key) {
            case 'HOME':
                foreach (['bulb', 'rgb_light', 'dimmer', 'tv', 'smart_tv', 'ac', 'thermostat'] as $deviceKey) {
                    foreach ($devices[$deviceKey] ?? [] as $device) {
                        $props = $deviceKey === 'ac' || $deviceKey === 'thermostat'
                            ? ['targetTemperature' => 22, 'mode' => 'COOL']
                            : ($deviceKey === 'rgb_light' ? ['brightness' => 80, 'color' => '#22d3ee'] : ['brightness' => 80]);
                        $affected += $this->setDevice($device, true, $props, $homeId) ? 1 : 0;
                    }
                }
                break;

            case 'AWAY':
                foreach ($devices as $deviceKey => $list) {
                    if (in_array($deviceKey, ['refrigerator', 'energy_meter', 'temp_sensor', 'humidity_sensor', 'motion_sensor', 'door_sensor', 'camera', 'smart_lock'], true)) {
                        continue;
                    }
                    foreach ($list as $device) {
                        $affected += $this->setDevice($device, false, [], $homeId) ? 1 : 0;
                    }
                }
                $occupied = false;
                $severity = 'WARNING';
                break;

            case 'NIGHT':
                foreach ($devices as $deviceKey => $list) {
                    if (in_array($deviceKey, ['tv', 'smart_tv', 'computer', 'refrigerator', 'ac', 'heater', 'thermostat', 'energy_meter'], true)) {
                        foreach ($list as $device) {
                            $affected += $this->setDevice($device, false, [], $homeId) ? 1 : 0;
                        }
                    } elseif (in_array($deviceKey, ['bulb', 'rgb_light', 'dimmer'], true)) {
                        foreach ($list as $device) {
                            $affected += $this->setDevice($device, true, ['brightness' => 15, 'color' => '#f59e0b'], $homeId) ? 1 : 0;
                        }
                    } elseif ($deviceKey === 'blinds') {
                        foreach ($list as $device) {
                            $affected += $this->setDevice($device, true, ['position' => 0, 'closed' => true], $homeId) ? 1 : 0;
                        }
                    }
                }
                break;

            case 'ENERGY_SAVING':
                foreach ($devices as $deviceKey => $list) {
                    if (in_array($deviceKey, ['ac', 'heater', 'thermostat', 'tv', 'smart_tv', 'computer', 'smart_plug', 'fan'], true)) {
                        foreach ($list as $device) {
                            $affected += $this->setDevice($device, false, [], $homeId) ? 1 : 0;
                        }
                    } elseif (in_array($deviceKey, ['bulb', 'rgb_light', 'dimmer'], true)) {
                        foreach ($list as $device) {
                            $affected += $this->setDevice($device, true, ['brightness' => 50], $homeId) ? 1 : 0;
                        }
                    }
                }
                $type = 'ENERGY';
                break;

            case 'VACATION':
                foreach ($devices as $deviceKey => $list) {
                    if (in_array($deviceKey, ['refrigerator', 'energy_meter', 'camera', 'smart_lock'], true)) {
                        continue;
                    }
                    foreach ($list as $device) {
                        $affected += $this->setDevice($device, false, [], $homeId) ? 1 : 0;
                    }
                }
                $occupied = false;
                $severity = 'WARNING';
                $type = 'SECURITY';
                break;
        }

        $this->ensureHomeState($homeId);
        $this->db->prepare('UPDATE home_states SET active_scenario = ?, last_tick = NOW() WHERE home_id = ?')
            ->execute([$key, $homeId]);
        $roomStmt = $this->db->prepare('SELECT id FROM rooms WHERE home_id = ?');
        $roomStmt->execute([$homeId]);
        foreach ($roomStmt->fetchAll() as $room) {
            $this->ensureRoomState((int) $room['id']);
            $this->db->prepare('UPDATE room_states SET occupied = ?, updated_at = NOW() WHERE room_id = ?')
                ->execute([$occupied ? 1 : 0, $room['id']]);
        }

        $this->activity()->log(
            $homeId,
            'Scenario "' . $definition['name'] . '" applied (' . $affected . ' devices changed)',
            $type,
            $severity,
            null,
            null,
            ['scenario' => $key, 'affectedDevices' => $affected],
            $userId
        );

        return [
            'scenario' => $key,
            'state' => (new SimulationService($this->db))->state($homeId, $userId),
            'affectedDevices' => $affected,
        ];
    }

    private function devicesByKey(int $homeId): array
    {
        $stmt = $this->db->prepare(
            'SELECT d.*, dt.device_key FROM devices d
              JOIN rooms r ON r.id = d.room_id
              LEFT JOIN device_types dt ON dt.id = d.device_type_id
             WHERE r.home_id = ? ORDER BY d.id ASC'
        );
        $stmt->execute([$homeId]);
        $grouped = [];
        foreach ($stmt->fetchAll() as $device) {
            $key = $device['device_key'] ?? 'other';
            $grouped[$key][] = $device;
        }
        return $grouped;
    }

    private function setDevice(array $device, bool $on, array $properties, int $homeId): bool
    {
        $existingProperties = Json::objectValue($device['properties'] ?? null, []);
        if (is_object($existingProperties)) {
            $existingProperties = (array) $existingProperties;
        }
        $merged = array_merge($existingProperties, $properties);
        $changed = Format::bool($device['is_on']) !== $on || $merged !== $existingProperties;
        if (!$changed) {
            return false;
        }
        $stmt = $this->db->prepare('UPDATE devices SET is_on = ?, properties = ? WHERE id = ?');
        $stmt->execute([
            $on ? 1 : 0,
            json_encode($merged ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $device['id'],
        ]);
        $this->activity()->log(
            $homeId,
            $device['name'] . ($on ? ' turned on' : ' turned off') . ' by scenario',
            'DEVICE',
            $on ? 'SUCCESS' : 'INFO',
            (int) $device['id'],
            (int) $device['room_id'],
            ['scenario' => true],
            null
        );
        return true;
    }
}
