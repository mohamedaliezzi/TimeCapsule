<?php

final class ScenarioController extends BaseController
{
    public function definitions(array &$context): array
    {
        $this->userId($context);
        return $this->ok((new ScenarioService(Database::connect()))->definitions());
    }

    public function apply(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new ScenarioService(Database::connect()))->apply($this->id($context, 'homeId'), $userId, $this->body()),
            'Scenario applied'
        );
    }
}
