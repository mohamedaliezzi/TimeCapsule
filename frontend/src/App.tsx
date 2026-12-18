import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppProvider } from './context/AppContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './components/ui/Toast'
import { AppShell } from './components/layout/AppShell'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomesPage } from './pages/HomesPage'
import { HomeDetailPage } from './pages/HomeDetailPage'
import { DevicesPage } from './pages/DevicesPage'
import { AutomationPage } from './pages/AutomationPage'
import { EnergyPage } from './pages/EnergyPage'
import { ScenariosPage } from './pages/ScenariosPage'
import { ActivityPage } from './pages/ActivityPage'
import { ProfilePage } from './pages/ProfilePage'
import { NotFoundPage } from './pages/NotFoundPage'

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[var(--tc-bg)]"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--tc-accent)] border-t-transparent" /></div>
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[var(--tc-bg)]"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--tc-accent)] border-t-transparent" /></div>
  }
  if (user) return <Navigate to="/app/dashboard" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
            <Route element={<Protected><AppShell /></Protected>}>
              <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />
              <Route path="/app/dashboard" element={<DashboardPage />} />
              <Route path="/app/homes" element={<HomesPage />} />
              <Route path="/app/homes/:homeId" element={<HomeDetailPage />} />
              <Route path="/app/devices" element={<DevicesPage />} />
              <Route path="/app/automation" element={<AutomationPage />} />
              <Route path="/app/energy" element={<EnergyPage />} />
              <Route path="/app/scenarios" element={<ScenariosPage />} />
              <Route path="/app/activity" element={<ActivityPage />} />
              <Route path="/app/profile" element={<ProfilePage />} />
            </Route>
            <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ToastProvider>
      </AppProvider>
    </AuthProvider>
  )
}
