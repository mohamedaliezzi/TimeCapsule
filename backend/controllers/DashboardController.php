<?php

final class DashboardController extends BaseController
{
    public function get(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DashboardService(Database::connect()))->get($this->id($context, 'homeId'), $userId));
    }
}
