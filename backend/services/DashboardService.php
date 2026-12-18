<?php

final class DashboardService extends BaseService
{
    public function get(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $homeService = new HomeService($this->db);
        $roomService = new RoomService($this->db);
        $deviceService = new DeviceService($this->db);
        $energyService = new EnergyService($this->db);
        $activityService = new ActivityService($this->db);

        $rooms = $roomService->byHome($homeId, $userId);
        $devices = $deviceService->byHome($homeId, $userId);

        $homesStmt = $this->db->prepare('SELECT COUNT(*) FROM homes WHERE user_id = ?');
        $homesStmt->execute([$userId]);
        $activeDevices = 0;
        $currentWatts = 0.0;
        foreach ($devices as $device) {
            if ($device['isOn']) {
                $activeDevices++;
                $currentWatts += $device['powerWatts'];
            }
        }

        $temperatures = [];
        $humidities = [];
        foreach ($rooms as $room) {
            $temperatures[] = $room['state']['temperature'];
            $humidities[] = $room['state']['humidity'];
        }
        $avgTemp = $temperatures ? array_sum($temperatures) / count($temperatures) : 0.0;
        $avgHumidity = $humidities ? array_sum($humidities) / count($humidities) : 0.0;

        $rulesStmt = $this->db->prepare('SELECT COUNT(*) FROM automation_rules WHERE home_id = ? AND is_active = 1');
        $rulesStmt->execute([$homeId]);
        $energy = $energyService->summary($homeId, $userId, 'week');

        $statusLabels = ['LIGHTING', 'CLIMATE', 'ENTERTAINMENT', 'OTHER'];
        $statusCounts = array_fill_keys($statusLabels, 0);
        foreach ($devices as $device) {
            $category = strtoupper((string) $device['category']);
            $label = in_array($category, $statusLabels, true) ? $category : 'OTHER';
            $statusCounts[$label] += $device['isOn'] ? 1 : 0;
        }

        $simulation = (new SimulationService($this->db))->state($homeId, $userId);

        return [
            'stats' => [
                'homes' => (int) $homesStmt->fetchColumn(),
                'rooms' => count($rooms),
                'devices' => count($devices),
                'activeDevices' => $activeDevices,
                'currentWatts' => round($currentWatts, 2),
                'energyTodayKwh' => $energy['todayKwh'],
                'avgTemperature' => round($avgTemp, 2),
                'humidity' => round($avgHumidity, 2),
                'activeRules' => (int) $rulesStmt->fetchColumn(),
            ],
            'rooms' => $rooms,
            'devices' => $devices,
            'recentActivities' => $activityService->list($homeId, $userId, 8),
            'energySeries' => array_map(static fn(array $point) => [
                'label' => $point['label'],
                'kwh' => $point['kwh'],
            ], $energy['series']),
            'deviceStatus' => array_map(static fn(string $label) => [
                'label' => $label,
                'value' => $statusCounts[$label],
            ], $statusLabels),
            'scenario' => $simulation['activeScenario'],
            'simulationRunning' => $simulation['running'],
            'simClockMinutes' => $simulation['simClockMinutes'],
        ];
    }
}
