<?php

final class SimulationController extends BaseController
{
    public function state(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->state($this->id($context, 'homeId'), $userId));
    }

    public function start(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->start($this->id($context, 'homeId'), $userId, $this->body()));
    }

    public function pause(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->pause($this->id($context, 'homeId'), $userId));
    }

    public function tick(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->tick($this->id($context, 'homeId'), $userId, $this->body()));
    }

    public function reset(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->reset($this->id($context, 'homeId'), $userId));
    }

    public function event(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new SimulationService(Database::connect()))->event($this->id($context, 'homeId'), $userId, $this->body()));
    }

    public function events(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new SimulationService(Database::connect()))->events($this->id($context, 'homeId'), $userId, $this->limit($context))
        );
    }
}
