import { useLS } from '../lib/store'
import { sessionSupported, setSessionAction, setSessionMeta, setSessionPosition, setSessionState, type ActionHandler, type SessionAction } from '../lib/mediaSession'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FLAT, FX, PRESETS, buildChain, rateOf } from '../lib/fx'
import { AUDIO_RE, DailyEntry, dayKey, hiResArt, Lyr, Playlist, Stats, Track, cleanQuery, fetchLyrics, getFile, monthKey, parseName, putFile, renderMp3, saveBlob, stripAuto, uid, ytFetch } from '../lib/media'

declare global { interface Window { YT: any; onYouTubeIframeAPIReady: () => void } }
export { useLS }
const ytRate = (f: FX) => Math.min(2, Math.max(0.25, f.on ? f.slow * f.speed : 1))
/** Plain-language reason for a YouTube player error (codes: developers.google.com/youtube/iframe_api_reference#onError). Negative codes are the app's own. */
export const ytErrorText = (code: number | null): string => {
  const msg: Record<number, string> = {
    2: 'That video link isn’t valid.', 5: 'This device couldn’t play the video.', 100: 'This video was removed or is private.',
    101: 'The owner doesn’t allow this video to play outside YouTube.', 150: 'The owner doesn’t allow this video to play outside YouTube.',
    153: 'This video can’t be played inside the app.', [-1]: 'YouTube couldn’t load. Check your connection.', [-2]: 'The player couldn’t start.',
  }
  return msg[code ?? 0] || 'This video can’t be played in the app.'
}
// One shared loader for the IFrame API script. Calling it twice used to add two copies, and a failed download left playback waiting forever.
let ytApi: Promise<void> | null = null
const loadYT = () => (ytApi ??= new Promise<void>((res, rej) => {
  if (window.YT?.Player) return res()
  const fail = () => { ytApi = null; rej(new Error('YouTube unavailable')) }
  const timer = setTimeout(fail, 15000)
  window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); res() }
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'
  s.onerror = () => { clearTimeout(timer); s.remove(); fail() }
  document.head.appendChild(s)
}))

