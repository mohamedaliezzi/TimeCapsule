<?php

final class AutomationService extends BaseService
{
    private const OPERATORS = ['=', '!=', '>', '<', '>=', '<='];
    private const TARGET_TYPES = ['DEVICE', 'ENVIRONMENT', 'TIME'];
    private const ACTION_TYPES = ['TURN_ON', 'TURN_OFF', 'SET_VALUE'];
    private const COOLDOWN_SECONDS = 60;

    public function listRules(int $homeId, int $userId): array
    {
        $this->findHome($homeId, $userId);
        $stmt = $this->db->prepare('SELECT * FROM automation_rules WHERE home_id = ? ORDER BY id DESC');
        $stmt->execute([$homeId]);
        return array_map([$this, 'formatRule'], $stmt->fetchAll());
    }

    public function find(int $ruleId, int $userId): array
    {
        return $this->formatRule($this->findRule($ruleId, $userId));
    }

    public function create(int $homeId, int $userId, array $data): array
    {
        $this->findHome($homeId, $userId);
        $payload = $this->validate($data, $homeId, true);
        $stmt = $this->db->prepare(
            'INSERT INTO automation_rules (home_id, name, description, logical_operator, is_active)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $homeId, $payload['name'], $payload['description'],
            $payload['logicalOperator'], $payload['isActive'] ? 1 : 0,
        ]);
        $ruleId = (int) $this->db->lastInsertId();
        $this->writeChildren($ruleId, $payload);
        $this->activity()->log(
            $homeId,
            'Automation rule "' . $payload['name'] . '" created',
            'AUTOMATION',
            'SUCCESS',
            null,
            null,
            ['ruleId' => $ruleId],
            $userId
        );
        return $this->find($ruleId, $userId);
    }

    public function update(int $ruleId, int $userId, array $data): array
    {
        $existing = $this->findRule($ruleId, $userId);
        $homeId = (int) $existing['home_id'];
        $merged = [
            'name' => $data['name'] ?? $existing['name'],
            'description' => array_key_exists('description', $data) ? $data['description'] : $existing['description'],
            'logicalOperator' => $data['logicalOperator'] ?? $data['logical_operator'] ?? $existing['logical_operator'],
            'isActive' => array_key_exists('isActive', $data) ? $data['isActive'] : (bool) $existing['is_active'],
            'conditions' => $data['conditions'] ?? null,
            'actions' => $data['actions'] ?? null,
        ];
        if ($merged['conditions'] === null || $merged['actions'] === null) {
            $current = $this->formatRule($existing);
            $merged['conditions'] = $current['conditions'];
            $merged['actions'] = $current['actions'];
        }
        $payload = $this->validate($merged, $homeId, true);
        $stmt = $this->db->prepare(
            'UPDATE automation_rules SET name = ?, description = ?, logical_operator = ?, is_active = ? WHERE id = ?'
        );
        $stmt->execute([
            $payload['name'], $payload['description'], $payload['logicalOperator'],
            $payload['isActive'] ? 1 : 0, $ruleId,
        ]);
        $this->writeChildren($ruleId, $payload, true);
        $this->activity()->log(
            $homeId,
            'Automation rule "' . $payload['name'] . '" updated',
            'AUTOMATION',
            'INFO',
            null,
            null,
            ['ruleId' => $ruleId],
            $userId
        );
        return $this->find($ruleId, $userId);
    }

    public function toggle(int $ruleId, int $userId, array $data): array
    {
        $rule = $this->findRule($ruleId, $userId);
        $active = array_key_exists('isActive', $data) || array_key_exists('is_active', $data)
            ? Validator::bool($data['isActive'] ?? $data['is_active'], 'isActive', false)
            : !Format::bool($rule['is_active']);
        $stmt = $this->db->prepare('UPDATE automation_rules SET is_active = ? WHERE id = ?');
        $stmt->execute([$active ? 1 : 0, $ruleId]);
        $this->activity()->log(
            (int) $rule['home_id'],
            'Automation rule "' . $rule['name'] . '" ' . ($active ? 'enabled' : 'disabled'),
            'AUTOMATION',
            $active ? 'SUCCESS' : 'INFO',
            null,
            null,
            ['ruleId' => $ruleId, 'isActive' => $active],
            $userId
        );
        return $this->find($ruleId, $userId);
    }

    public function delete(int $ruleId, int $userId): array
    {
        $this->findRule($ruleId, $userId);
        $stmt = $this->db->prepare('DELETE FROM automation_rules WHERE id = ?');
        $stmt->execute([$ruleId]);
        return ['deleted' => true, 'id' => $ruleId];
    }

    public function executions(int $ruleId, int $userId, int $limit = 100): array
    {
        $this->findRule($ruleId, $userId);
        $limit = max(1, min(500, $limit));
        $stmt = $this->db->prepare(
            'SELECT * FROM rule_executions WHERE rule_id = ? ORDER BY created_at DESC, id DESC LIMIT ' . $limit
        );
        $stmt->execute([$ruleId]);
        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'ruleId' => (int) $row['rule_id'],
                'homeId' => (int) $row['home_id'],
                'fired' => Format::bool($row['fired']),
                'reason' => (string) $row['reason'],
                'conditions' => Format::json($row['conditions'] ?? null),
                'actions' => Format::json($row['actions'] ?? null),
                'createdAt' => Format::date($row['created_at'] ?? null),
            ];
        }, $stmt->fetchAll());
    }

    /**
     * Forced manual evaluation used by POST /automations/{id}/test.
     * A matched rule is really executed: actions are applied to the virtual
     * devices, the execution is logged and the activity feed is updated.
     */
    public function test(int $ruleId, int $userId): array
    {
        $rule = $this->findRule($ruleId, $userId);
        $homeId = (int) $rule['home_id'];
        $state = $this->buildState($homeId);
        [$matched, $reason, $evaluated] = $this->evaluateConditions($this->conditions($ruleId), $rule, $state);

        $actions = [];
        if ($matched) {
            $actions = $this->actions($ruleId);
            $this->applyActions($actions, $homeId);
        }
        $this->recordExecution($rule, $homeId, $matched, 'Manual test: ' . $reason, $evaluated, $actions);

        if ($matched) {
            // A manual test applies the actions but must not consume the
            // automatic false→true transition/cooldown of the engine.
            $stmt = $this->db->prepare(
                "UPDATE automation_rules
                    SET last_result = 'TEST_FIRED',
                        fire_count = COALESCE(fire_count, 0) + 1
                  WHERE id = ?"
            );
            $stmt->execute([$ruleId]);
        } else {
            $stmt = $this->db->prepare("UPDATE automation_rules SET last_result = 'TEST_NOT_FIRED' WHERE id = ?");
            $stmt->execute([$ruleId]);
        }

        $this->activity()->log(
            $homeId,
            'Automation "' . $rule['name'] . '" manually tested: ' . $reason,
            'AUTOMATION',
            $matched ? 'SUCCESS' : 'INFO',
            null,
            null,
            ['ruleId' => $ruleId, 'test' => true, 'fired' => $matched],
            $userId
        );

        return ['fired' => $matched, 'reason' => $reason, 'actionsApplied' => count($actions)];
    }

    /**
     * Evaluate every active rule for a home. Called by the simulation engine.
     * Returns the rules that fired.
     */
    public function evaluate(int $homeId, bool $force = false): array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM automation_rules WHERE home_id = ? AND is_active = 1 ORDER BY id ASC'
        );
        $stmt->execute([$homeId]);
        $rules = $stmt->fetchAll();
        if (!$rules) {
            return [];
        }
        $state = $this->buildState($homeId);
        $firedRules = [];
        foreach ($rules as $rule) {
            [$matched, $reason, $evaluated] = $this->evaluateConditions($this->conditions((int) $rule['id']), $rule, $state);
            $lastResult = strtoupper((string) ($rule['last_result'] ?? ''));
            $lastFired = $rule['last_fired_at'] ? strtotime((string) $rule['last_fired_at']) : 0;
            $transition = $lastResult !== 'FIRED';
            $cooldownOk = ($lastFired === false) || (time() - $lastFired) >= self::COOLDOWN_SECONDS;
            $shouldFire = $matched && ($force || ($transition && $cooldownOk));

            if ($shouldFire) {
                $actions = $this->actions((int) $rule['id']);
                $this->applyActions($actions, $homeId);
                $this->recordExecution($rule, $homeId, true, $reason, $evaluated, $actions);
                $update = $this->db->prepare(
                    'UPDATE automation_rules SET last_fired_at = NOW(), last_result = \'FIRED\',
                     fire_count = COALESCE(fire_count, 0) + 1 WHERE id = ?'
                );
                $update->execute([$rule['id']]);
                $this->activity()->log(
                    $homeId,
                    'Automation "' . $rule['name'] . '" fired: ' . $reason,
                    'AUTOMATION',
                    'SUCCESS',
                    null,
                    null,
                    ['ruleId' => (int) $rule['id'], 'reason' => $reason],
                    null
                );
                $firedRules[] = [
                    'ruleId' => (int) $rule['id'],
                    'name' => (string) $rule['name'],
                    'reason' => $reason,
                ];
                // The state snapshot is stale after actions; refresh it for later rules.
                $state = $this->buildState($homeId);
            } else {
                $resultLabel = !$matched ? 'NOT_FIRED' : ($transition ? 'COOLDOWN' : 'STILL_TRUE');
                $stmtResult = $this->db->prepare('UPDATE automation_rules SET last_result = ? WHERE id = ?');
                $stmtResult->execute([$resultLabel, $rule['id']]);
                $this->recordExecution($rule, $homeId, false, $reason, $evaluated, $this->actions((int) $rule['id']));
            }
        }
        return $firedRules;
    }

    /** Fresh state snapshot used by condition evaluation. */
    public function buildState(int $homeId): array
    {
        $rooms = [];
        $roomStmt = $this->db->prepare(
            'SELECT r.id, r.name, rs.temperature, rs.humidity, rs.lux, rs.motion, rs.occupied,
                    rs.door_open, rs.motion_until, rs.updated_at
               FROM rooms r LEFT JOIN room_states rs ON rs.room_id = r.id
              WHERE r.home_id = ?'
        );
        $roomStmt->execute([$homeId]);
        foreach ($roomStmt->fetchAll() as $row) {
            $this->ensureRoomState((int) $row['id']);
            if ($row['temperature'] === null) {
                $row = array_merge($row, [
                    'temperature' => 22, 'humidity' => 50, 'lux' => 350,
                    'motion' => 0, 'occupied' => 0, 'door_open' => 0,
                ]);
            }
            $rooms[(int) $row['id']] = $row;
        }

        $devices = [];
        $deviceStmt = $this->db->prepare(
            'SELECT d.*, dt.device_key FROM devices d
              JOIN rooms r ON r.id = d.room_id
              LEFT JOIN device_types dt ON dt.id = d.device_type_id
             WHERE r.home_id = ?'
        );
        $deviceStmt->execute([$homeId]);
        foreach ($deviceStmt->fetchAll() as $row) {
            $devices[(int) $row['id']] = $row;
        }

        $homeState = $this->homeState($homeId);
        return [
            'rooms' => $rooms,
            'devices' => $devices,
            'clockMinutes' => Format::int($homeState['sim_clock_minutes'] ?? 480),
            'simulatedSeconds' => Format::int($homeState['simulated_seconds'] ?? 0),
        ];
    }

    private function conditions(int $ruleId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM rule_conditions WHERE rule_id = ? ORDER BY id ASC');
        $stmt->execute([$ruleId]);
        return $stmt->fetchAll();
    }

    private function actions(int $ruleId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM rule_actions WHERE rule_id = ? ORDER BY id ASC');
        $stmt->execute([$ruleId]);
        return $stmt->fetchAll();
    }

    private function applyActions(array $actions, int $homeId): void
    {
        foreach ($actions as $action) {
            $deviceId = (int) $action['target_device_id'];
            $type = (string) $action['action_type'];
            $stmt = $this->db->prepare(
                'SELECT d.*, r.home_id FROM devices d JOIN rooms r ON r.id = d.room_id
                  WHERE d.id = ? AND r.home_id = ? LIMIT 1'
            );
            $stmt->execute([$deviceId, $homeId]);
            $device = $stmt->fetch();
            if (!$device) {
                continue;
            }
            if ($type === 'TURN_ON' || $type === 'TURN_OFF') {
                $on = $type === 'TURN_ON' ? 1 : 0;
                $update = $this->db->prepare('UPDATE devices SET is_on = ? WHERE id = ?');
                $update->execute([$on, $deviceId]);
                $this->activity()->log(
                    $homeId,
                    $device['name'] . ($on ? ' turned on by automation' : ' turned off by automation'),
                    'DEVICE',
                    $on ? 'SUCCESS' : 'INFO',
                    $deviceId,
                    (int) $device['room_id'],
                    ['source' => 'AUTOMATION', 'deviceId' => $deviceId],
                    null
                );
            } elseif ($type === 'SET_VALUE') {
                $values = Json::objectValue($action['action_value'] ?? null, []);
                if (is_object($values)) {
                    $values = (array) $values;
                }
                if (!$values) {
                    continue;
                }
                $existing = Json::objectValue($device['properties'] ?? null, []);
                if (is_object($existing)) {
                    $existing = (array) $existing;
                }
                $merged = array_merge($existing, $values);
                $update = $this->db->prepare('UPDATE devices SET properties = ? WHERE id = ?');
                $update->execute([
                    json_encode($merged ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    $deviceId,
                ]);
                $this->activity()->log(
                    $homeId,
                    $device['name'] . ' settings updated by automation',
                    'DEVICE',
                    'INFO',
                    $deviceId,
                    (int) $device['room_id'],
                    ['source' => 'AUTOMATION', 'properties' => $merged],
                    null
                );
            }
        }
    }

    private function evaluateConditions(array $conditions, array $rule, array $state): array
    {
        if (!$conditions) {
            return [false, 'No conditions configured', []];
        }
        $evaluated = [];
        $results = [];
        foreach ($conditions as $condition) {
            [$matched, $detail] = $this->evaluateCondition($condition, $state);
            $evaluated[] = [
                'targetType' => $condition['target_type'],
                'targetId' => $condition['target_id'] === null ? null : (int) $condition['target_id'],
                'fieldName' => $condition['field_name'],
                'operator' => $condition['operator'],
                'comparisonValue' => $condition['comparison_value'],
                'actualValue' => $detail['actual'],
                'matched' => $matched,
            ];
            $results[] = $matched;
        }
        $logical = strtoupper((string) ($rule['logical_operator'] ?? 'AND')) === 'OR' ? 'OR' : 'AND';
        $matched = $logical === 'OR' ? in_array(true, $results, true) : !in_array(false, $results, true);
        $parts = [];
        foreach ($evaluated as $index => $item) {
            $parts[] = '(' . ($index + 1) . ') ' . $item['fieldName'] . ' ' . $item['operator'] . ' ' .
                $item['comparisonValue'] . ' [actual: ' . $this->display($item['actualValue']) . '] ' .
                ($item['matched'] ? 'OK' : 'FAILED');
        }
        $reason = ($matched ? 'Matched' : 'Not matched') . ' (' . $logical . '): ' . implode('; ', $parts);
        return [$matched, $reason, $evaluated];
    }

    private function evaluateCondition(array $condition, array $state): array
    {
        $type = strtoupper((string) $condition['target_type']);
        $field = strtolower(str_replace([' ', '_'], '', (string) $condition['field_name']));
        $operator = (string) $condition['operator'];
        $expected = (string) $condition['comparison_value'];
        $targetId = $condition['target_id'] === null ? null : (int) $condition['target_id'];
        $actual = null;

        if ($type === 'DEVICE') {
            $device = $state['devices'][$targetId] ?? null;
            if (!$device) {
                return [false, ['actual' => null]];
            }
            $properties = Json::objectValue($device['properties'] ?? null, []);
            if (is_object($properties)) {
                $properties = (array) $properties;
            }
            $propertyValue = $this->arrayValue($properties, $field);
            if ($propertyValue !== null) {
                $actual = $propertyValue;
            } elseif (str_starts_with($field, 'properties')) {
                $key = strtolower(str_replace(['properties', '.', '_'], '', $field));
                $actual = $this->arrayValue($properties, $key);
            } elseif (in_array($field, ['ison', 'on', 'powerstate', 'state'], true)) {
                $actual = Format::bool($device['is_on']);
            } elseif (in_array($field, ['powerwatts', 'wattage'], true)) {
                $actual = Format::float($device['power_watts'] ?? null);
            } elseif (in_array($field, ['name', 'devicename'], true)) {
                $actual = $device['name'];
            } elseif (isset($state['rooms'][(int) $device['room_id']])) {
                $room = $state['rooms'][(int) $device['room_id']];
                $actual = $this->roomValue($room, $field);
            }
        } elseif ($type === 'ENVIRONMENT') {
            if ($targetId !== null && isset($state['rooms'][$targetId])) {
                $actual = $this->roomValue($state['rooms'][$targetId], $field);
            } elseif ($targetId === null && $state['rooms']) {
                $values = [];
                foreach ($state['rooms'] as $room) {
                    $value = $this->roomValue($room, $field);
                    if (is_numeric($value)) {
                        $values[] = (float) $value;
                    }
                }
                $actual = $values ? array_sum($values) / count($values) : null;
            }
        } elseif ($type === 'TIME') {
            $clock = Format::int($state['clockMinutes'] ?? 0);
            $seconds = Format::int($state['simulatedSeconds'] ?? 0);
            if (in_array($field, ['hour', 'hourofday'], true)) {
                $actual = intdiv($clock, 60);
            } elseif (in_array($field, ['minute', 'minuteofhour'], true)) {
                $actual = $clock % 60;
            } elseif (in_array($field, ['clockminutes', 'minuteofday', 'time'], true)) {
                $actual = $clock;
            } elseif (in_array($field, ['simulatedseconds', 'elapsed'], true)) {
                $actual = $seconds;
            } elseif (in_array($field, ['dayofweek', 'weekday'], true)) {
                $actual = (int) gmdate('w', $seconds > 0 ? $seconds : time());
            }
        }

        $matched = $actual !== null && $this->compare($actual, $operator, $expected);
        return [$matched, ['actual' => $actual]];
    }

    private function roomValue(array $room, string $field): mixed
    {
        $map = [
            'temperature' => 'temperature', 'temp' => 'temperature',
            'humidity' => 'humidity', 'lux' => 'lux', 'light' => 'lux',
            'motion' => 'motion', 'occupied' => 'occupied', 'occupancy' => 'occupied',
            'dooropen' => 'door_open', 'door' => 'door_open',
        ];
        $key = $map[$field] ?? null;
        if ($key === null) {
            return null;
        }
        $value = $room[$key] ?? null;
        if (in_array($key, ['motion', 'occupancy', 'door_open'], true)) {
            return Format::bool($value);
        }
        return $value === null ? null : Format::float($value);
    }

    private function arrayValue(array $values, string $field): mixed
    {
        foreach ($values as $key => $value) {
            if (strtolower(str_replace([' ', '_', '-'], '', (string) $key)) === $field) {
                return $value;
            }
        }
        return null;
    }

    private function compare(mixed $actual, string $operator, string $expected): bool
    {
        $expectedLower = strtolower($expected);
        $boolExpected = in_array($expectedLower, ['true', 'false', '1', '0', 'yes', 'no', 'on', 'off'], true);
        if ((is_bool($actual) || $boolExpected) && in_array($operator, ['=', '!='], true)) {
            $expectedBool = in_array($expectedLower, ['true', '1', 'yes', 'on'], true);
            $actualBool = is_bool($actual) ? $actual : filter_var($actual, FILTER_VALIDATE_BOOLEAN);
            return $operator === '=' ? $actualBool === $expectedBool : $actualBool !== $expectedBool;
        }
        if (is_numeric($actual) && is_numeric($expected)) {
            $a = (float) $actual;
            $b = (float) $expected;
        } else {
            $a = is_bool($actual) ? ($actual ? 'true' : 'false') : (string) $actual;
            $b = $expected;
        }
        return match ($operator) {
            '=' => is_numeric($a) && is_numeric($b) ? (float) $a === (float) $b : strcasecmp((string) $a, (string) $b) === 0,
            '!=' => is_numeric($a) && is_numeric($b) ? (float) $a !== (float) $b : strcasecmp((string) $a, (string) $b) !== 0,
            '>' => $a > $b,
            '<' => $a < $b,
            '>=' => $a >= $b,
            '<=' => $a <= $b,
            default => false,
        };
    }

    private function display(mixed $value): string
    {
        if ($value === null) {
            return 'null';
        }
        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }
        if (is_array($value) || is_object($value)) {
            return json_encode($value, JSON_UNESCAPED_SLASHES) ?: 'object';
        }
        return (string) $value;
    }

    private function recordExecution(array $rule, int $homeId, bool $fired, string $reason, array $conditions, array $actions, bool $applied = true): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO rule_executions (rule_id, home_id, fired, reason, conditions, actions, created_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())'
        );
        $stmt->execute([
            (int) $rule['id'], $homeId, $fired ? 1 : 0, $reason,
            json_encode($conditions ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($actions ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);
    }

    private function validate(array $data, int $homeId, bool $full): array
    {
        $name = Validator::string($data, 'name', true, 150);
        if (strlen($name) < 2) {
            throw new ValidationException('Validation failed', ['name' => 'Must be at least 2 characters']);
        }
        $description = array_key_exists('description', $data) && $data['description'] !== null
            ? Validator::string($data, 'description', false, 1000)
            : null;
        $logical = Validator::oneOf($data['logicalOperator'] ?? $data['logical_operator'] ?? 'AND', ['AND', 'OR'], 'logicalOperator');
        $isActive = Validator::bool($data['isActive'] ?? $data['is_active'] ?? true, 'isActive', false) ?? true;
        $conditions = Validator::objectArray($data['conditions'] ?? [], 'conditions');
        $actions = Validator::objectArray($data['actions'] ?? [], 'actions');
        if (!$conditions) {
            throw new ValidationException('Validation failed', ['conditions' => 'At least one condition is required']);
        }
        if (!$actions) {
            throw new ValidationException('Validation failed', ['actions' => 'At least one action is required']);
        }

        $cleanConditions = [];
        foreach ($conditions as $condition) {
            $targetType = Validator::oneOf($condition['targetType'] ?? $condition['target_type'] ?? null, self::TARGET_TYPES, 'targetType');
            $field = Validator::string(array_merge($condition, ['fieldName' => $condition['fieldName'] ?? $condition['field_name'] ?? '']), 'fieldName', true, 100);
            $operator = Validator::oneOf($condition['operator'] ?? '=', self::OPERATORS, 'operator');
            $comparison = Validator::string(
                array_merge($condition, ['comparisonValue' => (string) ($condition['comparisonValue'] ?? $condition['comparison_value'] ?? '')]),
                'comparisonValue',
                true,
                255
            );
            $rawTarget = $condition['targetId'] ?? $condition['target_id'] ?? null;
            $targetId = null;
            if ($rawTarget !== null && $rawTarget !== '') {
                $targetId = Validator::int($rawTarget, 'targetId', false);
                if ($targetType === 'DEVICE') {
                    $this->assertDeviceInHome($targetId, $homeId);
                } elseif ($targetType === 'ENVIRONMENT') {
                    $this->assertRoomInHome($targetId, $homeId);
                }
            } elseif ($targetType === 'DEVICE') {
                throw new ValidationException('Validation failed', ['targetId' => 'A device is required']);
            }
            $cleanConditions[] = [
                'targetType' => $targetType,
                'targetId' => $targetId,
                'fieldName' => $field,
                'operator' => $operator,
                'comparisonValue' => $comparison,
            ];
        }

        $cleanActions = [];
        foreach ($actions as $action) {
            $deviceId = Validator::int($action['targetDeviceId'] ?? $action['target_device_id'] ?? null, 'targetDeviceId');
            $this->assertDeviceInHome($deviceId, $homeId);
            $actionType = Validator::oneOf($action['actionType'] ?? $action['action_type'] ?? null, self::ACTION_TYPES, 'actionType');
            $value = $action['actionValue'] ?? $action['action_value'] ?? new stdClass();
            if (!is_array($value) && !is_object($value)) {
                throw new ValidationException('Validation failed', ['actionValue' => 'Must be an object']);
            }
            $cleanActions[] = [
                'targetDeviceId' => $deviceId,
                'actionType' => $actionType,
                'actionValue' => $value,
            ];
        }

        return [
            'name' => $name,
            'description' => $description,
            'logicalOperator' => $logical,
            'isActive' => $isActive,
            'conditions' => $cleanConditions,
            'actions' => $cleanActions,
        ];
    }

    private function assertDeviceInHome(int $deviceId, int $homeId): void
    {
        $stmt = $this->db->prepare(
            'SELECT d.id FROM devices d JOIN rooms r ON r.id = d.room_id
              WHERE d.id = ? AND r.home_id = ? LIMIT 1'
        );
        $stmt->execute([$deviceId, $homeId]);
        if (!$stmt->fetch()) {
            throw new ValidationException('Validation failed', ['targetDeviceId' => 'Device does not belong to this home']);
        }
    }

    private function assertRoomInHome(int $roomId, int $homeId): void
    {
        $stmt = $this->db->prepare('SELECT id FROM rooms WHERE id = ? AND home_id = ? LIMIT 1');
        $stmt->execute([$roomId, $homeId]);
        if (!$stmt->fetch()) {
            throw new ValidationException('Validation failed', ['targetId' => 'Room does not belong to this home']);
        }
    }

    private function writeChildren(int $ruleId, array $payload, bool $replace = false): void
    {
        if ($replace) {
            $this->db->prepare('DELETE FROM rule_conditions WHERE rule_id = ?')->execute([$ruleId]);
            $this->db->prepare('DELETE FROM rule_actions WHERE rule_id = ?')->execute([$ruleId]);
        }
        $conditionStmt = $this->db->prepare(
            'INSERT INTO rule_conditions (rule_id, target_type, target_id, field_name, operator, comparison_value)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        foreach ($payload['conditions'] as $condition) {
            $conditionStmt->execute([
                $ruleId, $condition['targetType'], $condition['targetId'],
                $condition['fieldName'], $condition['operator'], $condition['comparisonValue'],
            ]);
        }
        $actionStmt = $this->db->prepare(
            'INSERT INTO rule_actions (rule_id, target_device_id, action_type, action_value)
             VALUES (?, ?, ?, ?)'
        );
        foreach ($payload['actions'] as $action) {
            $actionStmt->execute([
                $ruleId, $action['targetDeviceId'], $action['actionType'],
                json_encode($action['actionValue'] ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ]);
        }
    }

    private function formatRule(array $row): array
    {
        $ruleId = (int) $row['id'];
        $conditions = [];
        foreach ($this->conditions($ruleId) as $condition) {
            $conditions[] = [
                'id' => (int) $condition['id'],
                'targetType' => (string) $condition['target_type'],
                'targetId' => $condition['target_id'] === null ? null : (int) $condition['target_id'],
                'fieldName' => (string) $condition['field_name'],
                'operator' => (string) $condition['operator'],
                'comparisonValue' => (string) $condition['comparison_value'],
            ];
        }
        $actions = [];
        foreach ($this->actions($ruleId) as $action) {
            $actions[] = [
                'id' => (int) $action['id'],
                'targetDeviceId' => (int) $action['target_device_id'],
                'actionType' => (string) $action['action_type'],
                'actionValue' => Format::json($action['action_value'] ?? null),
            ];
        }
        return [
            'id' => $ruleId,
            'homeId' => Format::int($row['home_id'] ?? null),
            'name' => (string) $row['name'],
            'description' => $row['description'] ?? null,
            'logicalOperator' => (string) $row['logical_operator'],
            'isActive' => Format::bool($row['is_active'] ?? 0),
            'createdAt' => Format::date($row['created_at'] ?? null),
            'conditions' => $conditions,
            'actions' => $actions,
            'lastRunAt' => Format::date($row['last_fired_at'] ?? null),
            'lastResult' => $row['last_result'] ?? null,
            'fireCount' => Format::int($row['fire_count'] ?? 0),
        ];
    }
}
