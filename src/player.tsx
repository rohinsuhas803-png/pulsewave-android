import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useDragControls, type MotionStyle } from 'framer-motion'
import { Airplay, MessageSquareQuote, Star, Volume1, ListPlus, ChevronDown, ExternalLink, Heart, ListMusic, Maximize2, Mic2, MoreHorizontal, Pause, Play, Repeat, RotateCcw, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Volume2, X } from 'lucide-react'
import { Ambient } from './ambient'
import { Art, Chip, Range, Row, Sparkle, Toggle, useMedia, useVisible } from './ui'
import { FLAT, LABELS, PRESETS } from './lib/fx'
import { fmt } from './lib/media'
import { isAndroidApp } from './lib/config'
import type { Player } from './hooks/usePlayer'

const spring = { type: 'spring', damping: 32, stiffness: 320 } as const
export function Transport({ P, big }: { P: Player; big?: boolean }) {
  const b = 'p-2 rounded-full hover:bg-white/10 active:scale-90 transition-transform'
  return <div className={`flex items-center max-w-full ${big ? 'gap-2 min-[400px]:gap-5 sm:gap-7' : 'gap-3'}`}>
    <button aria-label="Shuffle" className={b} style={{ color: P.shuf ? 'var(--acc)' : undefined }} onClick={() => P.setShuf(!P.shuf)}><Shuffle size={18} /></button>
    <button aria-label="Previous" className={b} onClick={P.prev}><SkipBack size={big ? 26 : 20} fill="currentColor" /></button>
    <motion.button aria-label={P.playing ? 'Pause' : 'Play'} whileTap={{ scale: 0.9 }} whileHover={{ scale: 1.06 }} onClick={P.toggle} className={`grid place-items-center rounded-full bg-white text-black ${big ? 'w-16 h-16' : 'w-10 h-10'}`}>{P.playing ? <Pause size={big ? 28 : 18} fill="currentColor" /> : <Play size={big ? 28 : 18} fill="currentColor" className="ml-0.5" />}</motion.button>
    <button aria-label="Next" className={b} onClick={() => P.next()}><SkipForward size={big ? 26 : 20} fill="currentColor" /></button>
    <button aria-label="Repeat" className={b} style={{ color: P.rep ? 'var(--acc)' : undefined }} onClick={() => P.setRep(!P.rep)}><Repeat size={18} /></button>
  </div>
}
const Scrub = ({ P }: { P: Player }) => <div className="flex items-center gap-3 w-full text-xs text-white/55 tabular-nums"><span className="w-9 text-right">{fmt(P.time)}</span><Range label="Seek" value={P.time} max={P.dur || 1} step={0.25} onChange={P.seek} /><span className="w-9">{fmt(P.dur)}</span></div>

