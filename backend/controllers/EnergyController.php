<?php

final class EnergyController extends BaseController
{
    public function summary(array &$context): array
    {
        $userId = $this->userId($context);
        $range = Http::query()['range'] ?? 'day';
        return $this->ok(
            (new EnergyService(Database::connect()))->summary($this->id($context, 'homeId'), $userId, (string) $range)
        );
    }
}
