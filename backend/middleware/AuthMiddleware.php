<?php

final class AuthMiddleware
{
    /** Resolve the current user from a bearer token. */
    public static function userFromToken(?string $token): ?array
    {
        if (!$token) {
            return null;
        }
        $db = Database::connect();
        $hash = hash('sha256', $token);
        $stmt = $db->prepare(
            'SELECT u.*, t.id AS token_id, t.expires_at
               FROM auth_tokens t
               JOIN users u ON u.id = t.user_id
              WHERE t.token_hash = ? LIMIT 1'
        );
        $stmt->execute([$hash]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        if (strtotime((string) $row['expires_at']) < time()) {
            return null;
        }
        return $row;
    }

    /** Require authentication; the resolved row is stored in $context['user']. */
    public static function requireUser(array &$context): array
    {
        if (isset($context['user']) && is_array($context['user'])) {
            return $context['user'];
        }
        $token = Http::bearerToken();
        if (!$token) {
            $queryToken = Http::query()['token'] ?? null;
            $token = is_string($queryToken) && $queryToken !== '' ? $queryToken : null;
        }
        $user = self::userFromToken($token);
        if (!$user) {
            throw new AuthException('Authentication required');
        }
        $context['user'] = $user;
        $context['token'] = $token;
        return $user;
    }

    public static function currentUserId(array $context): int
    {
        if (!isset($context['user']['id'])) {
            throw new AuthException('Authentication required');
        }
        return (int) $context['user']['id'];
    }
}
