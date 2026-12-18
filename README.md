# TimeCapsule

### The Internet of Things Without IoT

TimeCapsule is a complete virtual smart-home platform: a premium web application that
simulates a connected house — rooms, devices, sensors, energy, automation and scenes —
**without any physical IoT hardware**. It is built for a university PFE defense,
a GitHub portfolio and a live local demonstration.

> All readings, device states, energy figures and automation events are simulated by the
> PHP backend and stored in MySQL/MariaDB. The app never claims physical connectivity.

## Experience

1. Open the virtual house and explore it in **interactive 3D**.
2. Select a smart light and turn it on — the 3D scene reacts instantly.
3. Watch energy consumption increase in the dashboard and energy analytics.
4. Create an automation rule (e.g. motion after 18:00 → living-room lights on).
5. Trigger a simulated motion event from the simulation panel.
6. Watch the rule fire and the complete activity history update.

## Modules

| Module | What it does |
|---|---|
| Auth & profiles | Registration, login/logout, bcrypt hashes, bearer tokens, protected routes, ownership checks |
| Dashboard | Live KPIs, charts, device status, activity feed, simulated clock |
| Homes & rooms | Full CRUD, organization, environmental editing |
| **3D digital twin** | Orbit/zoom, room selection, interior navigation, clickable devices, state-driven visuals |
| Devices | 20 virtual device types, per-device controls, schedules of state, energy tracking |
| Simulation engine | Server-side tick, temperature/plug/light physics, motion/door/occupancy events |
| Automation engine | Multi-condition AND/OR rules, multiple actions, cooldown, manual test, execution history |
| Energy analytics | Current/daily/weekly/monthly consumption, cost, room/device breakdown, recommendations |
| Scenarios | Home, Away, Night, Energy Saving, Vacation — real multi-device actions |
| Notifications | Centralized activity log, unread notifications, severity filters, automation logs |

## Stack

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + Framer Motion + React Router + Axios + Lucide + Recharts
- **3D:** Three.js + React Three Fiber + Drei (procedural geometry, no external assets)
- **Backend:** PHP 8.3 REST API (existing architecture preserved and extended), PDO, prepared statements
- **Database:** MariaDB 10.11 / MySQL-compatible, `timecapsule` on port 3307

## Run locally

See [`docs/INSTALL.md`](docs/INSTALL.md). Short version:

```powershell
# DB must be running on 127.0.0.1:3307 (XAMPP MySQL)
& 'D:\xampp\php\php.exe' backend\scripts\migrate.php
& 'D:\xampp\php\php.exe' backend\scripts\seed.php
.\start.bat
# open http://127.0.0.1:5173
```

**Demo account:** `demo@timecapsule.test` / `Demo@1234`
**Second account:** `alex@timecapsule.test` / `Demo@1234`

## Documentation

- [Installation](docs/INSTALL.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Database & seed data](docs/DATABASE.md)
- [Frontend workstream contract](docs/FRONTEND_CONTRACT.md)

## Safety

The migration and seeding scripts are additive and idempotent: existing users, homes,
rooms, devices and tables are preserved. Re-running them never deletes data.
