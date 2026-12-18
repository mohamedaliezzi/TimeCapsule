import { motion } from 'framer-motion'
import { Activity, DoorOpen, Lamp, Lock, Thermometer, Zap } from 'lucide-react'

export function AuthVisual() {
  return (
    <div className="relative hidden h-full min-h-[560px] w-full overflow-hidden rounded-[32px] border border-white/10 bg-[#070b18] lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="absolute inset-0 bg-[radial-gradient(700px_500px_at_20%_10%,rgba(34,211,238,.2),transparent_60%),radial-gradient(600px_500px_at_90%_90%,rgba(139,92,246,.25),transparent_60%)]" />
      <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'linear-gradient(rgba(148,163,184,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,.08) 1px,transparent 1px)', backgroundSize: '38px 38px' }} />
      <div className="relative">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-aqua-400 to-violet-600 text-white shadow-glow"><Zap size={22} /></div>
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white">TimeCapsule</p>
            <p className="text-[10px] uppercase tracking-[0.25em] text-white/40">Virtual smart living</p>
          </div>
        </div>
        <h2 className="mt-14 max-w-lg text-4xl font-bold leading-tight tracking-tight text-white">Your home,<br /><span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">perfectly simulated.</span></h2>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-white/55">Design rooms, place devices, automate routines and watch energy flow — all in a living digital twin powered by real data.</p>
      </div>

      <div className="relative mx-auto w-full max-w-md">
        <div className="relative aspect-[4/3] rounded-3xl border border-white/10 bg-white/[.03] p-6 backdrop-blur-xl">
          <div className="absolute inset-6 rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400/[.06] to-violet-500/[.06]" />
          <div className="absolute left-10 top-10 h-[45%] w-[55%] rounded-2xl border border-cyan-300/30 bg-cyan-400/[.08]" />
          <div className="absolute bottom-10 right-10 h-[35%] w-[40%] rounded-2xl border border-violet-300/30 bg-violet-400/[.10]" />
          {[
            { icon: Lamp, top: '22%', left: '30%', c: '#fbbf24' },
            { icon: Thermometer, top: '62%', left: '22%', c: '#fb7185' },
            { icon: DoorOpen, top: '70%', left: '66%', c: '#34d399' },
            { icon: Lock, top: '34%', left: '72%', c: '#a78bfa' },
            { icon: Activity, top: '48%', left: '50%', c: '#22d3ee' },
          ].map(({ icon: Icon, top, left, c }, i) => (
            <motion.div key={i} className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-[#0d1426] shadow-lg" style={{ top, left }} animate={{ y: [0, -5, 0] }} transition={{ duration: 3.5, delay: i * 0.35, repeat: Infinity }}>
              <Icon size={17} style={{ color: c }} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            </motion.div>
          ))}
          <div className="absolute bottom-4 left-6 flex items-center gap-2 text-[10px] uppercase tracking-widest text-white/40"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Live digital twin</div>
        </div>
      </div>

      <div className="relative flex gap-8 text-xs text-white/45">
        <span>21 rooms simulated</span><span>Automation engine</span><span>Energy analytics</span>
      </div>
    </div>
  )
}
