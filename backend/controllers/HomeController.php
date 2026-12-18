<?php

require_once __DIR__ . '/../config/database.php';

/** Homes resource. Keeps the original class name for backward compatibility. */
final class HomeController extends BaseController
{
    public function index(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new HomeService(Database::connect()))->all($userId));
    }

    public function store(array &$context): array
    {
        $userId = $this->userId($context);
        $data = $this->body();
        $home = (new HomeService(Database::connect()))->create($userId, $data);
        $response = $this->ok($home, 'Home created successfully');
        $response['home_id'] = $home['id'];
        return $response;
    }

    public function show(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new HomeService(Database::connect()))->find($this->id($context), $userId));
    }

    public function update(array &$context): array
    {
        $userId = $this->userId($context);
        $home = (new HomeService(Database::connect()))->update($this->id($context), $userId, $this->body());
        $response = $this->ok($home, 'Home updated successfully');
        $response['home_id'] = $home['id'];
        return $response;
    }

    public function destroy(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new HomeService(Database::connect()))->delete($this->id($context), $userId), 'Home deleted successfully');
    }

    /** Legacy ?route=homes&id=1 form used by the original test scripts. */
    public function updateLegacy(array &$context): array
    {
        $context['params']['id'] = $context['params']['id'] ?? (Http::query()['id'] ?? null);
        return $this->update($context);
    }

    public function destroyLegacy(array &$context): array
    {
        $context['params']['id'] = $context['params']['id'] ?? (Http::query()['id'] ?? null);
        return $this->destroy($context);
    }
}
