<?php

final class DeviceController extends BaseController
{
    public function types(array &$context): array
    {
        $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->types());
    }

    public function byHome(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->byHome($this->id($context, 'homeId'), $userId));
    }

    public function byRoom(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->byRoom($this->id($context, 'roomId'), $userId));
    }

    public function show(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->find($this->id($context), $userId));
    }

    public function store(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok(
            (new DeviceService(Database::connect()))->create($this->id($context, 'roomId'), $userId, $this->body()),
            'Device created'
        );
    }

    public function update(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->update($this->id($context), $userId, $this->body()), 'Device updated');
    }

    public function destroy(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->delete($this->id($context), $userId), 'Device deleted');
    }

    public function control(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new DeviceService(Database::connect()))->control($this->id($context), $userId, $this->body()), 'Device controlled');
    }
}
