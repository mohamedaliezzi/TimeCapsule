# TimeCapsule REST API (v1)

Base URL (Vite dev): `http://localhost:5173/api`
Direct PHP: `http://127.0.0.1:8000/` (dev server) or
`http://localhost/TimeCapsule/backend/public/` (Apache).
Legacy `?route=homes` form is still accepted with the same bearer token; unauthenticated legacy access is disabled by default (`TC_LEGACY_AUTH=1` opts into the old `user_id` dev shim).

All request/response bodies are JSON.
Success: `{ "success": true, "data": <T>, "message"?: string }`
Failure: `{ "success": false, "message": string, "errors"?: object }`

Protected endpoints require `Authorization: Bearer <token>`.
Validation errors return HTTP 422, auth failures 401, ownership failures 404,
unexpected failures 500. `OPTIONS` returns 204 with CORS headers.

---

## Auth
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/status` | – | `{version, database, simulated:true}` |
| POST | `/auth/register` | `{fullName,email,password}` (min 8 chars) | `{user,token}` |
| POST | `/auth/login` | `{email,password}` | `{user,token}` |
| POST | `/auth/logout` | – | `{loggedOut:true}` |
| GET | `/auth/me` | – | `{user}` |
| PUT | `/auth/profile` | `{fullName,email}` | `{user}` |
| POST | `/auth/password` | `{currentPassword,newPassword}` | `{updated:true}` |

`User = {id,fullName,email,createdAt}`. `token` valid 30 days; stored as hash in `auth_tokens`.

## Homes
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes` | – | `Home[]` |
| POST | `/homes` | `{name,address?,electricityTariff?,currencyCode?}` | `Home` |
| GET | `/homes/{id}` | – | `Home` |
| PUT | `/homes/{id}` | partial home fields | `Home` |
| DELETE | `/homes/{id}` | – | `{deleted:true}` |

`Home = {id,userId,name,address,electricityTariff,currencyCode,createdAt,roomCount,deviceCount,activeScenario}`

## Rooms
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes/{id}/rooms` | – | `Room[]` (includes `state`) |
| POST | `/homes/{id}/rooms` | `{name,roomType,width?,depth?,positionX?,positionZ?,temperature?,humidity?}` | `Room` |
| GET | `/rooms/{id}` | – | `Room` |
| PUT | `/rooms/{id}` | partial room fields | `Room` |
| DELETE | `/rooms/{id}` | – | `{deleted:true}` |
| PUT | `/rooms/{id}/environment` | `{temperature?,humidity?,lux?,motion?,occupied?,doorOpen?}` | `RoomState` |

`Room = {id,homeId,name,roomType,width,depth,positionX,positionZ,initialTemperature,initialHumidity,createdAt,deviceCount,state}`
`RoomState = {roomId,temperature,humidity,lux,motion,occupied,doorOpen,motionSince,updatedAt}`

## Devices
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/device-types` | – | `DeviceType[]` |
| GET | `/homes/{id}/devices` | – | `Device[]` |
| GET | `/rooms/{id}/devices` | – | `Device[]` |
| GET | `/devices/{id}` | – | `Device` |
| POST | `/rooms/{id}/devices` | `{deviceKey|deviceTypeId,name,powerWatts?,isOn?,properties?,positionX?,positionY?,positionZ?}` | `Device` |
| PUT | `/devices/{id}` | partial editable fields | `Device` |
| DELETE | `/devices/{id}` | – | `{deleted:true}` |
| POST | `/devices/{id}/control` | `{isOn?:bool, properties?:object}` | `Device` |

`DeviceType = {id,name,category,defaultPowerWatts,description,deviceKey}`
`Device = {id,roomId,homeId,name,powerWatts,isOn,properties,positionX,positionY,positionZ,createdAt,deviceKey,category,deviceTypeName,lastActivity,energyTodayKwh}`

Control writes an activity (`DEVICE`), and, when turned on, a small `SIMULATED` energy sample if `seconds` is supplied (optional). The 3D scene consumes `isOn` and `properties` directly.

Supported `deviceKey` values (stable):
`bulb, rgb_light, dimmer, tv, smart_tv, ac, thermostat, heater, fan, refrigerator,
temp_sensor, humidity_sensor, motion_sensor, door_sensor, smart_lock, smart_plug,
energy_meter, camera, computer, blinds`

`properties` examples: `{brightness:80,color:"#22d3ee"}`, `{targetTemperature:22,mode:"COOL"}`, `{locked:true}`.