export function MiniPlayer({ P, onOpen, onSound, onLyrics, liquid }: { P: Player; onOpen: () => void; onSound: () => void; onLyrics: (t: string) => void; liquid?: boolean }) {
  const mobile = useMedia('(max-width:639px)'); const c = P.cur; const lg = !!liquid && mobile; if (!c) return null
  const pct = P.dur ? (P.time / P.dur) * 100 : 0
  const card = <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring}
    drag={mobile ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} onDragEnd={(_, i) => { if (i.offset.x < -80) P.next(); else if (i.offset.x > 80) P.prev() }}
    style={lg ? { backgroundImage: 'radial-gradient(130% 240% at 0% 50%, var(--accent-soft), transparent 70%), linear-gradient(135deg, rgba(255,255,255,.2), rgba(255,255,255,.04) 45%, rgba(255,255,255,.1))' } : { backgroundImage: 'linear-gradient(90deg, var(--accent-soft), transparent 65%)', boxShadow: '0 10px 40px -14px var(--glow-color)' }}
    className={lg ? 'lg-glass relative pointer-events-auto mx-auto w-full max-w-[560px] rounded-full pl-2.5 pr-2 py-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2' : 'glass fixed z-30 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] inset-x-2 sm:bottom-3 sm:left-[88px] lg:left-[256px] sm:right-3 rounded-2xl px-3 py-2 sm:px-4 grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-1'}>
    <button onClick={onOpen} className="flex items-center gap-3 min-w-0 text-left"><Art t={c} className="w-11 h-11 sm:w-14 sm:h-14 rounded-lg shrink-0" /><div className="min-w-0"><div className="truncate font-medium">{c.title}</div><div className="truncate text-sm text-white/55">{c.artist}</div></div></button>
    <div className="sm:hidden flex items-center gap-1"><button aria-label="Play/Pause" className={lg ? 'w-11 h-11 grid place-items-center rounded-full' : 'w-10 h-10 grid place-items-center rounded-full bg-white text-black'} onClick={P.toggle}>{P.playing ? <Pause size={lg ? 24 : 18} fill="currentColor" /> : <Play size={lg ? 24 : 18} fill="currentColor" className="ml-0.5" />}</button>
      {lg && <button aria-label="Next" className="w-11 h-11 grid place-items-center rounded-full" onClick={() => void P.next()}><SkipForward size={22} fill="currentColor" /></button>}</div>
    <div className="hidden sm:flex flex-col items-center gap-1 min-w-0"><Transport P={P} /><Scrub P={P} /></div>
    <div className="hidden lg:flex justify-end items-center gap-3">
      <button aria-label="Like" onClick={() => P.like(c)}><Heart size={18} fill={P.isLiked(c) ? 'var(--acc)' : 'none'} color={P.isLiked(c) ? 'var(--acc)' : 'currentColor'} /></button>
      <button aria-label="Lyrics" onClick={() => { onLyrics('Lyrics'); onOpen() }}><Mic2 size={18} /></button><button aria-label="Queue" onClick={() => { onLyrics('Up next'); onOpen() }}><ListMusic size={18} /></button>
      <button aria-label="Sound" onClick={onSound}><SlidersHorizontal size={18} /></button><Volume2 size={18} className="text-white/60" /><div className="w-24"><Range label="Volume" value={P.vol} onChange={P.setVol} /></div>
      <button aria-label="Expand" onClick={onOpen}><Maximize2 size={18} /></button></div>
    <div className={`${lg ? 'hidden' : 'sm:hidden'} col-span-2 h-[3px] rounded bg-white/15 overflow-hidden`}><div className="h-full bg-[var(--acc)]" style={{ width: `${pct}%` }} /></div>
  </motion.div>
  return lg ? <div className="fixed inset-x-0 z-30 px-3 pointer-events-none bottom-[calc(env(safe-area-inset-bottom)+86px)]">{card}</div> : card
}

