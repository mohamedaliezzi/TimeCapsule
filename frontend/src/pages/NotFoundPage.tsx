import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Boxes, House } from 'lucide-react'
import { Button } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="tc-app-bg tc-grid-bg relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--tc-bg)] px-5">
      <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--tc-accent-soft)] blur-3xl" />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="relative z-10 max-w-lg text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-aqua-400 to-violet-600 text-white shadow-glow"><Boxes size={36} /></div>
        <p className="mt-8 bg-gradient-to-r from-[var(--tc-accent)] to-[var(--tc-violet)] bg-clip-text text-7xl font-extrabold tracking-tighter text-transparent">404</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--tc-text)]">This room doesn't exist</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--tc-muted)]">The page you're looking for was moved, renamed, or never built in this digital twin.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/app/dashboard"><Button icon={<ArrowLeft size={16} />}>Back to dashboard</Button></Link>
          <Link to="/app/homes"><Button variant="ghost" icon={<House size={16} />}>Browse homes</Button></Link>
        </div>
      </motion.div>
    </div>
  )
}
