<?php

final class AutomationController extends BaseController
{
    public function byHome(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new AutomationService(Database::connect()))->listRules($this->id($context, 'homeId'), $userId));
    }

    public function store(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new AutomationService(Database::connect()))->create($this->id($context, 'homeId'), $userId, $this->body()),
            'Automation rule created'
        );
    }

    public function show(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new AutomationService(Database::connect()))->find($this->id($context), $userId));
    }

    public function update(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new AutomationService(Database::connect()))->update($this->id($context), $userId, $this->body()),
            'Automation rule updated'
        );
    }

    public function destroy(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new AutomationService(Database::connect()))->delete($this->id($context), $userId), 'Automation rule deleted');
    }

    public function toggle(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new AutomationService(Database::connect()))->toggle($this->id($context), $userId, $this->body()));
    }

    public function test(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new AutomationService(Database::connect()))->test($this->id($context), $userId));
    }

    public function executions(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new AutomationService(Database::connect()))->executions($this->id($context), $userId, $this->limit($context))
        );
    }
}
