import { motion } from 'framer-motion'
import { Heart, Home, Library, Search, Sparkles } from 'lucide-react'

const ITEMS = [['home', 'Home', Home], ['search', 'Search', Search], ['library', 'Library', Library], ['liked', 'Liked', Heart], ['wrapped', 'Wrapped', Sparkles]] as const
/** Floating "Liquid Glass" tab bar. The fixed wrapper spans the viewport (left/right 0, never 100vw); the glass card inside is clamped to it. */
export function LiquidNav({ view, go }: { view: string; go: (v: string) => void }) {
  return <div className="fixed inset-x-0 z-30 px-3 pointer-events-none bottom-[calc(env(safe-area-inset-bottom)+8px)]">
    <nav aria-label="Primary" className="lg-glass relative pointer-events-auto mx-auto w-full max-w-[560px] rounded-[34px] p-1.5 flex gap-0.5">
      {ITEMS.map(([id, label, Ic]) => { const on = view === id
        return <button key={id} onClick={() => go(id)} aria-label={label} aria-current={on ? 'page' : undefined} className="relative flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2 rounded-[28px]" style={{ color: on ? 'var(--accent)' : 'rgba(255,255,255,.72)' }}>
          {on && <motion.span layoutId="lgpill" className="absolute inset-0 rounded-[28px] lg-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <Ic size={22} strokeWidth={on ? 2.4 : 2} className="relative" /><span className="relative text-[10px] font-medium truncate max-w-full px-0.5">{label}</span></button> })}
    </nav></div>
}
