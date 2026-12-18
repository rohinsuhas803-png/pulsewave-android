import { useEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { History, Music2, Search, User } from 'lucide-react'
import type { Search as SearchState } from './views'
import type { Player } from './hooks/usePlayer'
import { Track, ytSuggest } from './lib/media'

type Sug = { kind: 'track'; t: Track } | { kind: 'artist' | 'recent' | 'yt'; text: string }
export function SearchBox({ S, P, inputRef, go }: { S: SearchState; P: Player; inputRef: RefObject<HTMLInputElement>; go: (v: string) => void }) {
  const [open, setOpen] = useState(false); const [items, setItems] = useState<Sug[]>([]); const [act, setAct] = useState(-1); const req = useRef(0)
  useEffect(() => {
    if (!open) return; const q = S.q.trim().toLowerCase(), id = ++req.current; setAct(-1)
    const h = setTimeout(async () => { // debounced ~200ms
      const pool = [...P.lib, ...P.recent].filter((t, i, a) => a.findIndex((x) => x.id === t.id) === i)
      const tracks: Sug[] = q ? pool.filter((t) => (t.title + ' ' + t.artist).toLowerCase().includes(q)).slice(0, 3).map((t) => ({ kind: 'track', t })) : []
      const artists: Sug[] = q ? [...new Set(pool.map((t) => t.artist).filter((a) => a !== 'Unknown artist' && a.toLowerCase().includes(q)))].slice(0, 2).map((text) => ({ kind: 'artist', text })) : []
      const recents: Sug[] = S.recents.filter((r) => r.toLowerCase().includes(q) && r.toLowerCase() !== q).slice(0, q ? 3 : 6).map((text) => ({ kind: 'recent', text }))
      const base = [...tracks, ...artists, ...recents]; setItems(base); if (!q) return
      const y = await ytSuggest(S.q.trim()); if (id !== req.current) return
      const seen = new Set(base.map((b) => ('text' in b ? b.text.toLowerCase() : '')))
      setItems([...base, ...y.filter((s) => !seen.has(s.toLowerCase())).map((text) => ({ kind: 'yt' as const, text }))])
    }, 200); return () => clearTimeout(h)
  }, [S.q, open])
  const pick = (s: Sug) => { setOpen(false); if (s.kind === 'track') return P.play([s.t], 0); S.setQ(s.text); go('search'); void S.run(s.text) }
  const submit = () => { setOpen(false); go('search'); void S.run(S.q) }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAct((a) => (items.length ? (a + 1) % items.length : -1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAct((a) => (items.length ? (a <= 0 ? items.length - 1 : a - 1) : -1)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (act >= 0 && items[act]) pick(items[act]); else submit() }
    else if (e.key === 'Escape') { setOpen(false); setAct(-1) }
  }
  const icon = (s: Sug) => s.kind === 'track' ? <Music2 size={15} /> : s.kind === 'artist' ? <User size={15} /> : s.kind === 'recent' ? <History size={15} /> : <Search size={15} />
  return <div className="sm:relative flex-1 min-w-0 max-w-xl">
    <div className="glass rounded-full flex items-center gap-2 px-4 py-2.5 focus-within:border-[var(--acc)] transition-colors">
      <Search size={16} className="text-white/50" />
      <input ref={inputRef} value={S.q} role="combobox" aria-expanded={open} aria-autocomplete="list" onChange={(e) => { S.setQ(e.target.value); setOpen(true) }} onFocus={() => { setOpen(true) }} onBlur={() => setTimeout(() => setOpen(false), 150)} onKeyDown={key}
        placeholder="Search songs, artists, or paste a link" className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-white/40 text-sm" /><kbd className="hidden md:block text-xs text-white/40">Ctrl K</kbd></div>
    <AnimatePresence>{open && items.length > 0 && <motion.ul role="listbox" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.12 }} onMouseDown={(e) => e.preventDefault()}
      className="glass !bg-[#12121c]/95 absolute inset-x-3 sm:inset-x-0 top-full mt-1 sm:mt-2 rounded-2xl overflow-hidden z-50 py-1.5 shadow-2xl">{items.map((s, i) =>
      <li key={i} role="option" aria-selected={i === act} onMouseEnter={() => setAct(i)} onClick={() => pick(s)} className={`flex items-center gap-3 px-4 py-2 cursor-pointer text-sm ${i === act ? 'bg-white/10' : ''}`}>
        <span className="text-white/50">{icon(s)}</span><span className="truncate flex-1 min-w-0">{s.kind === 'track' ? s.t.title : s.text}</span>
        <span className="text-xs text-white/40 shrink-0">{s.kind === 'track' ? s.t.artist : s.kind === 'artist' ? 'Artist' : s.kind === 'recent' ? 'Recent' : ''}</span></li>)}</motion.ul>}</AnimatePresence>
  </div>
}