type Lyric = { name: string; css: React.CSSProperties; glow: boolean; colors: boolean }
function Lyrics({ P, rm, rve, lyric, size }: { P: Player; rm: boolean; rve: boolean; lyric: Lyric; size: number }) {
  const box = useRef<HTMLDivElement>(null); const L = P.lyr
  const idx = L && L !== 'loading' && L.lines.length ? L.lines.findLastIndex(([t]) => t <= P.time + 0.2) : -1
  const still = isAndroidApp()
  useEffect(() => { // locked view: move only when the active line leaves the visible area, not on every line change
    const el = box.current?.querySelector<HTMLElement>('[data-cur="1"]'); if (!el) return
    if (still && box.current) { const b = box.current.getBoundingClientRect(), r = el.getBoundingClientRect(); if (r.top >= b.top && r.bottom <= b.bottom) return; el.scrollIntoView({ block: 'center', behavior: 'auto' }); return }
    el.scrollIntoView({ block: 'center', behavior: rm ? 'auto' : 'smooth' })
  }, [idx, rm])
  if (L === 'loading') return <p className="text-white/50 text-center">Looking for lyrics…</p>
  if (!L) return <p className="text-white/55 text-center text-sm">No lyrics for this one yet <button className="ml-2 inline-flex items-center gap-1 underline underline-offset-4" onClick={() => void P.loadLyr()}><RotateCcw size={12} />Look again</button></p>
  if (!L.lines.length) return <div ref={box} className="h-full overflow-y-auto thin-scroll text-center py-4 px-2"><pre className="whitespace-pre-wrap break-words font-sans text-lg text-white/80">{L.plain}</pre></div>
  const fancy = !rm && !rve // blur depth + karaoke wipe
  const start = idx >= 0 ? L.lines[idx][0] : 0, end = idx >= 0 && L.lines[idx + 1] ? L.lines[idx + 1][0] : start + 5
  const fill = idx >= 0 ? Math.min(100, Math.max(0, ((P.time - start) / Math.max(0.5, end - start)) * 100)) : 0
  return <div ref={box} className="h-full overflow-y-auto thin-scroll text-center space-y-4 py-[30%] px-2" style={{ ['--lk' as string]: size / 100 } as React.CSSProperties}>{L.lines.map(([, l], i) => {
    const d = Math.abs(i - idx), on = i === idx, past = idx >= 0 && i < idx
    return <motion.p key={i} data-cur={on ? 1 : 0} initial={false}
      animate={still ? { opacity: on ? 1 : d === 1 ? 0.62 : d === 2 ? 0.42 : 0.26 } : { opacity: on ? 1 : d === 1 ? 0.62 : d === 2 ? 0.42 : 0.26, scale: rm ? 1 : on ? 1.07 : 1, y: rm ? 0 : on ? 0 : past ? -2 : 2, filter: fancy ? `blur(${on ? 0 : Math.min(d, 4) * 0.6}px)` : 'blur(0px)' }}
      transition={still ? { duration: 0.3 } : { type: 'spring', stiffness: 170, damping: 24 }} className="lyr-line font-semibold leading-snug break-words origin-center"
      style={{ ...lyric.css, ...(on && lyric.glow && lyric.colors && !rve ? { textShadow: '0 0 26px var(--glow-color)' } : {}),
        ...(fancy && on ? { ['--fill' as string]: `${fill}%`, backgroundImage: 'linear-gradient(90deg, #fff var(--fill), rgba(255,255,255,.45) var(--fill))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', transition: '--fill .25s linear' } : {}) } as MotionStyle}>{l || '♪'}</motion.p> })}</div>
}

const GlassPill = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) =>
  <button aria-label={label} onClick={onClick} className="lg-glass relative w-9 h-9 rounded-full grid place-items-center active:scale-90 transition-transform shrink-0">{children}</button>

