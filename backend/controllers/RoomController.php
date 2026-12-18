<?php

final class RoomController extends BaseController
{
    public function index(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new RoomService(Database::connect()))->byHome($this->id($context, 'homeId'), $userId));
    }

    public function store(array &$context): array
    {
        $userId = $this->userId($context);
        $room = (new RoomService(Database::connect()))->create($this->id($context, 'homeId'), $userId, $this->body());
        return $this->ok($room, 'Room created');
    }

    public function show(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new RoomService(Database::connect()))->find($this->id($context), $userId));
    }

    public function update(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new RoomService(Database::connect()))->update($this->id($context), $userId, $this->body()), 'Room updated');
    }

    public function destroy(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new RoomService(Database::connect()))->delete($this->id($context), $userId), 'Room deleted');
    }

    public function environment(array &$context): array
    {
        $userId = $this->userId($context);
        return $this->ok((new RoomService(Database::connect()))->setEnvironment($this->id($context), $userId, $this->body()), 'Environment updated');
    }
}
