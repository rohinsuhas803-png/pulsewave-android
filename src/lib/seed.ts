import { useEffect, useState } from 'react'
import type { Track } from './media'
export const SEED_ARTISTS = ['The Weeknd', 'Polo & Pan', 'Drake', 'Ariana Grande', 'Daft Punk', 'Dua Lipa', 'Travis Scott', 'Post Malone']
export type SeedArtist = { name: string; art?: string; tracks: Track[] }
const jsonp = <T,>(url: string): Promise<T | null> => new Promise((res) => {
  const cb = '__it' + Math.random().toString(36).slice(2), w = window as unknown as Record<string, unknown>, s = document.createElement('script')
  const done = (v: T | null) => { clearTimeout(to); delete w[cb]; s.remove(); res(v) }, to = setTimeout(() => done(null), 6000)
  w[cb] = (d: T) => done(d); s.onerror = () => done(null); s.src = `${url}&callback=${cb}`; document.head.appendChild(s)
})
/** Metadata + big artwork come from the free iTunes Search API (no YouTube quota). A track is matched to a YouTube video only when the user plays it. */
export async function fetchSeed(): Promise<SeedArtist[]> {
  try { const c = JSON.parse(localStorage.getItem('pw-seed') || 'null'); if (c && Date.now() - c.t < 864e5 && c.v?.some((a: SeedArtist) => a.tracks.length)) return c.v } catch { /* refetch */ }
  const v = await Promise.all(SEED_ARTISTS.map(async (name): Promise<SeedArtist> => {
    const d = await jsonp<{ results?: Array<Record<string, string | number>> }>(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=song&attribute=artistTerm&limit=12`)
    const seen = new Set<string>(), tracks: Track[] = []
    for (const r of d?.results || []) {
      const an = String(r.artistName || ''), tn = String(r.trackName || ''); if (r.kind !== 'song' || !an.toLowerCase().includes(name.toLowerCase().split(' & ')[0]) || seen.has(tn.toLowerCase())) continue
      seen.add(tn.toLowerCase()); tracks.push({ id: 'seed:' + r.trackId, kind: 'yt', title: tn, artist: an, art: String(r.artworkUrl100 || '').replace('100x100bb', '600x600bb'), q: `${an} ${tn}` }); if (tracks.length >= 6) break
    }
    return { name, art: tracks[0]?.art, tracks }
  }))
  if (v.some((a) => a.tracks.length)) localStorage.setItem('pw-seed', JSON.stringify({ t: Date.now(), v }))
  return v
}
export function useSeed(enabled: boolean) {
  const [v, setV] = useState<SeedArtist[] | null>(null)
  useEffect(() => { if (!enabled) return; let dead = false; void fetchSeed().then((r) => { if (!dead) setV(r) }); return () => { dead = true } }, [enabled])
  return v
}