/** Apple Music-style Now Playing: big sharp cover, left-aligned title + glass pills, scrubber with remaining time, large transport, volume, quote / output / queue row. */
export function NowPlaying({ open, onClose, tab, setTab, P, onSound, rm, rve, lyric, size }: { open: boolean; onClose: () => void; tab: string; setTab: (t: string) => void; P: Player; onSound: () => void; rm: boolean; rve: boolean; lyric: Lyric; size: number }) {
  const mobile = useMedia('(max-width:639px)'); const [menu, setMenu] = useState(false); const c = P.cur; const dc = useDragControls() // sheet drags from the header/art only, so lyrics + queue can still scroll
  const still = isAndroidApp() // Android: fixed layout, no bounce, no music-synced movement
  const mode = tab === 'Lyrics' ? 'Lyrics' : tab === 'Up next' ? 'Up next' : 'Player'; const panel = mode === 'Up next' ? 'Up next' : 'Lyrics'
  const item = 'px-3 py-2.5 rounded-lg hover:bg-white/10 text-left text-sm'
  const head = c && <div className="min-w-0 flex-1 text-left"><div className="text-xl sm:text-2xl font-bold truncate">{c.title}</div><div className="truncate text-lg" style={{ color: 'var(--accent)' }}>{c.artist}</div></div>
  const pills = c && <><GlassPill label="Favorite" onClick={() => P.like(c)}><Star size={18} fill={P.isLiked(c) ? 'currentColor' : 'none'} /></GlassPill>
    <div className="relative"><GlassPill label="More" onClick={() => setMenu(!menu)}><MoreHorizontal size={18} /></GlassPill>
      <AnimatePresence>{menu && <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} className="glass !bg-[#14141f]/95 absolute right-0 top-full mt-2 rounded-xl p-1.5 flex flex-col w-56 z-20">
        <button className={`${item} inline-flex items-center gap-2`} onClick={() => { setMenu(false); P.setPickTrack(c) }}><ListPlus size={15} />Add to playlist</button>
        <button className={item} onClick={() => { P.setShuf(!P.shuf); setMenu(false) }}>Shuffle: {P.shuf ? 'on' : 'off'}</button><button className={item} onClick={() => { P.setRep(!P.rep); setMenu(false) }}>Repeat: {P.rep ? 'on' : 'off'}</button>
        <button className={item} onClick={() => { setMenu(false); void P.exportTrack(c, false) }}>Download original</button><button className={item} onClick={() => { setMenu(false); void P.exportTrack(c, true) }}>Download with EQ (MP3)</button>
        {c.kind === 'yt' && c.ytId && <a className={`${item} inline-flex gap-2 items-center`} target="_blank" rel="noreferrer" href={`https://www.youtube.com/watch?v=${c.ytId}`}>Open on YouTube <ExternalLink size={13} /></a>}</motion.div>}</AnimatePresence></div></>
  const glyph = 'active:scale-90 transition-transform'
  const controls = (compact: boolean) => c && <div className="w-full max-w-md mx-auto min-w-0">
    {!compact && <div className="flex items-center gap-3 min-w-0 mb-4">{head}{pills}</div>}
    <Range label="Seek" value={P.time} max={P.dur || 1} step={0.25} onChange={P.seek} />
    <div className="flex justify-between text-xs text-white/60 tabular-nums mt-1.5"><span>{fmt(P.time)}</span><span>-{fmt(Math.max(0, P.dur - P.time))}</span></div>
    <div className="flex items-center justify-center gap-10 sm:gap-12 my-4"><button aria-label="Previous" className={glyph} onClick={P.prev}><SkipBack size={38} fill="currentColor" /></button>
      <motion.button aria-label={P.playing ? 'Pause' : 'Play'} whileTap={{ scale: 0.86 }} onClick={P.toggle} className={still ? 'rounded-full pw-neon-ring' : undefined}>{P.playing ? <Pause size={54} fill="currentColor" /> : <Play size={54} fill="currentColor" />}</motion.button>
      <button aria-label="Next" className={glyph} onClick={() => void P.next()}><SkipForward size={38} fill="currentColor" /></button></div>
    <div className="flex items-center gap-3 text-white/70"><Volume1 size={18} className="shrink-0" /><Range label="Volume" value={P.vol} onChange={P.setVol} /><Volume2 size={18} className="shrink-0" /></div>
    <div className="flex items-center justify-between px-6 mt-5 text-white/75"><button aria-label="Lyrics" className={glyph} style={{ color: mode === 'Lyrics' ? 'var(--accent)' : undefined }} onClick={() => setTab(mode === 'Lyrics' ? 'Player' : 'Lyrics')}><MessageSquareQuote size={22} /></button>
      <button aria-label="Audio output" className={glyph} onClick={P.pickOutput}><Airplay size={22} /></button>
      <button aria-label="Queue" className={glyph} style={{ color: mode === 'Up next' ? 'var(--accent)' : undefined }} onClick={() => setTab(mode === 'Up next' ? 'Player' : 'Up next')}><ListMusic size={22} /></button></div></div>
  const artBlock = c && <motion.div animate={{ scale: still || P.playing || rm ? 1 : 0.9 }} transition={{ duration: rm ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }} className="w-[min(100%,44vh,420px)] sm:w-[min(100%,46vh,440px)] aspect-square"><Art t={c} hi className="w-full h-full rounded-[20px] shadow-[0_30px_80px_-24px_rgba(0,0,0,.75)]" /></motion.div>
  const panelBody = panel === 'Lyrics' ? <div className="h-full" style={{ maskImage: 'linear-gradient(transparent, #000 12%, #000 88%, transparent)', WebkitMaskImage: 'linear-gradient(transparent, #000 12%, #000 88%, transparent)' }}><Lyrics P={P} rm={rm} rve={rve} lyric={lyric} size={size} /></div>
    : <div className="h-full flex flex-col"><div className="flex items-center gap-3 pb-3 text-sm"><Sparkle size={18} active={P.autoplay} /><span className="flex-1 min-w-0">Autoplay <span className="text-white/50">— keeps similar songs coming</span></span><Toggle on={P.autoplay} set={P.setAutoplay} /></div>
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll">{P.queue.map((t, i) => <Row key={t.id + i} t={t} P={P} list={P.queue} i={i} />)}</div></div>
  return <AnimatePresence>{open && c && <motion.div key="np" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={still ? { duration: 0.24, ease: [0.22, 1, 0.36, 1] } : spring}
    drag={mobile ? 'y' : false} dragControls={dc} dragListener={false} dragConstraints={still ? { top: 0, bottom: 900 } : { top: 0, bottom: 0 }} dragElastic={still ? 0 : { top: 0, bottom: 0.6 }} dragTransition={still ? { bounceStiffness: 2000, bounceDamping: 200 } : undefined} onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose() }}
    className={`fixed inset-0 z-40 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-hidden ${still ? 'pw-fs' : ''}`} style={{ background: '#07070d' }}>
    <Ambient P={P} rve={rve} strong className="-z-10" />
    <div onPointerDown={(e) => mobile && dc.start(e)} style={{ touchAction: 'none' }} className="flex items-center gap-3 px-4 sm:px-8 h-14 shrink-0"><button aria-label="Close" onClick={onClose} className="p-2 -ml-2 rounded-full hover:bg-white/10"><ChevronDown /></button>
      <div className="flex-1 min-w-0 flex justify-center"><span className="sm:hidden w-9 h-[5px] rounded-full bg-white/40" /><span className="hidden sm:block text-sm text-white/60 truncate">Playing from <b className="text-white">{c.artist}</b></span></div>
      {lyric.name !== 'Classic' && <span className="text-xs px-3 py-1 rounded-full bg-white/10 border border-white/15 shrink-0">{lyric.name}</span>}
      <button aria-label="Sound" onClick={onSound} className="p-2 rounded-full hover:bg-white/10 shrink-0"><SlidersHorizontal size={20} /></button></div>
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={still ? { delay: 0.12, duration: 0.3, ease: 'easeOut' } : { delay: 0.12, type: 'spring', damping: 26, stiffness: 240 }} className="flex-1 min-h-0 min-w-0 flex flex-col">
      {mobile ? <div className="flex-1 min-h-0 flex flex-col px-5 pb-4">
        {mode === 'Player' ? <><div onPointerDown={(e) => dc.start(e)} style={{ touchAction: 'none' }} className="flex-1 min-h-0 flex items-center justify-center py-2">{artBlock}</div>{controls(false)}</>
          : <><div className="flex items-center gap-3 pb-3 min-w-0"><Art t={c} hi className="w-14 h-14 rounded-xl shrink-0" />{head}{pills}</div><div className="flex-1 min-h-0">{panelBody}</div>{controls(true)}</>}</div>
        : <div className="flex-1 min-h-0 grid grid-cols-2 gap-10 lg:gap-16 px-8 lg:px-16 pb-8 items-center"><div className="flex flex-col items-center justify-center min-w-0 gap-6">{artBlock}{controls(false)}</div>
          <div className="flex flex-col min-h-0 h-full min-w-0"><div className="flex gap-6 border-b border-white/10 mb-3">{['Lyrics', 'Up next'].map((t) => <button key={t} onClick={() => setTab(t)} className={`pb-2 -mb-px border-b-2 ${panel === t ? 'border-[var(--accent)] text-white' : 'border-transparent text-white/50'}`}>{t}</button>)}</div><div className="flex-1 min-h-0">{panelBody}</div></div></div>}
    </motion.div></motion.div>}</AnimatePresence>
}

