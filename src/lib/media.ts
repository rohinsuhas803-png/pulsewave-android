import { get, set } from 'idb-keyval'
import { Mp3Encoder } from '@breezystack/lamejs'
import { FX, buildChain, rateOf } from './fx'

export type Track = { id: string; kind: 'local' | 'yt'; title: string; artist: string; art?: string; ytId?: string; auto?: boolean; q?: string }
export type Playlist = { id: string; name: string; desc: string; color: string; tracks: Track[] }
export type ArtistStat = { ms: number; art?: string; songs: Record<string, { t: string; plays: number; ms: number }>; areas: Record<string, number> }
export type DailyEntry = { d: string; id: string; t: string; a: string; art?: string; ms: number; plays: number } // listening ledger: one row per day per track
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export type Stats = Record<string, Record<string, ArtistStat>> // month 'YYYY-MM' -> artist -> stat
export type Lyr = { lines: [number, string][]; plain: string }
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export const putFile = (id: string, f: Blob) => set('f:' + id, f)
export const getFile = (id: string) => get<Blob>('f:' + id)
export const AUDIO_RE = /\.(mp3|wav|flac|ogg|m4a|aac|opus|wma)$/i
export const fmt = (s: number) => (isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')
export function saveBlob(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }

/** Render EQ/effects offline through the SAME chain used for playback, then encode MP3. */
export async function renderMp3(file: Blob, fx: FX): Promise<Blob> {
  const dec = await new AudioContext().decodeAudioData(await file.arrayBuffer()), r = rateOf(fx)
  const off = new OfflineAudioContext(2, Math.ceil(dec.length / r) + dec.sampleRate * 3, dec.sampleRate)
  const s = off.createBufferSource(); s.buffer = dec; s.playbackRate.value = r; buildChain(off, s, off.destination)(fx); s.start()
  const out = await off.startRendering(), enc = new Mp3Encoder(2, out.sampleRate, 192), parts: BlobPart[] = []
  const L = out.getChannelData(0), R = out.getChannelData(1), i16 = (a: Float32Array) => Int16Array.from(a, (v) => Math.max(-1, Math.min(1, v)) * 32767)
  for (let i = 0; i < L.length; i += 1152) { const b = enc.encodeBuffer(i16(L.subarray(i, i + 1152)), i16(R.subarray(i, i + 1152))); if (b.length) parts.push(new Uint8Array(b)) }
  parts.push(new Uint8Array(enc.flush())); return new Blob(parts, { type: 'audio/mpeg' })
}

export async function fetchLyrics(t: Track): Promise<Lyr | null> {
  try {
    const m = (await (await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(`${t.artist === 'Unknown artist' ? '' : t.artist} ${t.title}`))).json())[0]
    if (!m) return null
    const lines = ((m.syncedLyrics || '') as string).split('\n').map((l) => { const x = l.match(/^\[(\d+):(\d+\.?\d*)\](.*)/); return x ? ([+x[1] * 60 + +x[2], x[3].trim()] as [number, string]) : null }).filter(Boolean) as [number, string][]
    return lines.length || m.plainLyrics ? { lines, plain: m.plainLyrics || '' } : null
  } catch { return null }
}

const dec = (t = '') => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** YouTube Data API search; also accepts pasted video / playlist links. Playback uses YouTube's official embedded player. */
export async function ytFetch(q: string, key: string): Promise<{ items: Track[]; error?: string }> {
  if (!key) return { items: [], error: 'Add a YouTube API key in Settings to search YouTube.' }
  const pl = q.match(/[?&]list=([\w-]+)/), vid = q.match(/(?:v=|youtu\.be\/)([\w-]{11})/)
  const path = pl ? `playlistItems?part=snippet&maxResults=50&playlistId=${pl[1]}` : vid ? `videos?part=snippet&id=${vid[1]}` : `search?part=snippet&type=video&videoCategoryId=10&maxResults=25&q=${encodeURIComponent(q)}`
  try {
    const j = await (await fetch(`https://www.googleapis.com/youtube/v3/${path}&key=${encodeURIComponent(key)}`)).json()
    if (j.error) return { items: [], error: j.error.message }
    return { items: (j.items || []).map((i: any) => { const id: string = pl ? i.snippet.resourceId.videoId : vid ? i.id : i.id.videoId; const s = i.snippet
      return { id: 'yt:' + id, kind: 'yt' as const, ytId: id, title: dec(s.title), artist: dec(s.videoOwnerChannelTitle || s.channelTitle), art: (s.thumbnails?.medium || s.thumbnails?.default || {}).url } }) }
  } catch { return { items: [], error: 'Network error while searching YouTube.' } }
}

