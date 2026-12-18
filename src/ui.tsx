import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, type MotionStyle } from 'framer-motion'
import { Download, Heart, ListPlus, ListEnd, MoreVertical, Music2, PlayCircle, Trash2 } from 'lucide-react'
import { hiResArt, type HiArt, type Track } from './lib/media'
import type { Player } from './hooks/usePlayer'

export function useVisible() { // false while the tab/app is in the background → pause decorative animations
  const [v, setV] = useState(() => !document.hidden)
  useEffect(() => { const f = () => setV(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, []); return v
}
export const useMedia = (q: string) => {
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => { const l = matchMedia(q), f = () => setM(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f) }, [q]); return m
}
export function useHiArt(t?: Track) {
  const [a, setA] = useState<HiArt | null>(null)
  useEffect(() => { let dead = false; setA(null); void hiResArt(t).then((r) => { if (!dead) setA(r) }); return () => { dead = true } }, [t?.id])
  return a
}
/** `hi` = use the highest-resolution cover available (big views only; lists keep the small thumbnail). */
export function Art({ t, className = '', hi = false }: { t?: Track; className?: string; hi?: boolean }) {
  const a = useHiArt(hi ? t : undefined); const url = a?.url ?? t?.art
  return <div className={`bg-white/5 bg-cover bg-center grid place-items-center text-white/40 ${className}`} style={url ? { backgroundImage: `url(${url})`, backgroundSize: a?.bars ? 'auto 133.34%' : undefined } : undefined}>{!url && <Music2 className="w-1/3 h-1/3" />}</div>
}
type RangeProps = { value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; disabled?: boolean; vertical?: boolean; className?: string; label?: string }
export function Range({ value, min = 0, max = 1, step = 0.01, onChange, disabled, vertical, className = '', label }: RangeProps) {
  return <input aria-label={label} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(+e.target.value)}
    className={`rng ${vertical ? 'rng-v' : 'min-w-0'} ${className}`} style={{ ['--p' as string]: `${((value - min) / (max - min || 1)) * 100}%` } as CSSProperties} />
}
/** Four-point sparkle with a soft gradient + glow. */
export function Sparkle({ size = 20, active = true }: { size?: number; active?: boolean }) {
  const id = useId()
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden style={{ overflow: 'visible' }}><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4cc2ff" /><stop offset=".55" stopColor="#8b9bff" /><stop offset="1" stopColor="#d08cff" /></linearGradient></defs>
    <path d="M12 1.5C12.6 7.6 16.4 11.4 22.5 12 16.4 12.6 12.6 16.4 12 22.5 11.4 16.4 7.6 12.6 1.5 12 7.6 11.4 11.4 7.6 12 1.5Z" fill={`url(#${id})`} style={{ filter: active ? 'drop-shadow(0 0 5px rgba(160,140,255,.85))' : 'grayscale(1) opacity(.55)', transition: 'filter .3s' }} /></svg>
}
export function SparkleButton({ on, onClick, label, pulse = false }: { on: boolean; onClick: () => void; label: string; pulse?: boolean }) {
  return <motion.button aria-label={label} title={label} aria-pressed={on} onClick={onClick} whileHover={{ rotate: 90, scale: 1.12 }} whileTap={{ scale: 0.88 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}
    className="glass rounded-full p-2.5 grid place-items-center shrink-0"><motion.span animate={pulse ? { scale: [1, 1.18, 1] } : { scale: 1 }} transition={pulse ? { duration: 2.4, repeat: Infinity } : undefined}><Sparkle active={on} /></motion.span></motion.button>
}

/** ⋮ menu rendered in a portal so scrolling lists never clip it. */
export function TrackMenu({ t, P, onRemove, removeLabel = 'Remove from playlist' }: { t: Track; P: Player; onRemove?: () => void; removeLabel?: string }) {
  const [pos, setPos] = useState<CSSProperties | null>(null); const btn = useRef<HTMLButtonElement>(null); const close = () => setPos(null)
  useEffect(() => { if (!pos) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); addEventListener('scroll', close, true); addEventListener('resize', close)
    return () => { removeEventListener('keydown', k); removeEventListener('scroll', close, true); removeEventListener('resize', close) } }, [pos])
  const open = (e: React.MouseEvent) => { e.stopPropagation(); const r = btn.current!.getBoundingClientRect(); setPos({ right: Math.max(8, innerWidth - r.right), ...(r.bottom > innerHeight * 0.6 ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }) }) }
  const item = (icon: ReactNode, label: string, fn: () => void, danger?: boolean) => <button key={label} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/10 text-left text-sm ${danger ? 'text-red-300' : ''}`} onClick={(e) => { e.stopPropagation(); close(); fn() }}>{icon}{label}</button>
  return <>
    <button ref={btn} aria-label="More options" onClick={open} className="p-2 rounded-full hover:bg-white/10 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"><MoreVertical size={18} /></button>
    {createPortal(<AnimatePresence>{pos && <>
      <div className="fixed inset-0 z-[70]" onClick={(e) => { e.stopPropagation(); close() }} />
      <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.13 }} style={pos as MotionStyle} className="glass !bg-[#14141f]/95 fixed z-[71] w-56 rounded-xl p-1.5 flex flex-col shadow-2xl">
        {item(<ListPlus size={17} />, 'Add to playlist', () => P.setPickTrack(t))}
        {item(<PlayCircle size={17} />, 'Play next', () => P.enqueue(t, true))}{item(<ListEnd size={17} />, 'Add to queue', () => P.enqueue(t))}
        {item(<Heart size={17} fill={P.isLiked(t) ? 'currentColor' : 'none'} />, P.isLiked(t) ? 'Remove from Liked' : 'Add to Liked', () => P.like(t))}
        {t.kind === 'local' && item(<Download size={17} />, 'Download original', () => void P.exportTrack(t, false))}{t.kind === 'local' && item(<Download size={17} />, 'Download with EQ (MP3)', () => void P.exportTrack(t, true))}
        {onRemove && item(<Trash2 size={17} />, removeLabel, onRemove, true)}</motion.div></>}</AnimatePresence>, document.body)}
  </>
}
export function Row({ t, P, list, i, onRemove }: { t: Track; P: Player; list: Track[]; i: number; onRemove?: () => void }) {
  const on = P.cur?.id === t.id
  return <motion.div whileTap={{ scale: 0.985 }} className="group flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-colors hover:bg-white/[0.07] min-w-0 max-w-full" style={on ? { background: 'var(--accent-soft)' } : undefined} onClick={() => P.play(list, i)}>
    <Art t={t} className="w-12 h-12 rounded-lg shrink-0" />
    <div className="min-w-0 flex-1"><div className={`truncate ${on ? 'text-[var(--acc)] font-medium' : ''}`}>{t.title}{t.auto && <span className="ml-2 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded align-middle text-[var(--acc)]" style={{ background: 'color-mix(in srgb, var(--acc) 22%, transparent)' }}>Autoplay</span>}</div><div className="truncate text-sm text-white/55">{t.artist}</div></div>
    <div onClick={(e) => e.stopPropagation()}><TrackMenu t={t} P={P} onRemove={onRemove} /></div>
  </motion.div>
}
export const Chip = ({ children, on, ...p }: { children: ReactNode; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <motion.button whileTap={{ scale: 0.95 }} {...(p as object)} className={`px-4 py-2 rounded-full text-sm whitespace-nowrap border ${on ? 'bg-white text-black border-white' : 'border-white/15 hover:bg-white/10'} ${p.className || ''}`}>{children}</motion.button>
export const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) =>
  <button role="switch" aria-checked={on} onClick={() => set(!on)} className={`w-12 h-7 rounded-full relative shrink-0 ${on ? 'bg-[var(--acc)]' : 'bg-white/20'}`}><motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className="absolute top-1 w-5 h-5 rounded-full bg-white" style={{ left: on ? 24 : 4 }} /></button>