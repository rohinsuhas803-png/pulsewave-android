import { AnimatePresence, motion } from 'framer-motion'
import { useHiArt } from './ui'
import type { Player } from './hooks/usePlayer'

/** Full-screen blurred cover art + palette glow behind the UI; cross-fades when the song changes. "Reduce visual effects" drops the image and keeps a still gradient. */
export function Ambient({ P, rve, strong = false, className = '' }: { P: Player; rve: boolean; strong?: boolean; className?: string }) {
  const a = useHiArt(P.cur); const url = a?.url ?? P.cur?.art
  return <div aria-hidden className={`pointer-events-none absolute inset-0 w-full max-w-full overflow-hidden ${className}`} style={{ contain: 'paint', clipPath: 'inset(0)' }}>
    <div className="absolute inset-0" style={{ background: 'radial-gradient(70% 55% at 15% 0%, var(--tint), transparent 70%), radial-gradient(60% 50% at 100% 100%, var(--accent-soft), transparent 70%)' }} />
    {!rve && <><div className="drift absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 12% 8%, var(--m1), transparent 70%), radial-gradient(55% 55% at 92% 18%, var(--m2), transparent 70%)' }} />
      <div className="drift2 absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 18% 96%, var(--m3), transparent 70%), radial-gradient(55% 50% at 88% 88%, var(--m4), transparent 70%)' }} /></>}
    {!rve && <AnimatePresence>{url && <motion.div key={url} initial={{ opacity: 0 }} animate={{ opacity: strong ? 0.45 : 0.3 }} exit={{ opacity: 0 }} transition={{ duration: 1.2, ease: 'easeInOut' }}
      className="absolute inset-0 bg-cover bg-center will-change-[opacity]" style={{ backgroundImage: `url(${url})`, filter: `blur(${strong ? 50 : 70}px) saturate(1.7)`, transform: 'scale(1.12) translateZ(0)' }} />}</AnimatePresence>}
    <div className="absolute inset-0 bg-gradient-to-b from-[#07070d]/35 via-[#07070d]/55 to-[#07070d]/90" />
  </div>
}
