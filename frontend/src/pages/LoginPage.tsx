import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Field, Input } from '../components/ui/Field'
import { useToast } from '../components/ui/Toast'
import { AuthVisual } from './AuthVisual'

export function LoginPage() {
  const { user, loading, login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  if (!loading && user) return <Navigate to="/app/dashboard" replace />
  const from = (location.state as { from?: string } | null)?.from ?? '/app/dashboard'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Email is required.'
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.'
    if (!password) next.password = 'Password is required.'
    setErrors(next)
    if (Object.keys(next).length) return
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      toast.success('Welcome back', 'You are signed in to TimeCapsule.')
      navigate(from, { replace: true })
    } catch (err) {
      toast.error('Sign-in failed', errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="tc-app-bg grid min-h-screen bg-[var(--tc-bg)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400 to-violet-600 text-white"><Mail size={18} /></div>
            <span className="text-lg font-extrabold text-[var(--tc-text)]">TimeCapsule</span>
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-[var(--tc-accent)]">Welcome back</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--tc-text)] sm:text-4xl">Sign in to your space</h1>
          <p className="mt-2 text-sm text-[var(--tc-muted)]">Manage your virtual home, devices and automations.</p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            <Field label="Email" error={errors.email}>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" />
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="pl-10" autoComplete="email" />
              </div>
            </Field>
            <Field label="Password" error={errors.password}>
              <div className="relative">
                <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" />
                <Input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="px-10" autoComplete="current-password" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--tc-faint)] hover:text-[var(--tc-text)]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" loading={submitting} className="w-full">Sign in <ArrowRight size={17} /></Button>
          </form>

          <div className="mt-5 rounded-2xl border border-[var(--tc-border)] bg-[var(--tc-accent-soft)]/40 p-4 text-xs text-[var(--tc-muted)]">
            <p className="font-semibold text-[var(--tc-text)]">Demo account</p>
            <p className="mt-1">demo@timecapsule.test <span className="mx-1 text-[var(--tc-faint)]">/</span> Demo@1234</p>
            <button type="button" onClick={() => { setEmail('demo@timecapsule.test'); setPassword('Demo@1234'); setErrors({}) }} className="mt-2 font-semibold text-[var(--tc-accent)]">Use demo credentials</button>
          </div>
          <p className="mt-6 text-center text-sm text-[var(--tc-muted)]">New to TimeCapsule? <Link to="/register" className="font-semibold text-[var(--tc-accent)] hover:underline">Create an account</Link></p>
        </motion.div>
      </div>
      <div className="p-4 pl-0"><AuthVisual /></div>
    </div>
  )
}
