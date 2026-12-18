import { useEffect, useState } from 'react'
/** Every persisted value lives under an account namespace (guest = ''), so each Google account keeps its own data on this device. */
export const SYNC_KEYS = ['liked', 'playlists', 'recent', 'stats', 'daily', 'profile', 'rs', 'rm', 'rve', 'liquid', 'autoplay', 'area', 'perf', 'lyricsMode', 'lyricsStyle', 'lyricsSize']
let ns = ''
export const setNamespace = (uid: string) => { ns = uid ? uid + '|' : '' }
type L = (v: unknown) => void
const subs = new Map<string, Set<L>>()
export const hooks: { onWrite?: (k: string, v: unknown, t: number) => void } = {}
export function readKey<V>(k: string, d: V): V { try { const x = localStorage.getItem(ns + k); return x ? (JSON.parse(x) as V) : d } catch { return d } }
export const hasKey = (k: string) => localStorage.getItem(ns + k) != null
export const keyTime = (k: string) => Number(localStorage.getItem(ns + '__t_' + k) || 0)
/** remoteT set = value came from the cloud (don't push it back). */
export function writeKey(k: string, v: unknown, remoteT?: number) {
  const t = remoteT ?? Date.now()
  try { localStorage.setItem(ns + k, JSON.stringify(v)); localStorage.setItem(ns + '__t_' + k, String(t)) } catch { /* storage full */ }
  subs.get(k)?.forEach((f) => f(v)); if (remoteT === undefined) hooks.onWrite?.(k, v, t)
}
/** First sign-in on this device: bring the guest data along so nothing is lost. */
export function migrateGuest(uid: string) {
  for (const k of SYNC_KEYS) { const g = localStorage.getItem(k), a = uid + '|' + k; if (g != null && localStorage.getItem(a) == null) { localStorage.setItem(a, g); localStorage.setItem(uid + '|__t_' + k, localStorage.getItem('__t_' + k) || String(Date.now())) } }
}
export function useLS<V>(k: string, d: V): [V, (v: V) => void] {
  const [v, s] = useState<V>(() => readKey(k, d))
  useEffect(() => { const f: L = (x) => s(x as V); if (!subs.has(k)) subs.set(k, new Set()); subs.get(k)!.add(f); return () => { subs.get(k)!.delete(f) } }, [k])
  return [v, (n) => writeKey(k, n)]
}
