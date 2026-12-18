<?php

final class AuthController extends BaseController
{
    public function status(array &$context): array
    {
        $db = Database::connect();
        $db->query('SELECT 1')->fetchColumn();
        return $this->ok([
            'version' => '1.0.0',
            'database' => 'connected',
            'simulated' => true,
        ], 'TimeCapsule API is running');
    }

    public function register(array &$context): array
    {
        $data = $this->body();
        $result = (new AuthService(Database::connect()))->register($data);
        return $this->ok($result, 'Account created');
    }

    public function login(array &$context): array
    {
        $data = $this->body();
        $result = (new AuthService(Database::connect()))->login($data);
        return $this->ok($result, 'Login successful');
    }

    public function logout(array &$context): array
    {
        AuthMiddleware::requireUser($context);
        $token = Http::bearerToken() ?? ($context['token'] ?? null);
        return $this->ok((new AuthService(Database::connect()))->logout($token), 'Logged out');
    }

    public function me(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(['user' => (new AuthService(Database::connect()))->user($userId)]);
    }

    public function profile(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            ['user' => (new AuthService(Database::connect()))->updateProfile($userId, $this->body())],
            'Profile updated'
        );
    }

    public function password(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new AuthService(Database::connect()))->changePassword($userId, $this->body()),
            'Password updated'
        );
    }
}
