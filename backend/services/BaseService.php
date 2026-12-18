<?php

abstract class BaseService
{
    protected PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::connect();
    }

    /** Owned home or 404. */
    protected function findHome(int $homeId, int $userId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM homes WHERE id = ? AND user_id = ? LIMIT 1');
        $stmt->execute([$homeId, $userId]);
        $home = $stmt->fetch();
        if (!$home) {
            throw new NotFoundException('Home not found');
        }
        return $home;
    }

    /** Owned room or 404. */
    protected function findRoom(int $roomId, int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT r.*, h.user_id AS owner_id, h.electricity_tariff, h.currency_code
               FROM rooms r JOIN homes h ON h.id = r.home_id
              WHERE r.id = ? AND h.user_id = ? LIMIT 1'
        );
        $stmt->execute([$roomId, $userId]);
        $room = $stmt->fetch();
        if (!$room) {
            throw new NotFoundException('Room not found');
        }
        return $room;
    }

    /** Owned device or 404. */
    protected function findDevice(int $deviceId, int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT d.*, r.home_id, h.user_id AS owner_id,
                    h.electricity_tariff, h.currency_code
               FROM devices d
               JOIN rooms r ON r.id = d.room_id
               JOIN homes h ON h.id = r.home_id
              WHERE d.id = ? AND h.user_id = ? LIMIT 1'
        );
        $stmt->execute([$deviceId, $userId]);
        $device = $stmt->fetch();
        if (!$device) {
            throw new NotFoundException('Device not found');
        }
        return $device;
    }

    /** Owned automation rule or 404. */
    protected function findRule(int $ruleId, int $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT ar.*, h.user_id AS owner_id
               FROM automation_rules ar JOIN homes h ON h.id = ar.home_id
              WHERE ar.id = ? AND h.user_id = ? LIMIT 1'
        );
        $stmt->execute([$ruleId, $userId]);
        $rule = $stmt->fetch();
        if (!$rule) {
            throw new NotFoundException('Automation rule not found');
        }
        return $rule;
    }

    protected function ensureHomeState(int $homeId): void
    {
        $stmt = $this->db->prepare('INSERT IGNORE INTO home_states (home_id) VALUES (?)');
        $stmt->execute([$homeId]);
    }

    protected function ensureRoomState(int $roomId, ?float $temperature = null, ?float $humidity = null): void
    {
        $stmt = $this->db->prepare(
            'INSERT IGNORE INTO room_states (room_id, temperature, humidity, lux)
             VALUES (?, ?, ?, 350.00)'
        );
        $stmt->execute([$roomId, $temperature ?? 22.0, $humidity ?? 50.0]);
    }

    /** A single live simulation session per home for ticks/events/control energy. */
    protected function liveSessionId(int $homeId): int
    {
        $this->ensureHomeState($homeId);
        $stmt = $this->db->prepare(
            "SELECT id FROM simulation_sessions
              WHERE home_id = ? AND name = 'Live Simulation' AND status IN ('RUNNING','PAUSED')
              ORDER BY id DESC LIMIT 1"
        );
        $stmt->execute([$homeId]);
        $id = $stmt->fetchColumn();
        if ($id) {
            return (int) $id;
        }
        $insert = $this->db->prepare(
            "INSERT INTO simulation_sessions (home_id, name, status, simulated_seconds, speed_multiplier, started_at)
             VALUES (?, 'Live Simulation', 'RUNNING', 0, 1.00, NOW())"
        );
        $insert->execute([$homeId]);
        return (int) $this->db->lastInsertId();
    }

    protected function activity(): ActivityService
    {
        return new ActivityService($this->db);
    }

    protected function homeState(int $homeId): array
    {
        $this->ensureHomeState($homeId);
        $stmt = $this->db->prepare('SELECT * FROM home_states WHERE home_id = ? LIMIT 1');
        $stmt->execute([$homeId]);
        return $stmt->fetch() ?: [];
    }
}
