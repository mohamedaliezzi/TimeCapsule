<?php

/**
 * Route table. Keys are "METHOD path" with paths relative to the API root.
 * Clean paths and the legacy ?route= form are normalised to the same shape.
 */
return [
    'GET status' => [AuthController::class, 'status'],
    'GET ' => [AuthController::class, 'status'],

    // Auth
    'POST auth/register' => [AuthController::class, 'register'],
    'POST auth/login' => [AuthController::class, 'login'],
    'POST auth/logout' => [AuthController::class, 'logout'],
    'GET auth/me' => [AuthController::class, 'me'],
    'PUT auth/profile' => [AuthController::class, 'profile'],
    'POST auth/password' => [AuthController::class, 'password'],

    // Homes
    'GET homes' => [HomeController::class, 'index'],
    'POST homes' => [HomeController::class, 'store'],
    'GET homes/{id}' => [HomeController::class, 'show'],
    'PUT homes/{id}' => [HomeController::class, 'update'],
    'PUT homes' => [HomeController::class, 'updateLegacy'],
    'DELETE homes/{id}' => [HomeController::class, 'destroy'],
    'DELETE homes' => [HomeController::class, 'destroyLegacy'],

    // Rooms
    'GET homes/{homeId}/rooms' => [RoomController::class, 'index'],
    'POST homes/{homeId}/rooms' => [RoomController::class, 'store'],
    'GET rooms/{id}' => [RoomController::class, 'show'],
    'PUT rooms/{id}' => [RoomController::class, 'update'],
    'DELETE rooms/{id}' => [RoomController::class, 'destroy'],
    'PUT rooms/{id}/environment' => [RoomController::class, 'environment'],

    // Devices
    'GET device-types' => [DeviceController::class, 'types'],
    'GET homes/{homeId}/devices' => [DeviceController::class, 'byHome'],
    'GET rooms/{roomId}/devices' => [DeviceController::class, 'byRoom'],
    'GET devices/{id}' => [DeviceController::class, 'show'],
    'POST rooms/{roomId}/devices' => [DeviceController::class, 'store'],
    'PUT devices/{id}' => [DeviceController::class, 'update'],
    'DELETE devices/{id}' => [DeviceController::class, 'destroy'],
    'POST devices/{id}/control' => [DeviceController::class, 'control'],

    // Automation
    'GET homes/{homeId}/automations' => [AutomationController::class, 'byHome'],
    'POST homes/{homeId}/automations' => [AutomationController::class, 'store'],
    'GET automations/{id}' => [AutomationController::class, 'show'],
    'PUT automations/{id}' => [AutomationController::class, 'update'],
    'DELETE automations/{id}' => [AutomationController::class, 'destroy'],
    'POST automations/{id}/toggle' => [AutomationController::class, 'toggle'],
    'POST automations/{id}/test' => [AutomationController::class, 'test'],
    'GET automations/{id}/executions' => [AutomationController::class, 'executions'],

    // Simulation
    'GET homes/{homeId}/simulation' => [SimulationController::class, 'state'],
    'POST homes/{homeId}/simulation/start' => [SimulationController::class, 'start'],
    'POST homes/{homeId}/simulation/pause' => [SimulationController::class, 'pause'],
    'POST homes/{homeId}/simulation/tick' => [SimulationController::class, 'tick'],
    'POST homes/{homeId}/simulation/reset' => [SimulationController::class, 'reset'],
    'POST homes/{homeId}/simulation/event' => [SimulationController::class, 'event'],
    'GET homes/{homeId}/simulation/events' => [SimulationController::class, 'events'],

    // Scenarios
    'GET scenarios' => [ScenarioController::class, 'definitions'],
    'POST homes/{homeId}/scenarios/apply' => [ScenarioController::class, 'apply'],

    // Energy
    'GET homes/{homeId}/energy' => [EnergyController::class, 'summary'],

    // Activity / notifications
    'GET homes/{homeId}/activities' => [ActivityController::class, 'index'],
    'GET homes/{homeId}/notifications' => [ActivityController::class, 'notifications'],
    'POST notifications/{id}/read' => [ActivityController::class, 'markRead'],
    'POST homes/{homeId}/notifications/read-all' => [ActivityController::class, 'markAllRead'],

    // Dashboard
    'GET homes/{homeId}/dashboard' => [DashboardController::class, 'get'],
];
