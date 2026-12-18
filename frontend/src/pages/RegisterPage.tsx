import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/api'
import { Button } from '../components/ui/Button'
import { Field, Input } from '../components/ui/Field'
import { useToast } from '../components/ui/Toast'
import { AuthVisual } from './AuthVisual'

export function RegisterPage() {
  const { user, loading, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (!loading && user) return <Navigate to="/app/dashboard" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.'
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Password must be at least 8 characters.'
    if (confirm !== password) next.confirm = 'Passwords do not match.'
    setErrors(next)
    if (Object.keys(next).length) return
    setSubmitting(true)
    try {
      await register(fullName.trim(), email.trim(), password)
      toast.success('Account created', 'Your virtual home workspace is ready.')
      navigate('/app/dashboard', { replace: true })
    } catch (err) {
      toast.error('Registration failed', errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="tc-app-bg grid min-h-screen bg-[var(--tc-bg)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400 to-violet-600 text-white"><UserRound size={18} /></div>
            <span className="text-lg font-extrabold text-[var(--tc-text)]">TimeCapsule</span>
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-[var(--tc-accent)]">Get started</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--tc-text)] sm:text-4xl">Create your workspace</h1>
          <p className="mt-2 text-sm text-[var(--tc-muted)]">Build a home, add devices and explore automation in minutes.</p>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <Field label="Full name" error={errors.fullName}>
              <div className="relative"><UserRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" /><Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alex Morgan" className="pl-10" autoComplete="name" /></div>
            </Field>
            <Field label="Email" error={errors.email}>
              <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" /><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="pl-10" autoComplete="email" /></div>
            </Field>
            <Field label="Password" error={errors.password} hint="Minimum 8 characters">
              <div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" /><Input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="px-10" autoComplete="new-password" /><button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            </Field>
            <Field label="Confirm password" error={errors.confirm}>
              <div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tc-faint)]" /><Input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" className="pl-10" autoComplete="new-password" /></div>
            </Field>
            <Button type="submit" size="lg" loading={submitting} className="w-full">Create account <ArrowRight size={17} /></Button>
          </form>
          <p className="mt-6 text-center text-sm text-[var(--tc-muted)]">Already have an account? <Link to="/login" className="font-semibold text-[var(--tc-accent)] hover:underline">Sign in</Link></p>
        </motion.div>
      </div>
      <div className="p-4 pl-0"><AuthVisual /></div>
    </div>
  )
}
