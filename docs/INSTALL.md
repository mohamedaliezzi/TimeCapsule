# Installation & local run (Windows 11 + XAMPP)

## 1. Verify prerequisites
- XAMPP with PHP 8.3 (`D:\xampp\php\php.exe`) and MariaDB (`D:\xampp\mysql`)
- Node.js 18+ with npm (`node -v`, `npm.cmd -v`)

## 2. Start the database
The project database is `timecapsule` on **port 3307** (see `D:\xampp\mysql\bin\my.ini`).
Start XAMPP MySQL from the control panel, or:

```powershell
& 'D:\xampp\mysql\bin\mysqld.exe' --defaults-file='D:\xampp\mysql\bin\my.ini'
```

Verify:

```powershell
& 'D:\xampp\php\php.exe' -r "exit((new PDO('mysql:host=127.0.0.1;port=3307;dbname=timecapsule;charset=utf8mb4','root','')) ? 0 : 1);"
```

> The unrelated `MySQL84` Windows service listens on port 3306 with a password.
> It is not used by TimeCapsule. If port 3307 is refused, start XAMPP MySQL.

## 3. Migrate and seed (additive, safe to re-run)
```powershell
cd D:\xampp\htdocs\TimeCapsule
& 'D:\xampp\php\php.exe' backend\scripts\migrate.php
& 'D:\xampp\htdocs\TimeCapsule\backend\scripts\seed.php'
```
These scripts only CREATE/ALTER/ADD data. They never drop tables or remove existing rows.

## 4. Install frontend dependencies
```powershell
cd D:\xampp\htdocs\TimeCapsule\frontend
& 'C:\Program Files\nodejs\npm.cmd' install
```
PowerShell may block `npm.ps1`; use `npm.cmd` explicitly as shown.

## 5. Run the application
Easiest: double-click **`start.bat`** in the project root. It opens two windows:
- API: `http://127.0.0.1:8000` (PHP built-in server)
- App: `http://127.0.0.1:5173` (Vite dev server; `/api` proxies to the PHP server)

Or run manually in two terminals:

```powershell
& 'D:\xampp\php\php.exe' -S 127.0.0.1:8000 -t D:\xampp\htdocs\TimeCapsule\backend\public D:\xampp\htdocs\TimeCapsule\backend\public\router.php
```
```powershell
cd D:\xampp\htdocs\TimeCapsule\frontend
& 'C:\Program Files\nodejs\npm.cmd' run dev
```

Open **http://127.0.0.1:5173**.

### Using Apache instead (optional)
Because the project sits in `htdocs`, Apache can serve the API directly at
`http://localhost/TimeCapsule/backend/public/`. To use it, set `VITE_API_TARGET`
to `http://localhost` when starting Vite, or change the proxy target in
`frontend/vite.config.ts`. PHP built-in server is recommended for development.

## 6. Demonstration accounts
| Email | Password |
|---|---|
| `demo@timecapsule.test` | `Demo@1234` |
| `alex@timecapsule.test` | `Demo@1234` |

The demo account owns the existing "TimeCapsule Smart Home" (Monastir, Tunisia),
now with six rooms and a full set of virtual devices, rules and 30 days of energy history.

## 7. Verification
```powershell
& 'D:\xampp\php\php.exe' backend\tests\smoke.php
```
Run `npm.cmd run typecheck` and `npm.cmd run build` in `frontend` for frontend checks.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `SQLSTATE[HY000] [2002]` on port 3307 | Start XAMPP MySQL, not MySQL84 |
| `SQLSTATE[HY000] [1045] Access denied` on port 3306 | Wrong server; use 3307 |
| Vite shows network error | PHP server on 8000 must be running |
| Blank page after build | Check browser console; clear localStorage `tc_token` |
| Stale data | Click the refresh action or reload; frontend polls every 5 s |

## Important note
Every sensor reading, device and energy value is **simulated**. TimeCapsule does not
connect to physical IoT hardware and never claims to.