export function usePlayer(ytKey: string, area: string) {
  const [lib, setLib] = useLS<Track[]>('lib', []); const [liked, setLiked] = useLS<Track[]>('liked', [])
  const [dls, setDls] = useLS<Track[]>('dls', []); const [recent, setRecent] = useLS<Track[]>('recent', [])
  const [playlists, setPlaylists] = useLS<Playlist[]>('playlists', []); const [autoplay, setAutoplay] = useLS('autoplay', true)
  const [stats, setStats] = useLS<Stats>('stats', {}); const [daily, setDaily] = useLS<DailyEntry[]>('daily', []); const [sink, setSink] = useLS('sink', '')
  const [queue, setQueue] = useState<Track[]>([]); const [qi, setQi] = useState(0)
  const [playing, setPlaying] = useState(false); const [time, setTime] = useState(0); const [dur, setDur] = useState(0)
  const [vol, setVolS] = useLS('vol', 0.8); const [shuf, setShuf] = useState(false); const [rep, setRep] = useState(false)
  const [fx, setFxS] = useState<FX>(FLAT); const [preset, setPreset] = useState('Flat')
  const [toast, setToast] = useState(''); const [ytErr, setYtErr] = useState<number | null>(null); const [bgNote, setBgNote] = useState('')
  const [lyr, setLyr] = useState<Lyr | null | 'loading'>(null)
  const [pickTrack, setPickTrack] = useState<Track | null>(null); const [creating, setCreating] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null); if (!audio.current && typeof Audio !== 'undefined') { audio.current = new Audio(); audio.current.preload = 'auto'; audio.current.setAttribute('playsinline', '') }
  const ctx = useRef<AudioContext | null>(null); const apply = useRef<((f: FX) => void) | null>(null)
  const yt = useRef<any>(null); const url = useRef(''); const nextRef = useRef<(auto?: boolean) => unknown>(() => {})
  const fxRef = useRef(fx); fxRef.current = fx; const volRef = useRef(vol); volRef.current = vol
  const queueRef = useRef(queue); queueRef.current = queue; const libRef = useRef(lib); libRef.current = lib
  const keyRef = useRef(ytKey); keyRef.current = ytKey; const areaRef = useRef(area); areaRef.current = area
  const played = useRef(new Set<string>()); const prefetched = useRef('')
  const userPaused = useRef(false); const hiddenAt = useRef(0); const wasPlaying = useRef(false); const switching = useRef(false)
  const cur: Track | undefined = queue[qi]; const isYt = cur?.kind === 'yt'
  const curRef = useRef(cur); curRef.current = cur
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3500) }

  const setRate = (f: FX) => { const a = audio.current!; const keep = f.slow === 1 && f.pitch === 0; a.preservesPitch = keep; (a as any).webkitPreservesPitch = keep; a.playbackRate = rateOf(f) }
  // The Web Audio graph is only built once an EQ/effect is really used. Plain <audio> keeps playing with the screen off (iOS suspends AudioContext on lock).
  const neutral = (f: FX) => !f.on || (f.eq.every((v) => v === 0) && f.bass === 0 && f.reverb === 0 && f.drive === 0)
  const initAudio = () => { if (ctx.current) return; const c = new AudioContext(); ctx.current = c; apply.current = buildChain(c, c.createMediaElementSource(audio.current!), c.destination); apply.current(fxRef.current); void c.resume().catch(() => {}) }
  useEffect(() => { const r = () => { if (ctx.current?.state === 'suspended' && !audio.current!.paused) void ctx.current.resume().catch(() => {}) }; addEventListener('pointerdown', r); document.addEventListener('visibilitychange', r); return () => { removeEventListener('pointerdown', r); document.removeEventListener('visibilitychange', r) } }, [])
  useEffect(() => { if (!neutral(fx)) initAudio(); apply.current?.(fx); if (audio.current) setRate(fx); try { yt.current?.setPlaybackRate?.(ytRate(fx)) } catch { /* player not ready */ } }, [fx])
  useEffect(() => { if (audio.current) audio.current.volume = vol; try { yt.current?.setVolume?.(vol * 100) } catch { /* not ready */ } }, [vol])

  useEffect(() => { // audio element events
    const a = audio.current!; const h: Record<string, () => void> = {
      timeupdate: () => { if (!document.hidden) setTime(a.currentTime) }, durationchange: () => { setDur(isFinite(a.duration) ? a.duration : 0); syncPos() }, loadedmetadata: () => { setDur(isFinite(a.duration) ? a.duration : 0); syncPos() },
      play: () => { setPlaying(true); setBgNote(''); syncPos() }, pause: () => { setPlaying(false); syncPos(); screenOffPause() }, ratechange: () => syncPos(), seeked: () => syncPos(), ended: () => void nextRef.current(true), error: () => { if (a.src) { say('Could not play this file — skipping'); void nextRef.current(true) } } }
    Object.entries(h).forEach(([k, f]) => a.addEventListener(k, f)); return () => Object.entries(h).forEach(([k, f]) => a.removeEventListener(k, f))
  }, [])

  const destroyYT = () => { try { yt.current?.destroy?.() } catch { /* already gone */ } yt.current = null }
  // iOS can leave an embedded video cued (not started) when it was not started by a tap. Say how to start it instead of staying silent.
  const watchStart = (t: Track) => setTimeout(() => { try { const st = yt.current?.getPlayerState?.(); if (curRef.current?.id === t.id && (st === -1 || st === 5)) setBgNote('YouTube is waiting for you to start the video. Tap Resume.') } catch { /* player not ready */ } }, 4000)
  const startYT = async (t: Track) => {
    try { await loadYT() } catch { setYtErr(-1); return }
    if (yt.current?.loadVideoById) { yt.current.loadVideoById(t.ytId); watchStart(t); return }
    const host = document.getElementById('yt-slot'); if (!host) { setYtErr(-2); return }
    host.innerHTML = ''; const el = document.createElement('div'); host.appendChild(el) // fresh node each time: the API replaces its target element
    yt.current = new window.YT.Player(el, { width: '100%', height: '100%', videoId: t.ytId,
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, enablejsapi: 1, origin: location.origin }, // origin: the embed refuses requests whose origin is not declared (error 153)
      events: {
        onReady: (e: any) => { e.target.setVolume(volRef.current * 100); e.target.setPlaybackRate(ytRate(fxRef.current)); watchStart(t) },
        onStateChange: (e: any) => { if (e.data === 0) void nextRef.current(true); else if (e.data === 1) { setPlaying(true); setBgNote('') } else if (e.data === 2) { setPlaying(false); screenOffPause() } },
        onError: (e: any) => { setPlaying(false); destroyYT(); setYtErr(e.data) } } })
  }
  useEffect(() => { if (!isYt) return; const iv = setInterval(() => { if (document.hidden) return; const p = yt.current; if (p?.getCurrentTime) { setTime(p.getCurrentTime()); setDur(p.getDuration() || 0) } }, 250); return () => clearInterval(iv) }, [isYt])
  useEffect(() => { if (ytErr == null || queue.length < 2) return; const t = setTimeout(() => void nextRef.current(), 5000); return () => clearTimeout(t) }, [ytErr, queue.length])

  const resolveYt = async (t: Track): Promise<string> => { // starter tracks carry only a title/artist: find the YouTube video once, then remember it
    let cache: Record<string, string> = {}; try { cache = JSON.parse(localStorage.getItem('pw-resolved') || '{}') } catch { /* fresh */ }
    if (cache[t.id]) return cache[t.id]
    const id = (await ytFetch(t.q || cleanQuery(t), keyRef.current)).items[0]?.ytId || ''
    if (id) { cache[t.id] = id; try { localStorage.setItem('pw-resolved', JSON.stringify(cache)) } catch { /* full */ } } return id
  }
  const start = async (t0: Track) => {
    let t = t0
    if (t.kind === 'yt' && !t.ytId) { const id = await resolveYt(t); if (!id) { say('Couldn’t find this song on YouTube'); return } t = { ...t, ytId: id }; const done = t; setQueue((q) => q.map((x) => (x.id === done.id ? done : x))) }
    played.current.add(t.id); userPaused.current = false; switching.current = true; setTimeout(() => (switching.current = false), 1500); setBgNote(''); setRecent([stripAuto(t), ...recent.filter((r) => r.id !== t.id)].slice(0, 30)); setTime(0); setDur(0); setYtErr(null)
    if (t.kind === 'local') {
      try { yt.current?.pauseVideo?.() } catch { /* ignore */ }
      const f = await getFile(t.id); if (!f) { say('File missing — re-import it'); return }
      if (url.current) URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(f)
      const a = audio.current!; if (ctx.current) await ctx.current.resume().catch(() => {}); a.src = url.current; setRate(fxRef.current)
      try { await a.play() } catch { say('Playback was blocked — tap play') }
    } else { audio.current!.pause(); await startYT(t) }
  }
  const play = (list: Track[], i: number) => { if (!list[i]) return; setQueue(list); setQi(i); void start(list[i]) }
  const toggle = () => {
    if (!cur) return
    if (isYt) { userPaused.current = playing; setBgNote(''); playing ? yt.current?.pauseVideo?.() : yt.current?.playVideo?.() }
    else { const a = audio.current!; userPaused.current = !a.paused; setBgNote(''); a.paused ? void a.play().catch(() => {}) : a.pause() }
  }
  const seek = (v: number) => { if (!cur) return; if (isYt) yt.current?.seekTo?.(v, true); else audio.current!.currentTime = v; setTime(v) }

  // ---- smart autoplay: similar songs when the queue runs out ----
  const related = async (t: Track): Promise<Track[]> => {
    const have = new Set([...queueRef.current.map((x) => x.id), ...played.current]); const keep = (x: Track) => !have.has(x.id); let out: Track[] = []
    if (t.kind === 'yt') out = (await ytFetch(cleanQuery(t), keyRef.current)).items.filter(keep).slice(0, 5)
    else {
      const L = libRef.current.filter(keep), words = new Set(t.title.toLowerCase().split(/\W+/).filter((w) => w.length > 3))
      const same = t.artist !== 'Unknown artist' ? L.filter((x) => x.artist === t.artist) : []
      const kw = L.filter((x) => !same.includes(x) && x.title.toLowerCase().split(/\W+/).some((w) => words.has(w)))
      const rest = L.filter((x) => !same.includes(x) && !kw.includes(x)).sort(() => Math.random() - 0.5)
      out = [...same, ...kw, ...rest].slice(0, 5)
    }
    return out.map((x) => ({ ...x, auto: true }))
  }
  const next = async (auto = false) => {
    if (!queue.length) return; if (auto && rep) return void start(queue[qi])
    const last = qi === queue.length - 1
    if (last && !shuf && autoplay && cur) {
      const more = await related(cur)
      if (more.length) { const q = [...queueRef.current, ...more]; setQueue(q); setQi(qi + 1); void start(q[qi + 1]); say('Autoplay: similar songs added to Up next'); return }
    }
    if (auto && last && !shuf) return setPlaying(false)
    const n = shuf ? Math.floor(Math.random() * queue.length) : (qi + 1) % queue.length; setQi(n); void start(queue[n])
  }
  nextRef.current = next
  useEffect(() => { // top up Up next shortly before the last track ends
    if (!autoplay || !cur || qi !== queue.length - 1 || dur <= 0) return
    if (time >= Math.max(dur - 25, dur * 0.8) && prefetched.current !== cur.id) {
      prefetched.current = cur.id; const id = cur.id
      void related(cur).then((more) => { const q = queueRef.current; if (more.length && q[q.length - 1]?.id === id) setQueue([...q, ...more]) })
    }
  }, [Math.floor(time / 3), autoplay, qi, queue.length])
  useEffect(() => { try { (audio.current as any)?.setSinkId?.(sink); (ctx.current as any)?.setSinkId?.(sink) } catch { /* unsupported */ } }, [sink])
  const pickOutput = () => { const a = audio.current as any; if (a?.webkitShowPlaybackTargetPicker) a.webkitShowPlaybackTargetPicker(); else if (a?.remote?.prompt) void a.remote.prompt().catch(() => {}); else say('Audio output follows your device’s system setting') }
  const prev = () => { const pos = isYt ? yt.current?.getCurrentTime?.() ?? time : audio.current!.currentTime; if (pos > 3) return seek(0); const n = (qi - 1 + queue.length) % queue.length; setQi(n); void start(queue[n]) }
  const enqueue = (t: Track, atNext = false) => {
    if (!queue.length) return play([stripAuto(t)], 0)
    const q = [...queue]; q.splice(atNext ? qi + 1 : q.length, 0, stripAuto(t)); setQueue(q); say(atNext ? 'Playing next' : 'Added to queue')
  }
  const isLiked = (t?: Track) => !!t && liked.some((l) => l.id === t.id)
  const like = (t?: Track) => { if (t) setLiked(isLiked(t) ? liked.filter((l) => l.id !== t.id) : [stripAuto(t), ...liked]) }
  const setFx = (p: Partial<FX>) => { setFxS({ ...fx, ...p }); setPreset('') }
  const usePreset = (n: string) => { setFxS({ ...FLAT, ...PRESETS[n] }); setPreset(n) }

  // ---- playlists ----
  const createPlaylist = (name: string, desc = '', color = '#8b5cf6', first?: Track) => {
    const p: Playlist = { id: 'pl' + uid(), name: name.trim() || 'New playlist', desc: desc.trim(), color, tracks: first ? [stripAuto(first)] : [] }
    setPlaylists([...playlists, p]); return p
  }
  const addToPlaylist = (id: string, t: Track) => setPlaylists(playlists.map((p) => (p.id !== id ? p : p.tracks.some((x) => x.id === t.id) ? p : { ...p, tracks: [...p.tracks, stripAuto(t)] })))
  const removeFromPlaylist = (id: string, tid: string) => setPlaylists(playlists.map((p) => (p.id === id ? { ...p, tracks: p.tracks.filter((x) => x.id !== tid) } : p)))
  const updatePlaylist = (id: string, patch: Partial<Playlist>) => setPlaylists(playlists.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  const deletePlaylist = (id: string) => setPlaylists(playlists.filter((p) => p.id !== id))

  // ---- listening analytics (local only): time, plays and area per artist per month ----
  const statsRef = useRef(stats); const dailyRef = useRef(daily); const dailyDirty = useRef(false); const lAcc = useRef({ id: '', secs: 0, counted: false }); const dirty = useRef(false);
  useEffect(() => { statsRef.current = stats }, [stats]); useEffect(() => { dailyRef.current = daily }, [daily]) // cloud edits from another device
  const acc = useRef({ id: '', secs: 0, counted: false })
  useEffect(() => {
    if (!playing || !cur || cur.artist === 'Unknown artist') return; const t = cur; let last = Date.now()
    const iv = setInterval(() => {
      const now = Date.now(), dt = Math.min(now - last, 120000); last = now // real elapsed time: background tabs throttle timers
      const S = statsRef.current, mm = (S[monthKey()] ??= {}), a = (mm[t.artist] ??= { ms: 0, art: t.art, songs: {}, areas: {} })
      a.art = a.art || t.art; a.ms += dt; const s = (a.songs[t.id] ??= { t: t.title, plays: 0, ms: 0 }); s.ms += dt; a.areas[areaRef.current] = (a.areas[areaRef.current] || 0) + dt
      if (acc.current.id !== t.id) acc.current = { id: t.id, secs: 0, counted: false }
      acc.current.secs += dt / 1000; if (!acc.current.counted && acc.current.secs >= 20) { acc.current.counted = true; s.plays++ }; dirty.current = true
    }, 1000); return () => clearInterval(iv)
  }, [playing, cur?.id])
  useEffect(() => { // listening ledger (all tracks) → Wrapped
    if (!playing || !cur) return; const t = cur; let last = Date.now()
    const iv = setInterval(() => {
      const now = Date.now(), dt = Math.min(now - last, 120000); last = now; const day = dayKey(), L = dailyRef.current
      let e = L.find((x) => x.d === day && x.id === t.id); if (!e) { e = { d: day, id: t.id, t: t.title, a: t.artist, art: t.art, ms: 0, plays: 0 }; L.push(e) }
      e.ms += dt; if (lAcc.current.id !== t.id) lAcc.current = { id: t.id, secs: 0, counted: false }; lAcc.current.secs += dt / 1000
      if (!lAcc.current.counted && lAcc.current.secs >= 20) { lAcc.current.counted = true; e.plays++ }; dailyDirty.current = true
    }, 1000); return () => clearInterval(iv)
  }, [playing, cur?.id])
  useEffect(() => {
    const flush = () => { if (dirty.current) { dirty.current = false; setStats({ ...statsRef.current }) } if (dailyDirty.current) { dailyDirty.current = false; const L = dailyRef.current; if (L.length > 6000) L.splice(0, L.length - 6000); setDaily([...L]) } }
    const iv = setInterval(flush, 5000), save = flush
    addEventListener('pagehide', save); addEventListener('beforeunload', save); return () => { clearInterval(iv); removeEventListener('pagehide', save); removeEventListener('beforeunload', save) }
  }, [])

  const importFiles = async (files: FileList | null) => {
    if (!files) return; const added: Track[] = []
    for (const f of Array.from(files)) {
      if (!(f.type.startsWith('audio/') || AUDIO_RE.test(f.name))) continue
      const id = uid(); await putFile(id, f); const { artist, title } = parseName(f.name); added.push({ id, kind: 'local', title, artist })
    }
    setLib([...lib, ...added]); say(added.length ? `Imported ${added.length} file${added.length > 1 ? 's' : ''}` : 'No audio files found')
  }
  const exportTrack = async (t: Track, processed: boolean) => {
    if (t.kind !== 'local') return say('Only local files can be exported')
    try { const f = await getFile(t.id); if (!f) return say('File missing'); say(processed ? 'Rendering…' : 'Preparing…')
      saveBlob(processed ? await renderMp3(f, fx) : f, `${t.artist === 'Unknown artist' ? '' : t.artist + ' - '}${t.title}${processed ? ' (EQ).mp3' : '.audio'}`)
      setDls([stripAuto(t), ...dls.filter((d) => d.id !== t.id)]); say('Saved')
    } catch (e) { say('Export failed: ' + (e as Error).message) }
  }

  const loadLyr = useCallback(async () => { if (!cur) return setLyr(null); const id = cur.id; setLyr('loading'); const r = await fetchLyrics(cur); if (queueRef.current[qi]?.id === id) setLyr(r) }, [cur?.id])
  useEffect(() => { void loadLyr() }, [loadLyr])
  // ---- screen-off recovery: a pause right after the screen turned off that the user didn't ask for → try once, then explain ----
  const screenOffNote = (c: Track) => c.kind === 'yt' ? 'YouTube paused playback when the screen turned off. Your phone’s browser doesn’t let embedded YouTube keep playing while locked — tap Resume to continue.' : 'Playback paused when the screen turned off. Tap Resume to continue.'
  const live = (c?: Track) => (c?.kind === 'yt' ? yt.current?.getPlayerState?.() === 1 : !!c && !audio.current!.paused)
  const screenOffPause = () => {
    const c = curRef.current; if (!c || userPaused.current || switching.current || !document.hidden || Date.now() - hiddenAt.current > 2000) return
    setTimeout(() => { try { if (c.kind === 'yt') yt.current?.playVideo?.(); else if (!audio.current!.ended) void audio.current!.play().catch(() => {}) } catch { /* blocked by the browser */ }
      setTimeout(() => { if (curRef.current?.id === c.id && !live(c)) setBgNote(screenOffNote(c)) }, 1200) }, 250)
  }
  // ---- lock screen / notification shade / headset keys (Media Session API) ----
  const syncPos = () => { // lets the OS scrubber advance on its own; only called on play/pause/seek/rate changes (no polling)
    const c = curRef.current; if (!sessionSupported() || !c) return
    try {
      const yk = c.kind === 'yt', a = audio.current!, p = yt.current
      const duration = yk ? p?.getDuration?.() || 0 : a.duration, position = yk ? p?.getCurrentTime?.() || 0 : a.currentTime
      if (isFinite(duration) && duration > 0) setSessionPosition({ duration, position: Math.min(Math.max(position, 0), duration), playbackRate: yk ? p?.getPlaybackRate?.() || 1 : a.playbackRate || 1 })
    } catch { /* unsupported or invalid state */ }
  }
  const api = useRef({ resume: () => {}, pause: () => {}, next: () => {}, prev: () => {}, seek: (_v: number) => {}, seekBy: (_d: number) => {} })
  const pos = () => (isYt ? yt.current?.getCurrentTime?.() ?? time : audio.current!.currentTime)
  api.current = { resume: () => { userPaused.current = false; if (isYt) yt.current?.playVideo?.(); else void audio.current!.play().catch(() => {}) }, pause: () => { userPaused.current = true; if (isYt) yt.current?.pauseVideo?.(); else audio.current!.pause() },
    next: () => void next(), prev, seek, seekBy: (d) => seek(Math.max(0, Math.min(dur || 1e9, pos() + d))) }
  useEffect(() => { // metadata + artwork on every track change; upgrades to the highest-resolution cover once it is known
    if (!sessionSupported() || !cur) return
    const hq = cur.kind === 'yt' && cur.ytId ? `https://i.ytimg.com/vi/${cur.ytId}/hqdefault.jpg` : ''
    const base = [hq && { src: hq, sizes: '480x360', type: 'image/jpeg' }, cur.art && { src: cur.art, sizes: '320x180', type: 'image/jpeg' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }].filter(Boolean) as { src: string; sizes?: string; type?: string }[]
    const set = (extra: { src: string; sizes?: string; type?: string }[]) => setSessionMeta({ title: cur.title, artist: cur.artist, album: cur.kind === 'yt' ? 'YouTube' : cur.auto ? 'PulseWave · Autoplay' : 'PulseWave', artwork: [...extra, ...base] })
    set([]); syncPos(); let dead = false
    void hiResArt(cur).then((r) => { if (!dead && r) set([{ src: r.url, sizes: r.url.includes('maxres') ? '1280x720' : r.url.includes('sddefault') ? '640x480' : '480x360', type: 'image/jpeg' }]) })
    return () => { dead = true }
  }, [cur?.id])
  useEffect(() => { if (sessionSupported()) setSessionState(cur ? (playing ? 'playing' : 'paused') : 'none'); syncPos() }, [playing, cur?.id])
  useEffect(() => { // handlers are registered once and call the latest functions through `api`; Android routes them through the native service
    const set = (a: SessionAction, f: ActionHandler | null) => setSessionAction(a, f)
    set('play', () => api.current.resume()); set('pause', () => api.current.pause()); set('previoustrack', () => api.current.prev()); set('nexttrack', () => api.current.next()); set('stop', () => api.current.pause())
    set('seekto', (d) => { if (d.seekTime != null) api.current.seek(d.seekTime) }); set('seekbackward', (d) => api.current.seekBy(-(d.seekOffset || 10))); set('seekforward', (d) => api.current.seekBy(d.seekOffset || 10))
    return () => (['play', 'pause', 'previoustrack', 'nexttrack', 'stop', 'seekto', 'seekbackward', 'seekforward'] as SessionAction[]).forEach((a) => set(a, null))
  }, [])
  useEffect(() => { // screen off / app switch: remember what was playing; when we come back, resync the UI and try to resume once
    const v = () => {
      const a = audio.current!, c = curRef.current
      if (document.hidden) { hiddenAt.current = Date.now(); wasPlaying.current = live(c); return }
      if (!c || c.kind === 'local') { setTime(a.currentTime); setDur(isFinite(a.duration) ? a.duration : 0); setPlaying(!a.paused && !!c) } else setPlaying(yt.current?.getPlayerState?.() === 1)
      if (c && wasPlaying.current && !userPaused.current && !live(c)) {
        try { if (c.kind === 'yt') yt.current?.playVideo?.(); else void a.play().catch(() => {}) } catch { /* blocked */ }
        setTimeout(() => { if (curRef.current?.id === c.id && !live(c)) setBgNote(screenOffNote(c)) }, 1200)
      }
      wasPlaying.current = false
    }
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v)
  }, [])

  return { lib, setLib, liked, dls, recent, queue, qi, cur, isYt, playing, time, dur, vol, setVol: setVolS, shuf, setShuf, rep, setRep, fx, setFx, setFxS, preset, usePreset,
    toast, say, ytErr, lyr, loadLyr, play, toggle, seek, next, prev, like, isLiked, importFiles, exportTrack, setQi, start, enqueue,
    daily, sink, setSink, pickOutput, bgNote, setBgNote, autoplay, setAutoplay, playlists, createPlaylist, addToPlaylist, removeFromPlaylist, updatePlaylist, deletePlaylist, stats, pickTrack, setPickTrack, creating, setCreating }
}
export type Player = ReturnType<typeof usePlayer>