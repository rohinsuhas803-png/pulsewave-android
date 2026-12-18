import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ListMusic, Plus } from 'lucide-react'
import type { Player } from './hooks/usePlayer'

export const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899']
/** "Add to playlist" picker. Also used standalone (no song) from Library → New playlist. */
export function PlaylistPicker({ P }: { P: Player }) {
  const t = P.pickTrack, open = !!t || P.creating
  const [mk, setMk] = useState(false); const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [color, setColor] = useState(COLORS[0])
  const close = () => { P.setPickTrack(null); P.setCreating(false); setMk(false); setName(''); setDesc('') }
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  const form = mk || (!t && P.creating)
  const create = () => { const p = P.createPlaylist(name, desc, color, t ?? undefined); P.say(t ? `Added to “${p.name}”` : `Created “${p.name}”`); close() }
  return <AnimatePresence>{open && <>
    <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] bg-black/60" onClick={close} />
    <div key="wrap" className="fixed inset-0 z-[81] flex items-end sm:items-center justify-center pointer-events-none">
      <motion.div initial={{ y: 60, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', damping: 30, stiffness: 340 }}
        className="glass !bg-[#12121c]/95 pointer-events-auto w-full sm:w-[420px] max-h-[85dvh] overflow-y-auto thin-scroll rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <h3 className="text-xl font-semibold">{t ? 'Add to playlist' : 'New playlist'}</h3>{t && <p className="text-sm text-white/55 truncate mb-4">{t.title}</p>}
        {!form && <>
          <div className="space-y-1 mb-3">{P.playlists.map((p) => { const has = !!t && p.tracks.some((x) => x.id === t.id)
            return <button key={p.id} onClick={() => { if (t && !has) { P.addToPlaylist(p.id, t); P.say(`Added to “${p.name}”`) } else if (has) P.say('Already in this playlist'); close() }} className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/10 text-left">
              <span className="w-11 h-11 rounded-lg grid place-items-center shrink-0" style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}55)` }}><ListMusic size={18} /></span>
              <span className="flex-1 min-w-0"><span className="block truncate">{p.name}</span><span className="text-xs text-white/55">{p.tracks.length} song{p.tracks.length === 1 ? '' : 's'}</span></span>{has && <Check size={18} className="text-[var(--acc)]" />}</button> })}
            {!P.playlists.length && <p className="text-sm text-white/50 py-2">No playlists yet.</p>}</div>
          <button onClick={() => setMk(true)} className="w-full flex items-center gap-3 p-2 rounded-xl border border-dashed border-white/25 hover:bg-white/10"><span className="w-11 h-11 rounded-lg grid place-items-center bg-white/10"><Plus /></span>New playlist</button></>}
        {form && <div className="space-y-3 mt-3">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Playlist name" className="w-full rounded-xl bg-black/30 border border-white/10 px-4 py-2.5 outline-none focus:border-[var(--acc)]" />
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (optional)" className="w-full rounded-xl bg-black/30 border border-white/10 px-4 py-2.5 outline-none focus:border-[var(--acc)]" />
          <div className="flex gap-2">{COLORS.map((c) => <button key={c} aria-label={c} onClick={() => setColor(c)} className="w-8 h-8 rounded-full grid place-items-center ring-offset-2 ring-offset-[#12121c]" style={{ background: c, boxShadow: color === c ? '0 0 0 2px #fff' : undefined }}>{color === c && <Check size={14} />}</button>)}</div>
          <div className="flex gap-2 pt-1"><button onClick={close} className="flex-1 py-2.5 rounded-full border border-white/15 hover:bg-white/10">Cancel</button><button onClick={create} className="flex-1 py-2.5 rounded-full bg-white text-black font-medium active:scale-95 transition-transform">{t ? 'Create & add' : 'Create'}</button></div></div>}
      </motion.div></div></>}</AnimatePresence>
}
