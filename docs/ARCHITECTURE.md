# TimeCapsule – Technical Architecture

## Product
TimeCapsule is a **virtual smart-home digital twin**. No physical IoT hardware is involved.
All sensor values, device states, energy figures and automation events are **simulated**
by the PHP backend and stored in MySQL/MariaDB.

## Runtime (verified on this machine)
- PHP 8.3.37 at `D:\xampp\php\php.exe`
- MariaDB 10.11 at `127.0.0.1:3307`, root / no password, database `timecapsule`
  (the XAMPP `my.ini` uses port 3307; the unrelated `MySQL84` service on 3306 is NOT used)
- Node 24.18, npm 11 (`npm.cmd`; `npm.ps1` is blocked by PowerShell execution policy)
- Frontend: Vite dev server on 5173, proxy `/api` → PHP built-in server on 8000

## Directory layout
```
backend/
  config/database.php        PDO factory (env-overridable, port 3307)
  lib/                       Http, Json, Validator helpers
  middleware/AuthMiddleware.php
  models/                    thin row mappers (optional but encouraged)
  services/                  AuthService, HomeService, RoomService, DeviceService,
                             SimulationService, AutomationService, EnergyService,
                             ActivityService, ScenarioService, DashboardService
  controllers/               AuthController, HomeController, RoomController,
                             DeviceController, AutomationController, SimulationController,
                             EnergyController, ScenarioController, ActivityController,
                             DashboardController
  routes/api.php             route table: 'METHOD path' => handler
  public/index.php           front controller (routing, CORS, errors, JSON)
  public/router.php          dev-server rewrite
  scripts/migrate.php        ADDITIVE schema migration (idempotent)
  scripts/seed.php           idempotent synthetic demo data
  tests/smoke.php            CLI integration tests
frontend/
  src/types.ts               SHARED CONTRACT – do not change without updating docs
  src/lib/api.ts             SHARED Axios client – do not change without updating docs
  src/components/3d/         HouseScene.tsx (+ helpers) – 3D workstream only
  src/pages/                 UI workstream
  src/components/ui/, layout/, devices/
  src/context/               AuthContext, AppContext
frontend/package.json, vite.config.ts, tailwind.config.js, ...
docs/                       ARCHITECTURE.md, API.md, DATABASE.md, INSTALL.md
```

## Design principles
1. **Additive database changes only.** Existing tables/rows are never dropped or truncated.
   New tables: `auth_tokens`, `room_states`, `home_states`, `activities`,
   `rule_executions`. New columns on existing tables only via guarded `ALTER TABLE`.
2. **Every response is JSON** with envelope `{ success, data, message?, errors? }`.
3. **Ownership checks on every scoped query** (`homes.user_id = current user`).
   Users never see another user's houses, rooms or devices.
4. **Prepared statements everywhere**, `password_hash()` / `password_verify()`.
5. **One source of truth:** MySQL. Frontend polls; there is no client-side simulation.
6. **Simulation runs server-side** on `POST /homes/{id}/simulation/tick`, called by the
   frontend while `simulation_running = true`. Automation rules are evaluated there.

## Simulation model
- Each home has a `home_states` row: active scenario, running flag, speed, simulated
  seconds, simulated clock (minutes since midnight), last tick, occupancy.
- Each room has a `room_states` row: temperature, humidity, lux, motion, occupied,
  door_open, motion_until.
- A tick advances the clock and, for every powered device, accrues
  `kwh = watts * (seconds/3600) / 1000` into `energy_readings` (source `SIMULATED`).
- AC/heater devices push room temperature toward the configured `targetTemperature`;
  lights/additional devices add small heat; sensors decay motion after `motion_until`.
- After state updates, all active automation rules for the home are evaluated.
  Rules only fire on a false→true transition (cooldown tracked in `automation_rules.last_fired_at`).
- Every device change, rule execution, energy alert and scenario change writes an
  `activities` row (also used as the notification center).

## Frontend state
- `AuthContext`: token (localStorage `tc_token`), user, login/register/logout.
- `AppContext`: selected home id (localStorage `tc_home`), homes list, global `refreshKey`.
- `usePolling` hook refreshes dashboard / 3D / simulation state every 5 s.
- All mutations call `refresh()` so every visible screen reflects database state.

## Visual identity
Dark-first premium SaaS: deep ink `#070b18` / `#0d1426`, glass panels
`rgba(255,255,255,.04)` with 1px borders, accents cyan `#22d3ee` and violet `#8b5cf6`,
success emerald, warning amber, danger rose. Light theme uses soft slate surfaces.
Typography: "Plus Jakarta Sans" with system fallback. Motion: Framer Motion, 150-350 ms.
