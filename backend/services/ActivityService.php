<?php

final class ActivityService extends BaseService
{
    private const TYPES = ['DEVICE', 'AUTOMATION', 'ENERGY', 'SECURITY', 'ENVIRONMENT', 'SCENARIO', 'SYSTEM'];
    private const SEVERITIES = ['INFO', 'SUCCESS', 'WARNING', 'CRITICAL'];

    public function log(
        int $homeId,
        string $message,
        string $type = 'SYSTEM',
        string $severity = 'INFO',
        ?int $deviceId = null,
        ?int $roomId = null,
        array $meta = [],
        ?int $userId = null
    ): array {
        $type = in_array($type, self::TYPES, true) ? $type : 'SYSTEM';
        $severity = in_array($severity, self::SEVERITIES, true) ? $severity : 'INFO';
        $stmt = $this->db->prepare(
            'INSERT INTO activities (user_id, home_id, device_id, room_id, type, severity, message, meta, is_read)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)'
        );
        $stmt->execute([
            $userId, $homeId, $deviceId, $roomId, $type, $severity,
            function_exists('mb_substr') ? mb_substr($message, 0, 500) : substr($message, 0, 500),
            json_encode($meta ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);
        return $this->find((int) $this->db->lastInsertId(), $userId ?? 0, true);
    }

    public function list(int $homeId, int $userId, int $limit = 100, ?string $type = null, bool $unreadFirst = false): array
    {
        $this->findHome($homeId, $userId);
        $limit = max(1, min(500, $limit));
        $sql = 'SELECT * FROM activities WHERE home_id = ?';
        $params = [$homeId];
        if ($type && in_array($type, self::TYPES, true)) {
            $sql .= ' AND type = ?';
            $params[] = $type;
        }
        $sql .= $unreadFirst ? ' ORDER BY is_read ASC, created_at DESC, id DESC' : ' ORDER BY created_at DESC, id DESC';
        $sql .= ' LIMIT ' . $limit;
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return array_map([self::class, 'format'], $stmt->fetchAll());
    }

    public function find(int $activityId, int $userId, bool $system = false): array
    {
        $sql = 'SELECT a.* FROM activities a';
        if (!$system) {
            $sql .= ' JOIN homes h ON h.id = a.home_id AND h.user_id = ?';
        }
        $sql .= ' WHERE a.id = ? LIMIT 1';
        $stmt = $this->db->prepare($sql);
        $stmt->execute($system ? [$activityId] : [$userId, $activityId]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new NotFoundException('Activity not found');
        }
        return self::format($row);
    }

    public function markRead(int $activityId, int $userId): array
    {
        $activity = $this->find($activityId, $userId);
        $stmt = $this->db->prepare('UPDATE activities SET is_read = 1 WHERE id = ?');
        $stmt->execute([$activityId]);
        $activity['isRead'] = true;
        return $activity;
    }

    public function markAllRead(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $stmt = $this->db->prepare('UPDATE activities SET is_read = 1 WHERE home_id = ? AND is_read = 0');
        $stmt->execute([$homeId]);
        return ['updated' => $stmt->rowCount()];
    }

    public static function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'homeId' => (int) $row['home_id'],
            'deviceId' => $row['device_id'] === null ? null : (int) $row['device_id'],
            'roomId' => $row['room_id'] === null ? null : (int) $row['room_id'],
            'type' => (string) $row['type'],
            'severity' => (string) $row['severity'],
            'message' => (string) $row['message'],
            'meta' => Format::json($row['meta'] ?? null),
            'isRead' => Format::bool($row['is_read'] ?? 0),
            'createdAt' => Format::date($row['created_at'] ?? null),
        ];
    }
}