## Automation
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes/{id}/automations` | – | `AutomationRule[]` |
| POST | `/homes/{id}/automations` | rule payload | `AutomationRule` |
| GET | `/automations/{id}` | – | `AutomationRule` |
| PUT | `/automations/{id}` | rule payload | `AutomationRule` |
| DELETE | `/automations/{id}` | – | `{deleted:true}` |
| POST | `/automations/{id}/toggle` | `{isActive?:bool}` | `AutomationRule` |
| POST | `/automations/{id}/test` | – | `{fired:bool,reason:string,actionsApplied:number}` |
| GET | `/automations/{id}/executions` | – | `RuleExecution[]` |

Rule payload:
```
{
  name, description?, logicalOperator:'AND'|'OR', isActive?:bool,
  conditions: [{targetType:'DEVICE'|'ENVIRONMENT'|'TIME', targetId?:number|null,
                fieldName:string, operator:'='|'!='|'>'|'<'|'>='|'<=', comparisonValue:string}],
  actions: [{targetDeviceId:number, actionType:'TURN_ON'|'TURN_OFF'|'SET_VALUE',
             actionValue?:object}]
}
```
`RuleExecution = {id,ruleId,homeId,fired,reason,conditions,actions,createdAt}`

`POST /automations/{id}/test` forces an evaluation; when conditions match it
really applies the rule's actions, records an execution and writes an activity.
It deliberately does not consume the automatic transition/cooldown, so a real
sensor event can still fire the rule immediately afterwards.

## Simulation
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes/{id}/simulation` | – | `SimulationState` |
| POST | `/homes/{id}/simulation/start` | `{speed?}` | `SimulationState` |
| POST | `/homes/{id}/simulation/pause` | – | `SimulationState` |
| POST | `/homes/{id}/simulation/tick` | `{seconds?}` (default 60) | `SimulationTickResult` |
| POST | `/homes/{id}/simulation/reset` | – | `SimulationState` |
| POST | `/homes/{id}/simulation/event` | `{eventType,roomId?,value?}` | `SimulationTickResult` |
| GET | `/homes/{id}/simulation/events?limit=50` | – | `SimulationEvent[]` |

`eventType`: `MOTION`, `DOOR_OPEN`, `DOOR_CLOSE`, `OCCUPANCY`, `TEMPERATURE`, `LUX`.
`SimulationState = {homeId,running,speedMultiplier,simulatedSeconds,simClockMinutes,lastTick,activeScenario,rooms:RoomState[]}`
`SimulationTickResult = {state:SimulationState,firedRules:{ruleId,name,reason}[],events:SimulationEvent[],energyAddedKwh:number}`

## Scenarios
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/scenarios` | – | `ScenarioDefinition[]` |
| POST | `/homes/{id}/scenarios/apply` | `{scenario:'HOME'|'AWAY'|'NIGHT'|'ENERGY_SAVING'|'VACATION'}` | `{scenario,state,affectedDevices:number}` |

`ScenarioDefinition = {key,name,description,icon,accent,actions:string[]}`

## Energy
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes/{id}/energy?range=day|week|month` | – | `EnergySummary` |

`EnergySummary = {currentWatts,todayKwh,weekKwh,monthKwh,estimatedCost,currencyCode,tariff,
byRoom:{id,name,kwh,cost}[],byDevice:{id,name,kwh,cost}[],
series:{label,kwh,cost}[],recommendations:{title,description,impact}[]}`

## Activity / notifications
| Method | Path | Body | Returns `data` |
|---|---|---|---|
| GET | `/homes/{id}/activities?limit=100&type=` | – | `Activity[]` |
| GET | `/homes/{id}/notifications?limit=50` | – | `Activity[]` (unread first) |
| POST | `/notifications/{id}/read` | – | `Activity` |
| POST | `/homes/{id}/notifications/read-all` | – | `{updated:number}` |

`Activity = {id,homeId,deviceId,roomId,type,severity,message,meta,isRead,createdAt}`
`type`: `DEVICE|AUTOMATION|ENERGY|SECURITY|ENVIRONMENT|SCENARIO|SYSTEM`
`severity`: `INFO|SUCCESS|WARNING|CRITICAL`

## Dashboard
| Method | Path | Returns `data` |
|---|---|---|
| GET | `/homes/{id}/dashboard` | `Dashboard` |

`Dashboard = {stats:{homes,rooms,devices,activeDevices,currentWatts,energyTodayKwh,
avgTemperature,humidity,activeRules},rooms:Room[],devices:Device[],
recentActivities:Activity[],energySeries:{label,kwh}[],deviceStatus:{label,value}[],
scenario:string|null,simulationRunning:boolean,simClockMinutes:number}`
