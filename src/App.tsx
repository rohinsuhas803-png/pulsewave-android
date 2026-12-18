import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Download, ExternalLink, Heart, Home as HomeIcon, Library as LibIcon, Search, Settings as Cog, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { usePlayer, useLS, ytErrorText } from './hooks/usePlayer'
import { APP_NAME, DEFAULT_YT_KEY, TAB_ICON, isAndroidApp } from './lib/config'
import { detectArea } from './lib/area'
import { Pal, palette } from './lib/media'
import { resolveLyric } from './lib/lyricstyles'
import { Home, Library, ListView, PlaylistView, SearchView, useSearch } from './views'
import { Settings } from './settings'
import { WrappedView } from './wrapped'
import { PageBoundary } from './boundary'
import { MiniPlayer, NowPlaying, SoundDrawer } from './player'
import { PlaylistPicker } from './overlays'
import { SearchBox } from './searchbox'
import { SparkleButton, useMedia, useVisible } from './ui'
import { Ambient } from './ambient'
import { LiquidNav } from './liquid'
import { useInstall } from './hooks/useInstall'

const NAV = [['home', 'Home', HomeIcon], ['search', 'Search', Search], ['library', 'Library', LibIcon], ['liked', 'Liked', Heart], ['downloads', 'Downloads', Download]] as const
const SIDE = [...NAV, ['wrapped', 'Wrapped', Sparkles]] as const
const VIEWS = ['home', 'search', 'library', 'liked', 'downloads', 'wrapped', 'settings']
const readHash = () => { const h = location.hash.slice(1); return VIEWS.includes(h) || h.startsWith('playlist/') ? h : 'home' }

