import { useState, type FormEvent } from 'react'
import { CalendarDays, CircleUserRound, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiClient, errorMessage } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Input } from '../components/ui/Field'
import { useToast } from '../components/ui/Toast'

export function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const toast = useToast()
  const [profile, setProfile] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '' })
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({})
  const [passErrors, setPassErrors] = useState<Record<string, string>>({})
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (profile.fullName.trim().length < 2) next.fullName = 'Enter your full name.'
    if (!/^\S+@\S+\.\S+$/.test(profile.email)) next.email = 'Enter a valid email address.'
    setProfileErrors(next)
    if (Object.keys(next).length) return
    setSavingProfile(true)
    try {
      await apiClient.put('/auth/profile', { fullName: profile.fullName.trim(), email: profile.email.trim() })
      await refreshUser()
      toast.success('Profile updated', 'Your account details were saved.')
    } catch (err) {
      toast.error('Unable to update profile', errorMessage(err))
    } finally { setSavingProfile(false) }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!passwords.currentPassword) next.currentPassword = 'Enter your current password.'
    if (passwords.newPassword.length < 8) next.newPassword = 'New password must be at least 8 characters.'
    if (passwords.confirm !== passwords.newPassword) next.confirm = 'Passwords do not match.'
    setPassErrors(next)
    if (Object.keys(next).length) return
    setSavingPassword(true)
    try {
      await apiClient.post('/auth/password', { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword })
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' })
      toast.success('Password changed', 'Use your new password next time you sign in.')
    } catch (err) {
      toast.error('Unable to change password', errorMessage(err))
    } finally { setSavingPassword(false) }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div><p className="text-xs font-bold uppercase tracking-[0.24em] text-[var(--tc-accent)]">Account</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--tc-text)] sm:text-3xl">Profile</h1><p className="mt-1 text-sm text-[var(--tc-muted)]">Manage your account details and security.</p></div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400 to-violet-600 text-xl font-bold text-white">{user?.fullName?.charAt(0).toUpperCase() ?? '?'}</div>
          <div><h2 className="text-lg font-semibold text-[var(--tc-text)]">{user?.fullName}</h2><p className="text-sm text-[var(--tc-muted)]">{user?.email}</p></div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--tc-border)] p-3 text-xs text-[var(--tc-muted)]"><Mail size={15} />{user?.email}</div>
          <div className="flex items-center gap-2 rounded-xl border border-[var(--tc-border)] p-3 text-xs text-[var(--tc-muted)]"><CalendarDays size={15} />Joined {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</div>
          <div className="flex items-center gap-2 rounded-xl border border-[var(--tc-border)] p-3 text-xs text-[var(--tc-muted)]"><ShieldCheck size={15} />Workspace owner</div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2"><CircleUserRound size={18} className="text-[var(--tc-accent)]" /><h2 className="text-base font-semibold text-[var(--tc-text)]">Edit profile</h2></div>
          <form onSubmit={saveProfile} className="space-y-4">
            <Field label="Full name" error={profileErrors.fullName}><Input value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} /></Field>
            <Field label="Email" error={profileErrors.email}><Input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></Field>
            <Button type="submit" loading={savingProfile}>Save profile</Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2"><KeyRound size={18} className="text-[var(--tc-violet)]" /><h2 className="text-base font-semibold text-[var(--tc-text)]">Change password</h2></div>
          <form onSubmit={changePassword} className="space-y-4">
            <Field label="Current password" error={passErrors.currentPassword}><Input type="password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
            <Field label="New password" error={passErrors.newPassword} hint="At least 8 characters"><Input type="password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} autoComplete="new-password" /></Field>
            <Field label="Confirm new password" error={passErrors.confirm}><Input type="password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} autoComplete="new-password" /></Field>
            <Button type="submit" variant="ghost" loading={savingPassword}>Update password</Button>
          </form>
        </Card>
      </div>

      <Card className="border-[color:color-mix(in_srgb,var(--tc-warning)_25%,transparent)] p-5">
        <p className="text-sm font-semibold text-[var(--tc-text)]">About simulated data</p>
        <p className="mt-2 text-xs leading-relaxed text-[var(--tc-muted)]">TimeCapsule is a virtual smart-home simulator. No physical devices are connected. Device states, sensor readings, energy figures and automation events are generated and stored by the backend for demonstration purposes.</p>
      </Card>
    </div>
  )
}
