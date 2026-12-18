import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Download, FileUp, FolderUp, Folder, Heart, History, ListMusic, MapPin, Play, Plus, Sparkles, Trash2, User, X } from 'lucide-react'
import { Art, Chip, Row, Toggle } from './ui'
import { type Player } from './hooks/usePlayer'
import { useAuth } from './auth'
import { useSeed } from './lib/seed'
import { useLS } from './hooks/usePlayer'
import { Track, fmtDur, monthKey, monthLabel, ytFetch } from './lib/media'
import { googleSignInSupported } from './lib/config'

export function useSearch(P: Player, ytKey: string) {
  const [q, setQ] = useState(''); const [tab, setTab] = useState('Music'); const [res, setRes] = useState<Track[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const [recents, setRecents] = useLS<string[]>('rs', [])
  const run = async (text: string, t = tab) => {
    const s = text.trim(); if (!s) return; setQ(s); setErr(''); setRes([]); setRecents([s, ...recents.filter((x) => x !== s)].slice(0, 12))
    const local = P.lib.filter((x) => (x.title + x.artist).toLowerCase().includes(s.toLowerCase()))
    if (t === 'Your files') return setRes(local)
    if (t === 'SoundCloud') return setErr('SoundCloud is coming soon — it will unlock once an API key is added.')
    setBusy(true); const r = await ytFetch(s, ytKey); setBusy(false); if (r.error) setErr(r.error); setRes(t === 'Music' ? [...local, ...r.items] : r.items)
  }
  return { q, setQ, tab, setTab, res, busy, err, run, recents, setRecents }
}
export type Search = ReturnType<typeof useSearch>
const H1 = ({ children }: { children: ReactNode }) => <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-6">{children}</h1>
const H2 = ({ children }: { children: ReactNode }) => <h2 className="text-xl sm:text-2xl font-semibold mt-9 mb-3">{children}</h2>

export function ImportButtons({ P }: { P: Player }) {
  const dir = { webkitdirectory: '', directory: '' } as Record<string, string>
  const cls = 'inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-black text-sm font-medium cursor-pointer active:scale-95 transition-transform'
  return <div className="flex flex-wrap gap-2 mb-4">
    <label className={cls}><FileUp size={16} />Add files<input hidden type="file" multiple accept="audio/*,.flac,.m4a,.aac,.ogg,.opus" onChange={(e) => { void P.importFiles(e.target.files); e.target.value = '' }} /></label>
    <label className={cls}><FolderUp size={16} />Add folder<input hidden type="file" multiple {...dir} onChange={(e) => { void P.importFiles(e.target.files); e.target.value = '' }} /></label>
  </div>
}

/** Monthly Top 5 artists: listening time, most-played song and most-listened area. Data never leaves this browser. */
export function TopArtists({ P }: { P: Player }) {
  const months = [...new Set([monthKey(), ...Object.keys(P.stats)])].sort().reverse(); const [mi, setMi] = useState(0); const m = months[Math.min(mi, months.length - 1)]
  const rows = Object.entries(P.stats[m] || {}).sort((a, b) => b[1].ms - a[1].ms).slice(0, 5)
  return <section>
    <div className="flex items-center gap-3 mt-9 mb-3 flex-wrap"><h2 className="text-xl sm:text-2xl font-semibold mr-auto">Top 5 artists</h2>
      <div className="flex items-center gap-1 glass rounded-full px-1 py-0.5"><button aria-label="Older month" disabled={mi >= months.length - 1} onClick={() => setMi(mi + 1)} className="p-1.5 rounded-full hover:bg-white/10"><ChevronLeft size={18} /></button>
        <select aria-label="Month" value={m} onChange={(e) => setMi(months.indexOf(e.target.value))} className="bg-transparent text-sm outline-none px-1 py-1 cursor-pointer">{months.map((k) => <option key={k} value={k} className="bg-[#12121c]">{monthLabel(k)}</option>)}</select>
        <button aria-label="Newer month" disabled={mi <= 0} onClick={() => setMi(mi - 1)} className="p-1.5 rounded-full hover:bg-white/10"><ChevronRight size={18} /></button></div></div>
    {rows.length ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{rows.map(([name, a], i) => {
      const top = Object.values(a.songs).sort((x, y) => y.plays - x.plays || y.ms - x.ms)[0], area = Object.entries(a.areas).sort((x, y) => y[1] - x[1])[0]?.[0]
      return <motion.div key={name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass rounded-2xl p-3 flex items-center gap-3 min-w-0">
        <span className="w-7 text-center text-2xl font-bold text-white/40 tabular-nums">#{i + 1}</span>
        <Art t={{ id: name, kind: 'local', title: name, artist: name, art: a.art }} className="w-14 h-14 rounded-full shrink-0" />
        <div className="min-w-0 flex-1"><div className="font-semibold truncate">{name} <span className="text-[var(--acc)] font-normal text-sm ml-1">{fmtDur(a.ms)}</span></div>
          <div className="text-sm text-white/60 truncate">Most played: {top ? `${top.t} · ${top.plays} play${top.plays === 1 ? '' : 's'}` : '—'}</div>
          <div className="text-xs text-white/45 truncate flex items-center gap-1"><MapPin size={12} />{area || 'Area unavailable'}</div></div></motion.div> })}</div>
      : <p className="text-white/50">No listening data for {monthLabel(m)} yet. Play songs that have an artist (YouTube tracks, or files named “Artist - Title”) and your top artists will appear here.</p>}
  </section>
}

const Skel = ({ n, round }: { n: number; round?: boolean }) => <>{Array.from({ length: n }, (_, i) => <div key={i} className={`animate-pulse bg-white/10 shrink-0 ${round ? 'w-24 h-24 rounded-full' : 'w-40 sm:w-48 aspect-square rounded-xl'}`} />)}</>
export function Home({ P, go, onSearch }: { P: Player; go: (v: string) => void; onSearch: (q: string) => void }) {
  const auth = useAuth()
  const h = new Date().getHours(), greet = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const empty = P.recent.length === 0 && P.lib.length === 0, seed = useSeed(empty) // first run: international starter content
  const all = [...P.lib, ...P.recent], artists = [...new Set(all.map((t) => t.artist).filter((a) => a !== 'Unknown artist'))].slice(0, 8)
  const userMixes = artists.length ? artists.map((a) => ({ name: `${a} Mix`, tracks: all.filter((t) => t.artist === a) })) : P.lib.length ? [{ name: 'Daily Mix', tracks: P.lib.slice(0, 40) }] : []
  const seedArtists = seed?.filter((a) => a.tracks.length) ?? [], mixes = empty ? seedArtists.map((a) => ({ name: `${a.name} Mix`, tracks: a.tracks })) : userMixes
  const hits: Track[] = []; for (let i = 0; i < 6 && hits.length < 12; i++) seedArtists.forEach((a) => { if (a.tracks[i] && hits.length < 12) hits.push(a.tracks[i]) })
  const cards: [string, string, typeof Heart, string, string][] = [['Liked songs', `${P.liked.length} songs`, Heart, 'from-indigo-500 to-sky-400', 'liked'], ['Your files', `${P.lib.length} songs`, Folder, 'from-emerald-500 to-green-300', 'library'], ['Downloads', `${P.dls.length} songs`, Download, 'from-orange-500 to-amber-300', 'downloads'], ['Wrapped', 'Your listening story', Sparkles, 'from-fuchsia-500 to-rose-400', 'wrapped']]
  return <div>
    <H1>{greet}</H1>
    {!auth.user && googleSignInSupported() && <motion.button whileTap={{ scale: 0.98 }} onClick={() => go('settings')} className="glass rounded-2xl p-4 mb-4 w-full flex items-center gap-3 text-left"><span className="w-10 h-10 rounded-full grid place-items-center bg-white/10 shrink-0"><User size={18} /></span><span className="min-w-0"><b className="block">Sign in with Google</b><span className="text-sm text-white/55 block truncate">Keep your history, playlists and Wrapped on every device.</span></span></motion.button>}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{cards.map(([n, sub, Ic, g, v]) => <motion.button key={n} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={() => go(v)} className="glass rounded-xl flex items-center gap-4 overflow-hidden text-left min-w-0">
      <span className={`w-[72px] h-[72px] grid place-items-center shrink-0 bg-gradient-to-br ${g}`}><Ic /></span><span className="min-w-0 pr-2"><b className="block truncate">{n}</b><span className="text-sm text-white/55 block truncate">{sub}</span></span></motion.button>)}</div>
    {empty && <><H2>Popular artists</H2><div className="flex gap-5 overflow-x-auto thin-scroll pb-2 snap-x">{seed === null ? <Skel n={8} round /> : (seed.length ? seed : []).map((a) =>
      <motion.button key={a.name} whileHover={{ y: -3 }} whileTap={{ scale: 0.95 }} onClick={() => (a.tracks.length ? P.play(a.tracks, 0) : onSearch(a.name + ' top songs'))} className="snap-start shrink-0 w-24 text-center">
        <Art t={{ id: a.name, kind: 'local', title: a.name, artist: a.name, art: a.art }} className="w-24 h-24 rounded-full shadow-lg" /><div className="mt-2 text-sm truncate">{a.name}</div></motion.button>)}</div></>}
    {mixes.length > 0 && <><H2>Made for you</H2><div className="flex gap-4 overflow-x-auto thin-scroll snap-x pb-3 -mx-1 px-1">{mixes.map((m, mi) => <motion.button key={m.name} whileHover={{ y: -4 }} whileTap={{ scale: 0.97 }} onClick={() => P.play(m.tracks, 0)} className="snap-start shrink-0 w-40 sm:w-48 text-left">
      <div className="relative aspect-square rounded-xl overflow-hidden grid grid-cols-2 grid-rows-2 shadow-xl">{[0, 1, 2, 3].map((i) => m.tracks[i]?.art ? <div key={i} className="bg-cover bg-center" style={{ backgroundImage: `url(${m.tracks[i].art})` }} /> : <div key={i} style={{ background: `linear-gradient(${i * 70}deg,hsl(${(mi * 47 + i * 30) % 360} 45% 28%),hsl(${(mi * 47 + i * 30 + 40) % 360} 50% 16%))` }} />)}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><b className="absolute left-3 bottom-2 right-2 text-lg leading-tight drop-shadow truncate">{m.name}</b></div>
      <div className="mt-2 text-xs text-white/55 line-clamp-2">{m.tracks.slice(0, 3).map((t) => t.artist).filter((x, i, a) => a.indexOf(x) === i).join(', ')} and more</div></motion.button>)}</div></>}
    {empty ? <><H2>International hits</H2>{seed === null ? <p className="text-white/50">Loading…</p> : hits.length ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4">{hits.map((t, i) => <Row key={t.id} t={t} P={P} list={hits} i={i} />)}</div> : <p className="text-white/50">Couldn’t load suggestions right now. Search for an artist to begin.</p>}</>
      : <><H2>Jump back in</H2><div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4">{P.recent.map((t, i) => <Row key={t.id} t={t} P={P} list={P.recent} i={i} />)}</div></>}
    <TopArtists P={P} />
  </div>
}
export function SearchView({ S, P }: { S: Search; P: Player }) {
  const tabs = ['Music', 'YouTube', 'SoundCloud', 'Your files']
  return <div>
    <div className="flex gap-2 overflow-x-auto thin-scroll pb-2 mb-4">{tabs.map((t) => <Chip key={t} on={S.tab === t} onClick={() => { S.setTab(t); if (S.q) void S.run(S.q, t) }}>{t}{t === 'SoundCloud' && <span className="ml-2 text-[10px] uppercase tracking-wide opacity-70">soon</span>}</Chip>)}</div>
    {!S.res.length && !S.busy && !S.err && S.recents.length > 0 && <><h2 className="text-lg font-semibold mb-3">Recent searches</h2><div className="flex flex-wrap gap-2">{S.recents.map((r) =>
      <Chip key={r} onClick={() => void S.run(r)} className="flex items-center gap-2"><History size={14} />{r}<X size={13} onClick={(e) => { e.stopPropagation(); S.setRecents(S.recents.filter((x) => x !== r)) }} /></Chip>)}</div></>}
    {S.busy && <p className="text-white/50">Searching…</p>}{S.err && <p className="text-red-300">{S.err}</p>}
    {S.res.length > 0 && <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">{S.res.map((t, i) => <Row key={t.id + i} t={t} P={P} list={S.res} i={i} />)}</div>}
    {!S.res.length && !S.busy && !S.err && !S.recents.length && <p className="text-white/50">Search songs, artists and albums, or paste a YouTube video or playlist link.</p>}
  </div>
}
export function ListView({ title, tracks, empty, P }: { title: string; tracks: Track[]; empty: string; P: Player }) {
  return <div><H1>{title}</H1>{tracks.length ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">{tracks.map((t, i) => <Row key={t.id} t={t} P={P} list={tracks} i={i} />)}</div> : <p className="text-white/50">{empty}</p>}</div>
}
export function Library({ P, go }: { P: Player; go: (v: string) => void }) {
  return <div><H1>Library</H1><ImportButtons P={P} />
    <H2>Playlists</H2>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      <motion.button whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={() => P.setCreating(true)} className="aspect-square rounded-2xl border border-dashed border-white/25 grid place-items-center hover:bg-white/5"><span className="flex flex-col items-center gap-2 text-sm"><Plus />New playlist</span></motion.button>
      {P.playlists.map((p) => <motion.button key={p.id} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={() => go('playlist/' + p.id)} className="text-left">
        <div className="aspect-square rounded-2xl grid place-items-center shadow-lg" style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}44 70%, #0b0b14)` }}><ListMusic size={34} className="opacity-80" /></div>
        <div className="mt-2 font-medium truncate">{p.name}</div><div className="text-xs text-white/55">{p.tracks.length} song{p.tracks.length === 1 ? '' : 's'}</div></motion.button>)}</div>
    <H2>Your files</H2>
    {P.lib.length ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">{P.lib.map((t, i) => <Row key={t.id} t={t} P={P} list={P.lib} i={i} />)}</div> : <p className="text-white/50">No local music yet — add files or a folder.</p>}
    <TopArtists P={P} />
  </div>
}
export function PlaylistView({ P, id, go }: { P: Player; id: string; go: (v: string) => void }) {
  const p = P.playlists.find((x) => x.id === id)
  if (!p) return <div><H1>Playlist</H1><p className="text-white/50">This playlist no longer exists. <button className="underline" onClick={() => go('library')}>Back to Library</button></p></div>
  return <div>
    <div className="flex items-end gap-5 mb-6 flex-wrap"><div className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl grid place-items-center shadow-xl shrink-0" style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}44 70%, #0b0b14)` }}><ListMusic size={44} className="opacity-80" /></div>
      <div className="min-w-0 flex-1 basis-60"><p className="text-xs uppercase tracking-widest text-white/50">Playlist</p>
        <input aria-label="Playlist name" defaultValue={p.name} onBlur={(e) => P.updatePlaylist(p.id, { name: e.target.value.trim() || p.name })} className="w-full bg-transparent text-3xl sm:text-5xl font-bold tracking-tight outline-none focus:underline decoration-white/20" />
        <input aria-label="Description" defaultValue={p.desc} placeholder="Add a description" onBlur={(e) => P.updatePlaylist(p.id, { desc: e.target.value })} className="w-full bg-transparent text-white/60 outline-none mt-1" />
        <p className="text-sm text-white/45 mt-1">{p.tracks.length} song{p.tracks.length === 1 ? '' : 's'}</p></div></div>
    <div className="flex items-center gap-3 mb-4"><motion.button whileTap={{ scale: 0.94 }} disabled={!p.tracks.length} onClick={() => P.play(p.tracks, 0)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black font-medium"><Play size={16} fill="currentColor" />Play</motion.button>
      <button onClick={() => { if (confirm(`Delete “${p.name}”?`)) { P.deletePlaylist(p.id); go('library') } }} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 hover:bg-white/10 text-sm"><Trash2 size={15} />Delete</button></div>
    {p.tracks.length ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4">{p.tracks.map((t, i) => <Row key={t.id} t={t} P={P} list={p.tracks} i={i} onRemove={() => P.removeFromPlaylist(p.id, t.id)} />)}</div> : <p className="text-white/50">Empty — use ⋮ on any song and choose “Add to playlist”.</p>}
  </div>
}
