import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { isAndroidApp } from './config'

// One place for lock-screen / notification / headset controls.
//  • Web + iOS: the browser's navigator.mediaSession (unchanged behaviour).
//  • Android app: the native PulseWavePlayback plugin, which drives a foreground service with a MediaSession and notification.
// usePlayer calls only these helpers, so it never touches MediaMetadata (missing in Android WebView) directly.

export type SessionAction = 'play' | 'pause' | 'previoustrack' | 'nexttrack' | 'stop' | 'seekto' | 'seekbackward' | 'seekforward'
export type ActionHandler = (d: { seekTime?: number; seekOffset?: number }) => void
type Art = { src: string; sizes?: string; type?: string }

interface PulseWavePlaybackPlugin {
  start(): Promise<void>
  stop(): Promise<void>
  setMetadata(o: { title: string; artist: string; album: string; artworkUrl: string; durationMs: number }): Promise<void>
  setState(o: { playing: boolean; positionMs: number; durationMs: number }): Promise<void>
  addListener(event: 'mediaAction', fn: (e: { action: string; seekMs?: number }) => void): Promise<PluginListenerHandle>
}
const Native = registerPlugin<PulseWavePlaybackPlugin>('PulseWavePlayback')

const handlers = new Map<string, ActionHandler>()
let listening: Promise<void> | null = null
const now = { title: '', artist: '', album: '', artwork: '', playing: false, position: 0, duration: 0 }
const web = () => ('mediaSession' in navigator ? navigator.mediaSession : null)

/** Native events → the same handlers the browser would call. */
function listen() {
  listening ??= Native.addListener('mediaAction', (e) => {
    handlers.get(e.action)?.({ seekTime: e.seekMs != null ? e.seekMs / 1000 : undefined })
  }).then(() => undefined, () => { listening = null })
  return listening
}

export const sessionSupported = () => isAndroidApp() || !!web()

export function setSessionAction(action: SessionAction, handler: ActionHandler | null) {
  if (isAndroidApp()) {
    if (handler) handlers.set(action, handler); else handlers.delete(action)
    void listen(); return
  }
  try { web()?.setActionHandler(action, handler as unknown as MediaSessionActionHandler | null) } catch { /* action not supported by this browser */ }
}

/** Title, artist, album and artwork. Native artwork must be an internet (https) URL; app-local images are skipped. */
export function setSessionMeta(m: { title: string; artist: string; album: string; artwork: Art[] }) {
  if (isAndroidApp()) {
    now.title = m.title; now.artist = m.artist; now.album = m.album
    now.artwork = m.artwork.map((a) => a.src).find((s) => s.startsWith('https://')) ?? ''
    void listen(); void Native.setMetadata({ title: now.title, artist: now.artist, album: now.album, artworkUrl: now.artwork, durationMs: Math.round(now.duration * 1000) }).catch(() => {})
    return
  }
  if (!web() || typeof MediaMetadata === 'undefined') return
  web()!.metadata = new MediaMetadata({ title: m.title, artist: m.artist, album: m.album, artwork: m.artwork })
}

/** 'none' = nothing loaded (notification removed), 'playing' / 'paused' otherwise. */
export function setSessionState(state: 'none' | 'playing' | 'paused') {
  if (isAndroidApp()) {
    now.playing = state === 'playing'
    if (state === 'none') { void Native.stop().catch(() => {}); return }
    if (state === 'playing') void listen().then(() => Native.start()).catch(() => {})
    pushNative(); return
  }
  const s = web(); if (s) s.playbackState = state
}

/** Lock-screen scrubber position. Call on play/pause/seek/duration changes, not every frame. */
export function setSessionPosition(p: { duration: number; position: number; playbackRate?: number }) {
  if (isAndroidApp()) { now.duration = p.duration; now.position = p.position; pushNative(); return }
  try { web()?.setPositionState?.({ duration: p.duration, position: p.position, playbackRate: p.playbackRate }) } catch { /* invalid state */ }
}

function pushNative() {
  void Native.setState({ playing: now.playing, positionMs: Math.round(now.position * 1000), durationMs: Math.round(now.duration * 1000) }).catch(() => {})
}
