# Frontend workstream contract

Shared, already-written files that MUST NOT be modified by either workstream:
`frontend/src/types.ts`, `frontend/src/lib/api.ts`, `frontend/src/index.css`,
`frontend/src/main.tsx`, `frontend/package.json`, `vite.config.ts`,
`tailwind.config.js`, `postcss.config.js`, `tsconfig*.json`, `index.html`.

## UI workstream owns
```
frontend/src/App.tsx
frontend/src/context/AuthContext.tsx
frontend/src/context/AppContext.tsx
frontend/src/hooks/usePolling.ts
frontend/src/components/ui/*        (Button, Card, Modal, Field, Badge, Toast,
                                     Skeleton, EmptyState, StatCard, Toggle, ...)
frontend/src/components/layout/*    (AppShell, Sidebar, Topbar)
frontend/src/components/devices/*   (DeviceCard, DeviceControlModal, DeviceGlyph)
frontend/src/pages/*                (Login, Register, Dashboard, Homes, HomeDetail,
                                     Devices, Automation, Energy, Scenarios, Activity,
                                     Profile, NotFound)
```

### Required context APIs
```ts
useAuth(): {
  user: User | null
  token: string | null
  loading: boolean
  login(email: string, password: string): Promise<void>
  register(fullName: string, email: string, password: string): Promise<void>
  logout(): void
  refreshUser(): Promise<void>
}

useApp(): {
  homes: Home[]
  selectedHome: Home | null
  selectedHomeId: number | null
  setSelectedHomeId(id: number): void
  refreshKey: number
  refresh(): void
  loading: boolean
}

usePolling(callback: () => void | Promise<void>, intervalMs: number, enabled?: boolean): void
```
`apiClient` from `src/lib/api.ts` wraps all calls; token is managed by the interceptor.

## 3D workstream owns
```
frontend/src/components/3d/*   (HouseScene.tsx and any helpers inside this folder)
```

Exact public interface (imported by `HomeDetailPage`):
```ts
import HouseScene, { type HouseSceneProps } from '../components/3d/HouseScene'

export interface HouseSceneProps {
  rooms: Room[]
  devices: Device[]
  selectedRoomId: number | null
  selectedDeviceId: number | null
  viewMode: 'overview' | 'room'
  onSelectRoom: (id: number | null) => void
  onSelectDevice: (id: number | null) => void
  onRequestDeviceControl?: (id: number) => void
  dark?: boolean
}
export default function HouseScene(props: HouseSceneProps): JSX.Element
```

## Interaction contract
- Overview: orbit/zoom around the whole house; rooms are clickable; selected room is highlighted.
- Room view: camera focuses on the selected room; devices are large and clickable.
- Clicking a device calls `onSelectDevice(id)`; double-click calls `onRequestDeviceControl(id)` when provided.
- Device visuals reflect `isOn` and `properties` (color/brightness/targetTemperature).
- The UI layer renders the device control modal; the 3D layer never calls the API.
- House geometry derives from `room.width`, `room.depth`, `room.positionX`, `room.positionZ`;
  device positions from `positionX/Y/Z` (Y is height above floor).

## Styling
Use the CSS variables/classes already in `src/index.css` (`tc-card`, `tc-glass`,
`tc-btn-primary`, `tc-btn-ghost`, `tc-input`, `tc-label`, `tc-chip`, `tc-muted`, `tc-switch`).
Dark mode is the `dark` class on `<html>`. Tailwind arbitrary values may reference
`var(--tc-...)`. Framer Motion is available for micro-interactions.
Every screen must be responsive (mobile: sidebar collapses to a menu/drawer).
