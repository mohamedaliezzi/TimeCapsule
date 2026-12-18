# TimeCapsule Database

Engine: MariaDB 10.11 (XAMPP), host `127.0.0.1`, port **3307**, database `timecapsule`,
user `root`, empty password (local development only).

> The unrelated `MySQL84` Windows service on port 3306 is NOT used. If 3307 refuses
> connections, start XAMPP MySQL: `D:\xampp\mysql\bin\mysqld.exe --defaults-file=D:\xampp\mysql\bin\my.ini`.

## Existing tables (preserved as-is)
`users`, `homes`, `rooms`, `device_types`, `devices`, `automation_rules`,
`rule_conditions`, `rule_actions`, `simulation_sessions`, `simulation_events`,
`simulation_snapshots`, `energy_readings`.

## Additive migration (`php backend/scripts/migrate.php`)
New tables:
- `auth_tokens(id, user_id, token_hash UNIQUE, expires_at, created_at)`
- `room_states(room_id PK, temperature, humidity, lux, motion, occupied, door_open,
  motion_until, updated_at)`
- `home_states(home_id PK, active_scenario, simulation_running, speed_multiplier,
  simulated_seconds, sim_clock_minutes, last_tick)`
- `activities(id, user_id, home_id, device_id, room_id, type, severity, message, meta JSON,
  is_read, created_at)`
- `rule_executions(id, rule_id, home_id, fired, reason, conditions JSON, actions JSON, created_at)`

New columns (guarded by `information_schema` checks):
- `device_types.device_key VARCHAR(50) NULL UNIQUE`
- `automation_rules.last_fired_at DATETIME NULL`, `automation_rules.last_result VARCHAR(50) NULL`,
  `automation_rules.fire_count INT UNSIGNED DEFAULT 0`
- `energy_readings.source VARCHAR(20) DEFAULT 'SIMULATED'`,
  `energy_readings.seed_key VARCHAR(64) NULL`

All foreign keys use `ON DELETE CASCADE` / `SET NULL` consistently with the original schema.
No existing row is deleted, truncated or overwritten by the migration.

## Seed data (`php backend/scripts/seed.php`)
Idempotent. Re-running creates no duplicates.

- Existing demo user `demo@timecapsule.test` keeps id 1, name and homes. Its placeholder
  password (`TEST_ONLY_NOT_A_REAL_PASSWORD_HASH`) is upgraded to a real bcrypt hash for
  `Demo@1234`. A second demo account `alex@timecapsule.test` is created if missing.
- `device_types`: existing 7 rows keep their ids; missing smart device types are inserted.
- `homes`: all 5 existing rows are preserved. Home 1 (`TimeCapsule Smart Home`,
  Monastir) is the demonstration home.
- `rooms`: existing Living Room (id 1) is preserved; Bedroom, Kitchen, Bathroom, Office
  and Outdoor are added to home 1.
- `devices`: existing Main LED Lamp (id 1) and Living Room TV (id 2) are preserved and
  given 3D positions/properties. Additional virtual devices are added per room.
- `room_states` / `home_states`: created for every seeded room/home.
- `energy_readings`: one completed session `Demo History` with backdated hourly/daily
  samples for the last 30 days (all tagged `seed_key='demo-energy-v1'`).
- `automation_rules`: three active example rules with real conditions/actions.
- `activities`: activity/notification history including device, automation, energy,
  security and scenario events.

## Demonstration accounts
| Email | Password | Scope |
|---|---|---|
| `demo@timecapsule.test` | `Demo@1234` | 5 homes, demo home id 1 with 6 rooms |
| `alex@timecapsule.test` | `Demo@1234` | clean secondary account |

## Safety
- All application queries use PDO prepared statements.
- All mutations for owned resources verify `homes.user_id = ?`.
- Passwords are hashed with `password_hash(PASSWORD_DEFAULT)` (bcrypt).
- API tokens are random 32-byte values stored only as SHA-256 hashes.
- `migrate.php` and `seed.php` are safe to re-run and never drop tables.
