<?php

final class ActivityController extends BaseController
{
    public function index(array &$context): array
    {
        $userId = $this->userId($context);
        $type = Http::query()['type'] ?? null;
        return $this->ok((new ActivityService(Database::connect()))->list(
            $this->id($context, 'homeId'),
            $userId,
            $this->limit($context),
            is_string($type) ? $type : null
        ));
    }

    public function notifications(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new ActivityService(Database::connect()))->list(
            $this->id($context, 'homeId'),
            $userId,
            $this->limit($context, 'limit', 50),
            null,
            true
        ));
    }

    public function markRead(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new ActivityService(Database::connect()))->markRead($this->id($context), $userId));
    }

    public function markAllRead(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new ActivityService(Database::connect()))->markAllRead($this->id($context, 'homeId'), $userId));
    }
}
