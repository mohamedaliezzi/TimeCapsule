# PFE Demonstration Script (10 minutes)

Use `demo@timecapsule.test` / `Demo@1234`. Demo home: **TimeCapsule Smart Home** (Monastir).

## 1. Vision (30 s)
Explain: a digital twin of a house with a real simulation engine in PHP/MySQL —
no physical devices, no fake hardcoded charts. Every number comes from the database.

## 2. Dashboard (1 min)
- Show total rooms, devices, active devices, current watts, daily kWh, average temperature.
- Point at the energy chart: it is built from `energy_readings` (30 days of simulated history).
- Start / pause the simulation from the top bar and watch the clock advance.

## 3. 3D digital twin (2 min)
- Open **Homes → TimeCapsule Smart Home → 3D Twin**.
- Drag to orbit, scroll to zoom, click the living room.
- Switch to room view, click the RGB light, double-click to open its control panel.
- Change the color and brightness; the 3D light and its indicator change immediately.

## 4. Energy reaction (1 min)
- Open **Energy** and switch between day / week / month.
- Turn on the air conditioner in the device panel; current watts rise.
- Run a simulation tick; the new energy sample appears in the chart.

## 5. Automation (2.5 min)
- Open **Automation** and show the "Evening Motion Lights" rule:
  `motion = true AND hour >= 18 → turn on living-room lights`.
- Click **Test rule** (or trigger a MOTION event from the simulation panel).
- Show the rule execution history and the new notification in the bell menu.
- Show the activity page: device change, automation execution, energy event.

## 6. Scenarios (1.5 min)
- Open **Scenarios**, apply **Away Mode**.
- Show locks/cameras engaged, lights off, and the state reflected in both the
  device list and the 3D scene.

## 7. Security & multi-user (1 min)
- Log out, register a new account, show that it sees only its own homes.
- Log back in with the demo account.

## 8. Closing (30 s)
Emphasize: prepared statements, bcrypt, bearer tokens, ownership checks, additive
migrations, no destructive DB operations, server-side simulation as single source of truth.

## Fallback if the network is unavailable
Everything runs locally: no external APIs, no external 3D assets, no cloud services.
Fonts fall back to system fonts automatically.
