<?php

final class AuthService extends BaseService
{
    public function register(array $data): array
    {
        $name = Validator::string($data, 'fullName', true, 100);
        if (strlen($name) < 2) {
            throw new ValidationException('Validation failed', ['fullName' => 'Must be at least 2 characters']);
        }
        $email = Validator::email($data);
        $password = Validator::password($data);

        $check = $this->db->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            throw new ConflictException('An account with this email already exists', ['email' => 'Already registered']);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);
        $stmt = $this->db->prepare(
            'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)'
        );
        $stmt->execute([$name, $email, $hash]);
        $userId = (int) $this->db->lastInsertId();

        return $this->authenticatedUser($userId);
    }

    public function login(array $data): array
    {
        $email = Validator::email($data);
        if (!isset($data['password']) || !is_string($data['password']) || $data['password'] === '' || strlen($data['password']) > 255) {
            throw new ValidationException('Validation failed', ['password' => 'Password is required']);
        }
        $stmt = $this->db->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user || str_starts_with((string) $user['password_hash'], 'TEST_ONLY')) {
            throw new AuthException('Invalid email or password');
        }
        if (!password_verify($data['password'], (string) $user['password_hash'])) {
            throw new AuthException('Invalid email or password');
        }
        return $this->authenticatedUser((int) $user['id']);
    }

    public function logout(?string $token): array
    {
        if ($token) {
            $stmt = $this->db->prepare('DELETE FROM auth_tokens WHERE token_hash = ?');
            $stmt->execute([self::tokenHash($token)]);
        }
        return ['loggedOut' => true];
    }

    public function updateProfile(int $userId, array $data): array
    {
        $name = Validator::string($data, 'fullName', true, 100);
        if (strlen($name) < 2) {
            throw new ValidationException('Validation failed', ['fullName' => 'Must be at least 2 characters']);
        }
        $email = Validator::email($data);

        $stmt = $this->db->prepare('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1');
        $stmt->execute([$email, $userId]);
        if ($stmt->fetch()) {
            throw new ConflictException('An account with this email already exists', ['email' => 'Already registered']);
        }

        $update = $this->db->prepare('UPDATE users SET full_name = ?, email = ? WHERE id = ?');
        $update->execute([$name, $email, $userId]);
        return $this->user($userId);
    }

    public function changePassword(int $userId, array $data): array
    {
        if (!isset($data['currentPassword']) || !is_string($data['currentPassword']) || $data['currentPassword'] === '' || strlen($data['currentPassword']) > 255) {
            throw new ValidationException('Validation failed', ['currentPassword' => 'Current password is required']);
        }
        $current = $data['currentPassword'];
        $new = Validator::password($data, 'newPassword');
        $stmt = $this->db->prepare('SELECT password_hash FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$userId]);
        $hash = $stmt->fetchColumn();
        if (!$hash || str_starts_with((string) $hash, 'TEST_ONLY') || !password_verify($current, (string) $hash)) {
            throw new ValidationException('Validation failed', ['currentPassword' => 'Incorrect password']);
        }
        $update = $this->db->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
        $update->execute([password_hash($new, PASSWORD_BCRYPT, ['cost' => 10]), $userId]);
        return ['updated' => true];
    }

    public function user(int $userId): array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$userId]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new AuthException('Authentication required');
        }
        return Format::user($row);
    }

    public static function tokenHash(string $token): string
    {
        return hash('sha256', $token);
    }

    private function authenticatedUser(int $userId): array
    {
        $token = bin2hex(random_bytes(32));
        $stmt = $this->db->prepare(
            'INSERT INTO auth_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))'
        );
        $stmt->execute([$userId, self::tokenHash($token)]);
        return ['user' => $this->user($userId), 'token' => $token];
    }
}