export function SoundDrawer({ open, onClose, P }: { open: boolean; onClose: () => void; P: Player }) {
  const mobile = useMedia('(max-width:639px)'); const f = P.fx, dis = P.isYt
  const sl = (k: 'slow' | 'speed' | 'pitch' | 'reverb' | 'bass' | 'drive', l: string, min: number, max: number, step: number, fm: (v: number) => string, off = false) =>
    <label className="block text-xs min-w-0"><span className="flex justify-between gap-2 mb-2 text-white/70"><span className="truncate">{l}</span><b className="text-white shrink-0">{fm(f[k])}</b></span><Range label={l} value={f[k]} min={min} max={max} step={step} disabled={off} onChange={(v) => P.setFx({ [k]: v })} /></label>
  return <AnimatePresence>{open && <>
    <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[45] bg-black/40 sm:bg-transparent" onClick={onClose} />
    <motion.aside key="sd" initial={mobile ? { y: '100%' } : { x: '110%' }} animate={{ x: 0, y: 0 }} exit={mobile ? { y: '100%' } : { x: '110%' }} transition={spring}
      className="glass !bg-[#10101a]/90 fixed z-50 inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl sm:rounded-3xl sm:inset-x-auto sm:right-4 sm:top-4 sm:bottom-4 sm:w-[430px] sm:max-h-none overflow-y-auto overflow-x-hidden thin-scroll p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 mb-4"><h3 className="text-xl font-semibold">Sound</h3><Toggle on={f.on} set={(v) => P.setFx({ on: v })} /><div className="flex-1" />
        <button aria-label="Reset" className="p-2 rounded-full hover:bg-white/10" onClick={() => P.usePreset('Flat')}><RotateCcw size={17} /></button><button aria-label="Close" className="p-2 rounded-full hover:bg-white/10" onClick={onClose}><X size={19} /></button></div>
      <div className="flex flex-wrap gap-2 mb-4">{Object.keys(PRESETS).map((n) => <Chip key={n} on={P.preset === n} onClick={() => P.usePreset(n)} className="!px-3 !py-1.5">{n}</Chip>)}</div>
      {dis && <p className="text-xs text-white/55 mb-3">YouTube plays inside YouTube’s own embedded player. Browsers don’t let a web page route audio from a cross-origin iframe into the Web Audio chain, so the 10-band EQ, pitch, reverb, bass and drive can’t process it. Only Speed and Slowed / sped up work (via the player’s playback rate). Local files get the full chain.</p>}
      <div className="flex justify-between my-5">{f.eq.map((v, i) => <div key={i} className="flex flex-col items-center gap-2 text-[11px] text-white/55 w-[9%]"><span className="tabular-nums">{v}</span>
        <Range vertical label={`${LABELS[i]} Hz`} value={v} min={-12} max={12} step={1} disabled={dis} onChange={(x) => P.setFx({ eq: f.eq.map((y, j) => (j === i ? x : y)) })} /><span>{LABELS[i]}</span></div>)}</div>
      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 gap-x-6 gap-y-5">
        {sl('slow', 'Slowed / sped up', 0.5, 1.5, 0.01, (v) => v.toFixed(2) + '×')}{sl('speed', 'Speed', 0.5, 1.5, 0.01, (v) => v.toFixed(2) + '×, same pitch')}
        {sl('pitch', 'Pitch', -12, 12, 1, (v) => v + ' semitones', dis)}{sl('reverb', 'Reverb', 0, 1, 0.01, (v) => Math.round(v * 100) + '%', dis)}
        {sl('bass', 'Bass boost', 0, 12, 0.5, (v) => '+' + v.toFixed(1) + ' dB', dis)}{sl('drive', 'Drive', 0, 1, 0.01, (v) => Math.round(v * 100) + '%', dis)}</div>
      <button className="hidden" onClick={() => P.setFxS(FLAT)} />
    </motion.aside></>}</AnimatePresence>
}