import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, Play, X } from 'lucide-react'
import { Art, Chip } from './ui'
import type { Player } from './hooks/usePlayer'
import { DailyEntry, Track, dayKey } from './lib/media'

const PERIODS = [['week', 'This week', 7, 'in the last 7 days'], ['month', 'This month', 30, 'in the last 30 days'], ['year', 'This year', 365, 'in the last year'], ['all', 'All time', 1e5, 'so far']] as const
type Agg = { minutes: number; songs: number; artists: number; days: number; topArtists: { name: string; ms: number; art?: string }[]; topSongs: { id: string; t: string; a: string; art?: string; plays: number; ms: number }[]; persona: [string, string] }
function compute(daily: DailyEntry[], days: number): Agg {
  const from = dayKey(Date.now() - days * 864e5), E = daily.filter((e) => e.d >= from)
  const songs = new Map<string, Agg['topSongs'][number]>(), artists = new Map<string, { name: string; ms: number; art?: string }>(), ds = new Set<string>(); let ms = 0
  for (const e of E) {
    ms += e.ms; ds.add(e.d); const s = songs.get(e.id) ?? { id: e.id, t: e.t, a: e.a, art: e.art, plays: 0, ms: 0 }; s.plays += e.plays; s.ms += e.ms; songs.set(e.id, s)
    if (e.a !== 'Unknown artist') { const a = artists.get(e.a) ?? { name: e.a, ms: 0, art: e.art }; a.ms += e.ms; a.art ||= e.art; artists.set(e.a, a) }
  }
  const topArtists = [...artists.values()].sort((a, b) => b.ms - a.ms), topSongs = [...songs.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms)
  const minutes = Math.round(ms / 60000), share = topArtists[0] ? topArtists[0].ms / Math.max(ms, 1) : 0, perDay = minutes / Math.max(ds.size, 1)
  const persona: [string, string] = !minutes ? ['—', 'Play some music to unlock your story.'] : share >= 0.4 ? ['The Loyalist', `${Math.round(share * 100)}% of your listening went to ${topArtists[0].name}.`] : topArtists.length >= 15 ? ['The Explorer', `You wandered through ${topArtists.length} different artists.`] : perDay >= 90 ? ['The Marathoner', `About ${Math.round(perDay)} minutes on every day you listened.`] : songs.size >= 40 ? ['The Collector', `${songs.size} different songs and counting.`] : ['The Casual Listener', 'Easy listening, whenever the mood hits.']
  return { minutes, songs: songs.size, artists: artists.size, days: ds.size, topArtists, topSongs, persona }
}
const asTrack = (s: { id: string; t: string; a: string; art?: string }, P: Player): Track => P.lib.find((l) => l.id === s.id) ?? (s.id.startsWith('yt:') ? { id: s.id, kind: 'yt', ytId: s.id.slice(3), title: s.t, artist: s.a, art: s.art } : { id: s.id, kind: 'yt', title: s.t, artist: s.a, art: s.art, q: `${s.a} ${s.t}` })
const fmtMin = (m: number) => (m >= 120 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`)

function Story({ A, label, onClose, rm }: { A: Agg; label: string; onClose: () => void; rm: boolean }) {
  const slides = [
    { k: 'a', top: `Your ${label.replace('in the ', '')}`, big: `${A.minutes}`, sub: 'minutes of music' },
    { k: 'b', top: 'You explored', big: `${A.songs}`, sub: `songs from ${A.artists} artists over ${A.days} days` },
    { k: 'c', top: 'Your top artist', big: A.topArtists[0]?.name ?? '—', sub: A.topArtists[0] ? fmtMin(Math.round(A.topArtists[0].ms / 60000)) + ' together' : '', art: A.topArtists[0]?.art },
    { k: 'd', top: 'Your top song', big: A.topSongs[0]?.t ?? '—', sub: A.topSongs[0] ? `${A.topSongs[0].a} · ${A.topSongs[0].plays} plays` : '', art: A.topSongs[0]?.art },
    { k: 'e', top: 'You are', big: A.persona[0], sub: A.persona[1] },
  ]
  const [i, setI] = useState(0)
  useEffect(() => { const t = setTimeout(() => (i < slides.length - 1 ? setI(i + 1) : onClose()), 4500); return () => clearTimeout(t) }, [i])
  const s = slides[i]
  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" style={{ background: 'radial-gradient(90% 70% at 50% 20%, var(--accent-soft), #07070d 75%)' }}>
    <div className="flex gap-1.5 px-4 pt-3">{slides.map((x, n) => <div key={x.k} className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white" style={{ width: n < i ? '100%' : n === i && !rm ? undefined : n === i ? '100%' : '0%', animation: n === i && !rm ? 'fillbar 4.5s linear forwards' : undefined }} /></div>)}</div>
    <button aria-label="Close" onClick={onClose} className="absolute right-3 top-[calc(env(safe-area-inset-top)+22px)] p-2 rounded-full bg-white/10"><X size={18} /></button>
    <div className="absolute inset-0 flex" aria-hidden><div className="flex-1" onClick={() => setI(Math.max(0, i - 1))} /><div className="flex-1" onClick={() => (i < slides.length - 1 ? setI(i + 1) : onClose())} /></div>
    <AnimatePresence mode="wait"><motion.div key={s.k} initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -20 }} transition={{ type: 'spring', damping: 24, stiffness: 220 }} className="flex-1 flex flex-col items-center justify-center text-center px-8 pointer-events-none min-w-0">
      {'art' in s && s.art && <Art t={{ id: s.k, kind: 'local', title: '', artist: '', art: s.art }} className="w-40 h-40 rounded-3xl shadow-2xl mb-6" />}
      <p className="text-white/70 uppercase tracking-widest text-sm mb-3">{s.top}</p><p className="font-bold leading-tight break-words max-w-full" style={{ fontSize: String(s.big).length > 8 ? '2.5rem' : '5rem' }}>{s.big}</p><p className="text-white/70 mt-3 text-lg">{s.sub}</p></motion.div></AnimatePresence>
  </motion.div>
}
export function WrappedView({ P, rm }: { P: Player; rm: boolean }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number][0]>('month'); const [story, setStory] = useState(false)
  const def = PERIODS.find((p) => p[0] === period)!, A = useMemo(() => compute(P.daily, def[2]), [P.daily.length, P.daily[P.daily.length - 1]?.ms, period])
  const songs = A.topSongs.slice(0, 10).map((s) => asTrack(s, P))
  return <div className="min-w-0">
    <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-6">Wrapped</h1>
    <div className="flex gap-2 overflow-x-auto thin-scroll pb-2 mb-4">{PERIODS.map((p) => <Chip key={p[0]} on={period === p[0]} onClick={() => setPeriod(p[0])}>{p[1]}</Chip>)}</div>
    <motion.div key={period} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl p-6 sm:p-8 overflow-hidden border border-white/10" style={{ backgroundImage: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 55%, #07070d), var(--tint) 70%, #07070d)' }}>
      <p className="text-white/70 text-sm uppercase tracking-widest">{def[1]}</p>
      <p className="text-6xl sm:text-7xl font-bold my-2 tabular-nums">{A.minutes}</p><p className="text-lg text-white/80">minutes of music {def[3]}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-1 mt-4 text-white/75"><span><b className="text-white">{A.songs}</b> songs</span><span><b className="text-white">{A.artists}</b> artists</span><span><b className="text-white">{A.days}</b> days</span></div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 border border-white/20"><Award size={16} /><b>{A.persona[0]}</b></span><span className="text-sm text-white/70">{A.persona[1]}</span></div>
      <motion.button whileTap={{ scale: 0.95 }} whileHover={{ scale: 1.03 }} disabled={!A.minutes} onClick={() => setStory(true)} className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-black font-semibold"><Play size={16} fill="currentColor" />Play your story</motion.button></motion.div>
    {A.minutes > 0 && <>
      <h2 className="text-xl sm:text-2xl font-semibold mt-9 mb-4">Top artists</h2>
      <div className="flex gap-5 overflow-x-auto thin-scroll pb-2 snap-x">{A.topArtists.slice(0, 10).map((a, i) => <div key={a.name} className="snap-start shrink-0 w-28 text-center"><div className="relative"><Art t={{ id: a.name, kind: 'local', title: a.name, artist: a.name, art: a.art }} className="w-28 h-28 rounded-full shadow-lg" /><span className="absolute -top-1 -left-1 w-7 h-7 rounded-full bg-white text-black text-sm font-bold grid place-items-center">{i + 1}</span></div><div className="mt-2 text-sm truncate">{a.name}</div><div className="text-xs text-white/50">{fmtMin(Math.round(a.ms / 60000))}</div></div>)}
        {!A.topArtists.length && <p className="text-white/50">Artists show up for songs that have an artist name.</p>}</div>
      <h2 className="text-xl sm:text-2xl font-semibold mt-9 mb-3">Top songs</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">{A.topSongs.slice(0, 10).map((s, i) => <motion.div key={s.id} whileTap={{ scale: 0.985 }} onClick={() => P.play(songs, i)} className="flex items-center gap-3 p-2 rounded-xl cursor-pointer hover:bg-white/[0.07] min-w-0"><span className="w-6 text-center text-white/40 font-bold tabular-nums">{i + 1}</span>
        <Art t={{ id: s.id, kind: 'local', title: s.t, artist: s.a, art: s.art }} className="w-12 h-12 rounded-lg shrink-0" /><div className="min-w-0 flex-1"><div className="truncate">{s.t}</div><div className="truncate text-sm text-white/55">{s.a}</div></div><span className="text-sm text-white/55 shrink-0">{s.plays} play{s.plays === 1 ? '' : 's'}</span></motion.div>)}</div></>}
    {!A.minutes && <p className="text-white/50 mt-6">Nothing here yet — listen for a bit and your {def[1].toLowerCase()} story will appear. It syncs with your Google account.</p>}
    <AnimatePresence>{story && <Story A={A} label={def[3]} rm={rm} onClose={() => setStory(false)} />}</AnimatePresence>
  </div>
}