// ---- track-reactive palette ----
export type Pal = { mesh: string[]; h: number; tint: string; acc: string; glow: string; soft: string }
const hueOf = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h }
const meshOf = (h: number, s: number) => [0, 35, -35, 170].map((o) => `hsl(${(h + o + 360) % 360} ${s < 0.15 ? 8 : Math.round(Math.max(0.55, s) * 85)}% 42%)`)
const mk = (h: number, s: number): Pal => ({ mesh: meshOf(h, s), h, tint: `hsl(${h} ${Math.round(Math.min(s, 0.7) * 60)}% 14%)`, acc: `hsl(${h} ${s < 0.15 ? 10 : Math.round(Math.max(0.6, s) * 100)}% 64%)`, glow: `hsl(${h} ${s < 0.15 ? 10 : 80}% 55% / .45)`, soft: `hsl(${h} ${s < 0.15 ? 10 : Math.round(Math.max(0.6, s) * 100)}% 64% / .2)` })
export const DEFAULT_PAL = mk(262, 0.5)
export async function palette(t?: Track): Promise<Pal> {
  if (!t) return DEFAULT_PAL; const fb = mk(hueOf(t.title + t.artist), 0.55); if (!t.art) return fb
  try {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.src = t.art; await img.decode()
    const cv = document.createElement('canvas'); cv.width = cv.height = 24; const x = cv.getContext('2d')!; x.drawImage(img, 0, 0, 24, 24)
    const d = x.getImageData(0, 0, 24, 24).data, bins = Array.from({ length: 36 }, () => ({ w: 0, s: 0 }))
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, df = mx - mn
      if (df < 0.08 || l < 0.08 || l > 0.95) continue
      const s = df / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / df) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4; h = (h * 60 + 360) % 360
      const w = s * (1 - Math.abs(2 * l - 1)), k = Math.floor(h / 10) % 36; bins[k].w += w; bins[k].s += s * w
    }
    let best = 0; bins.forEach((b, i) => { if (b.w > bins[best].w) best = i }); const b = bins[best]
    const order = bins.map((_, i) => i).sort((p, q) => bins[q].w - bins[p].w), picks: number[] = [] // up to 4 distinct dominant hues → mesh gradient
    for (const i of order) { if (bins[i].w < 0.5) break; if (picks.every((p) => Math.min(Math.abs(p - i), 36 - Math.abs(p - i)) >= 3)) picks.push(i); if (picks.length === 4) break }
    const base = b.w < 1 ? mk(hueOf(t.title), 0.05) : mk(best * 10 + 5, b.s / b.w)
    const mesh = picks.length >= 2 ? Array.from({ length: 4 }, (_, k) => { const i = picks[k % picks.length], x = bins[i], s2 = x.w ? x.s / x.w : 0.6; return `hsl(${(i * 10 + 5 + (k >= picks.length ? 20 : 0)) % 360} ${Math.round(Math.max(0.5, s2) * 80)}% 44%)` }) : base.mesh
    return { ...base, mesh }
  } catch { return fb }
}

export const stripAuto = (t: Track): Track => { const { auto, ...r } = t; void auto; return r }
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
export const monthLabel = (k: string) => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' }) }
export const fmtDur = (ms: number) => { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${Math.max(m, ms > 0 ? 1 : 0)}m` }
/** "Artist - Title.mp3" → artist/title (local files carry no tags here). */
export function parseName(file: string) { const base = file.replace(/\.[^.]+$/, ''); const m = base.match(/^(.+?)\s[-–—]\s(.+)$/); return m ? { artist: m[1].trim(), title: m[2].trim() } : { artist: 'Unknown artist', title: base } }
export const cleanQuery = (t: Track) => `${t.title.replace(/[(\[].*?[)\]]/g, ' ').replace(/official|video|lyrics?|audio|hd|4k|mv/gi, ' ').replace(/\s+/g, ' ').trim()} ${t.artist}`.trim()
let sugSeq = 0
/** YouTube search autocomplete. Uses Google's public suggest endpoint via JSONP (no CORS headers on it); resolves [] on any failure. */
export function ytSuggest(q: string): Promise<string[]> {
  return new Promise((res) => {
    const cb = `__pwsug${++sugSeq}`, w = window as unknown as Record<string, unknown>, s = document.createElement('script')
    const done = (v: string[]) => { clearTimeout(to); delete w[cb]; s.remove(); res(v) }, to = setTimeout(() => done([]), 2500)
    w[cb] = (d: unknown) => { const a = Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as unknown[]) : []; done(a.map((x) => String(Array.isArray(x) ? x[0] : x)).slice(0, 6)) }
    s.onerror = () => done([]); s.src = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(q)}&jsonp=${cb}`; document.head.appendChild(s)
  })
}

export type HiArt = { url: string; bars: boolean }
const artCache = new Map<string, Promise<HiArt>>()
const probe = (url: string) => new Promise<boolean>((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth > 120); i.onerror = () => res(false); i.src = url }) // YouTube answers a missing size with a 120×90 placeholder
/** Best available cover: maxresdefault → sddefault → hqdefault → medium thumbnail. `bars` = 4:3 image with letterbox bars (crop them when showing it square). Cached per video. */
export function hiResArt(t?: Track): Promise<HiArt | null> {
  if (!t) return Promise.resolve(null)
  if (t.kind !== 'yt' || !t.ytId) return Promise.resolve(t.art ? { url: t.art, bars: false } : null)
  const id = t.ytId, hit = artCache.get(id); if (hit) return hit
  const base = `https://i.ytimg.com/vi/${id}/`
  const p = (async (): Promise<HiArt> => {
    if (await probe(base + 'maxresdefault.jpg')) return { url: base + 'maxresdefault.jpg', bars: false }
    if (await probe(base + 'sddefault.jpg')) return { url: base + 'sddefault.jpg', bars: true }
    if (await probe(base + 'hqdefault.jpg')) return { url: base + 'hqdefault.jpg', bars: true }
    return { url: t.art || base + 'mqdefault.jpg', bars: false }
  })()
  artCache.set(id, p); return p
}