export default function App() {
  const [view, setViewS] = useState(readHash); const [np, setNp] = useState(false); const [npTab, setNpTab] = useState('Player'); const [sound, setSound] = useState(false)
  const [rmPref] = useLS('rm', false); const [rvePref] = useLS('rve', false); const [perf] = useLS('perf', 'balanced'); const [ytOverride] = useLS('ytkey', ''); const [areaOv] = useLS('area', '')
  const [liquidMode] = useLS('liquid', 'auto'); const [lMode] = useLS('lyricsMode', 'follow'); const [lStyle] = useLS('lyricsStyle', ''); const [lSize] = useLS('lyricsSize', 100)
  const low = perf === 'low', rm = rmPref || low, rve = rvePref || low // "Low end" = no motion, no blur
  const ytKey = ytOverride.trim() || DEFAULT_YT_KEY; const detected = useMemo(detectArea, []); const area = areaOv.trim() || detected
  const P = usePlayer(ytKey, area); const S = useSearch(P, ytKey); const searchRef = useRef<HTMLInputElement>(null); const mainRef = useRef<HTMLElement>(null)
  const inst = useInstall(); const [bannerOff, setBannerOff] = useLS('pw-install-off', false); const vis = useVisible()
  const isIphone = useMemo(() => /iPhone|iPod/.test(navigator.userAgent), []); const phoneSized = useMedia('(max-width:639px)')
  const liquid = liquidMode === 'on' || (liquidMode === 'auto' && isIphone), lgNav = liquid && phoneSized
  const [pal, setPal] = useState<Pal | null>(null)

  // Navigation: every route change closes sheets/menus first, so nothing can be left covering or blocking the next page.
  const closeOverlays = () => { setNp(false); setSound(false); P.setPickTrack(null); P.setCreating(false) }
  const go = (v: string) => { if (location.hash.slice(1) === v) closeOverlays(); else location.hash = v }
  useEffect(() => { const f = () => { setViewS(readHash()); closeOverlays() }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }) }, [view])
  useEffect(() => { document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', TAB_ICON) }, [])
  useEffect(() => { document.title = P.cur ? `${P.cur.title} · ${APP_NAME}` : APP_NAME }, [P.cur?.id])
  // Android app: lock the player layout while playing or while the full-screen player is open (see index.css, 'Android locked player')
  useEffect(() => { document.documentElement.classList.toggle('pw-android', isAndroidApp()) }, [])
  useEffect(() => { const c = document.documentElement.classList; const android = isAndroidApp(); c.toggle('pw-locked', android && (P.playing || np)); c.toggle('pw-fs-open', android && np) }, [P.playing, np])
  useEffect(() => { const c = document.documentElement.classList; c.toggle('rm', rm); c.toggle('rve', rve); c.toggle('lg', liquid); c.toggle('idle', !P.playing); ['high', 'balanced', 'low'].forEach((k) => c.toggle('perf-' + k, k === perf)) }, [rm, rve, liquid, perf, P.playing])
  useEffect(() => { // per-song theme from the cover art (still when effects are reduced)
    let dead = false; void palette(rve ? undefined : P.cur).then((p) => { if (dead) return; setPal(p); const s = document.documentElement.style; s.setProperty('--tint', p.tint); s.setProperty('--accent', p.acc); s.setProperty('--accent-soft', p.soft); s.setProperty('--glow-color', p.glow); p.mesh.forEach((c, i) => s.setProperty('--m' + (i + 1), c)) }); return () => { dead = true }
  }, [P.cur?.id, rve])
  useEffect(() => { // desktop shortcuts
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName, typing = (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') || tag === 'TEXTAREA' || tag === 'SELECT'
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); return }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') { e.preventDefault(); P.toggle() }
      else if (e.key === 'ArrowRight') { e.preventDefault(); P.seek(Math.min(P.dur, P.time + 5)) } else if (e.key === 'ArrowLeft') { e.preventDefault(); P.seek(Math.max(0, P.time - 5)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); P.setVol(Math.min(1, +(P.vol + 0.05).toFixed(2))) } else if (e.key === 'ArrowDown') { e.preventDefault(); P.setVol(Math.max(0, +(P.vol - 0.05).toFixed(2))) }
      else if (e.key === 'Escape') closeOverlays()
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const lyric = resolveLyric(lMode, lStyle, pal?.h ?? 262)
  const page = view.startsWith('playlist/') ? <PlaylistView P={P} id={view.slice(9)} go={go} /> : {
    home: <Home P={P} go={go} onSearch={(q) => { go('search'); void S.run(q) }} />, search: <SearchView S={S} P={P} />, library: <Library P={P} go={go} />,
    liked: <ListView title="Liked" tracks={P.liked} empty="Use ⋮ → Add to Liked, or the star in Now Playing." P={P} />,
    downloads: <ListView title="Downloads" tracks={P.dls} empty="Exported tracks show up here." P={P} />,
    wrapped: <WrappedView P={P} rm={rm} />,
    settings: <Settings P={P} inst={inst} isIphone={isIphone} detected={detected} hue={pal?.h ?? 262} openSound={() => setSound(true)} />,
  }[view as 'home']
  const playerPad = lgNav ? (P.cur ? 'pb-60 sm:pb-32' : 'pb-32 sm:pb-8') : P.cur ? 'pb-48 sm:pb-32' : 'pb-24 sm:pb-8'
  const baseView = view.startsWith('playlist/') ? 'library' : view

  return <MotionConfig reducedMotion={rm ? 'always' : 'user'}>
    <div className="h-[100dvh] w-full max-w-full flex overflow-hidden relative">
      <Ambient P={P} rve={rve} />
      <aside className="hidden sm:flex flex-col items-center lg:items-stretch w-20 lg:w-60 shrink-0 p-3 gap-1 relative z-10">
        <div className="flex items-center gap-3 px-1.5 lg:px-3 py-4"><img src={TAB_ICON} alt="" className="w-9 h-9 rounded-xl" /><b className="hidden lg:block text-xl tracking-tight">{APP_NAME}</b></div>
        {SIDE.map(([id, l, Ic]) => <button key={id} onClick={() => go(id)} className={`relative flex items-center gap-4 px-3 py-3 rounded-xl ${baseView === id ? 'text-white' : 'text-white/55 hover:text-white hover:bg-white/5'}`}>
          {baseView === id && <motion.span layoutId="navpill" className="absolute inset-0 rounded-xl bg-white/10" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}<Ic size={21} className="relative" /><span className="relative hidden lg:block">{l}</span></button>)}
        <div className="flex-1" />
        <button onClick={() => go('settings')} className={`flex items-center gap-4 px-3 py-3 rounded-xl ${view === 'settings' ? 'bg-white/10' : 'text-white/55 hover:text-white hover:bg-white/5'}`}><Cog size={21} /><span className="hidden lg:block">Settings</span></button>
      </aside>
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="relative z-20 flex items-center gap-2 sm:gap-3 px-4 sm:px-8 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 min-w-0">
          <img src={TAB_ICON} alt={APP_NAME} className="hidden min-[400px]:block sm:hidden w-8 h-8 rounded-lg shrink-0" />
          <SearchBox S={S} P={P} inputRef={searchRef} go={go} />
          <SparkleButton pulse={P.autoplay && P.playing && vis && !rm} on={P.autoplay} label={P.autoplay ? 'Smart autoplay: ON' : 'Smart autoplay: OFF'} onClick={() => { P.setAutoplay(!P.autoplay); P.say(P.autoplay ? 'Smart autoplay off' : 'Smart autoplay on') }} />
          <button onClick={() => setSound(true)} className="glass rounded-full px-3 sm:px-4 py-2.5 flex items-center gap-2 text-sm hover:bg-white/10 active:scale-95 transition-transform shrink-0"><SlidersHorizontal size={16} /><span className="hidden sm:inline">Sound</span></button>
          <button onClick={() => go('settings')} aria-label="Settings" className="sm:hidden glass rounded-full p-2.5 shrink-0"><Cog size={18} /></button>
        </header>
        <main ref={mainRef} className={`flex-1 min-w-0 overflow-y-auto overflow-x-hidden thin-scroll px-4 sm:px-8 ${playerPad}`}>
          {!inst.installed && !bannerOff && (inst.canPrompt || inst.ios) && <div className="sm:hidden glass rounded-2xl p-3 mb-4 flex items-center gap-3 min-w-0"><img src={TAB_ICON} alt="" className="w-10 h-10 rounded-xl shrink-0" />
            <div className="min-w-0 flex-1 text-sm"><b className="block truncate">Install PulseWave</b><span className="text-white/60 block text-xs">{inst.canPrompt ? 'Add it to your home screen for a full-screen app.' : 'Tap Share, then “Add to Home Screen”.'}</span></div>
            {inst.canPrompt && <button onClick={() => void inst.prompt()} className="px-3 py-1.5 rounded-full bg-white text-black text-sm font-medium shrink-0">Install</button>}
            <button aria-label="Dismiss" onClick={() => setBannerOff(true)} className="p-1 text-white/50 shrink-0"><X size={16} /></button></div>}
          <PageBoundary key={view} onHome={() => go('home')}><motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}>{page}</motion.div></PageBoundary>
        </main>
      </div>
      {lgNav ? <LiquidNav view={baseView} go={go} /> : <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 glass !rounded-none !border-x-0 !border-b-0 flex pb-[env(safe-area-inset-bottom)]">{NAV.map(([id, l, Ic]) =>
        <button key={id} onClick={() => go(id)} aria-label={l} className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2 text-[10px] ${baseView === id ? 'text-white' : 'text-white/50'}`}><Ic size={21} /><span className="truncate max-w-full">{l}</span></button>)}</nav>}
      <MiniPlayer P={P} liquid={lgNav} onOpen={() => setNp(true)} onSound={() => setSound(true)} onLyrics={setNpTab} />
      <NowPlaying open={np} onClose={() => setNp(false)} tab={npTab} setTab={setNpTab} P={P} onSound={() => setSound(true)} rm={rm} rve={rve} lyric={lyric} size={lSize} />
      <SoundDrawer open={sound} onClose={() => setSound(false)} P={P} />
      <PlaylistPicker P={P} />
      <div className={`fixed z-[35] right-3 ${lgNav ? 'bottom-[13.5rem]' : 'bottom-[9.5rem]'} sm:bottom-28 w-48 aspect-video rounded-xl overflow-hidden shadow-2xl bg-black ${P.isYt ? 'block' : 'hidden'}`}>
        <div id="yt-slot" />{P.ytErr != null && <div className="absolute inset-0 bg-black/90 p-3 text-xs flex flex-col justify-center gap-2"><p>{ytErrorText(P.ytErr)}</p>
          <a className="inline-flex items-center gap-1 underline" target="_blank" rel="noreferrer" href={`https://www.youtube.com/watch?v=${P.cur?.ytId}`}>Open on YouTube <ExternalLink size={12} /></a></div>}</div>
      <AnimatePresence>{P.toast && <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`glass fixed z-[90] left-1/2 -translate-x-1/2 ${lgNav ? 'bottom-56' : 'bottom-40'} sm:bottom-32 px-4 py-2 rounded-full text-sm max-w-[calc(100%-2rem)] text-center`}>{P.toast}</motion.div>}</AnimatePresence>
      <AnimatePresence>{P.bgNote && <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`glass fixed z-[85] inset-x-3 sm:inset-x-auto sm:right-3 sm:w-96 ${lgNav ? 'bottom-[15rem]' : 'bottom-[11.5rem]'} sm:bottom-48 rounded-2xl p-3 text-sm flex items-start gap-3`}>
        <p className="flex-1 min-w-0 text-white/80">{P.bgNote}</p><button onClick={() => { P.setBgNote(''); P.toggle() }} className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-medium shrink-0">Resume</button>
        <button aria-label="Dismiss" onClick={() => P.setBgNote('')} className="p-1 text-white/50 shrink-0"><X size={16} /></button></motion.div>}</AnimatePresence>
    </div></MotionConfig>
}
