import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { GOOGLE_CLIENT_ID, googleSignInSupported, isNative } from './lib/config'
import { listenForGoogleRedirect, startNativeGoogleSignIn } from './lib/googleNative'
import { cloudEnabled, firebaseRestore, firebaseSignIn, firebaseSignOut, startSync } from './lib/cloud'
import { migrateGuest, setNamespace } from './lib/store'

declare global { interface Window { google?: any } }
export type User = { uid: string; email: string; name: string; picture: string; via: 'firebase' | 'local' }
type Ctx = { user: User | null; sync: string; error: string; renderButton: (el: HTMLElement | null) => void; signIn: () => Promise<void>; signOut: () => Promise<void> }
const C = createContext<Ctx>({ user: null, sync: '', error: '', renderButton: () => {}, signIn: async () => {}, signOut: async () => {} })
export const useAuth = () => useContext(C)
const SESSION = 'pw-session'
const loadSession = (): User | null => { try { return JSON.parse(localStorage.getItem(SESSION) || 'null') } catch { return null } }
const decode = (t: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
let gis: Promise<void> | null = null
export const loadGIS = () => (gis ??= new Promise<void>((res, rej) => { if (window.google?.accounts) return res(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error('Could not load Google sign-in')); document.head.appendChild(s) }))

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => { const s = loadSession(); setNamespace(s ? s.uid : ''); return s })
  const [sync, setSync] = useState(''); const [error, setError] = useState(''); const init = useRef<Promise<void> | null>(null)
  const apply = (u: User | null) => { // namespace first, then state: <App key=uid> remounts and re-reads everything for this account
    if (u) { migrateGuest(u.uid); localStorage.setItem(SESSION, JSON.stringify(u)) } else localStorage.removeItem(SESSION)
    setNamespace(u ? u.uid : ''); setUser(u)
  }
  const onCred = async (resp: { credential: string }) => {
    setError('')
    try {
      const p = decode(resp.credential); let uid = 'g' + p.sub, via: User['via'] = 'local'
      if (cloudEnabled) { try { uid = await firebaseSignIn(resp.credential); via = 'firebase' } catch (e) { setError('Cloud sync unavailable: ' + (e as Error).message) } }
      apply({ uid, email: p.email, name: p.name, picture: p.picture, via })
    } catch (e) { setError((e as Error).message) }
  }
  const credRef = useRef(onCred); credRef.current = onCred
  const ensure = () => (init.current ??= loadGIS().then(() => window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r: { credential: string }) => credRef.current(r), auto_select: false, cancel_on_tap_outside: true, use_fedcm_for_prompt: true })).catch((e) => { setError((e as Error).message); init.current = null }) as Promise<void>)
  // Inside the iOS app Google's web button cannot run (Google blocks embedded WebViews), so native builds use signIn() instead.
  const renderButton = (el: HTMLElement | null) => { if (!el || isNative()) return; void ensure().then(() => { if (window.google?.accounts) { el.innerHTML = ''; window.google.accounts.id.renderButton(el, { type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', width: Math.min(320, el.clientWidth || 280) }) } }) }
  const signIn = async () => { setError(''); if (!googleSignInSupported()) return setError('Google sign-in isn’t used in the Android app. Your library stays on this device.'); try { await startNativeGoogleSignIn() } catch (e) { setError('Could not open Google sign-in: ' + (e as Error).message) } }
  const signOut = async () => { try { window.google?.accounts?.id.disableAutoSelect() } catch { /* ignore */ } try { await firebaseSignOut() } catch { /* ignore */ } apply(null) }
  useEffect(() => { // native: Google sends the user back to the app through the reversed client ID scheme
    if (!isNative() || !googleSignInSupported()) return
    const h = listenForGoogleRedirect((t) => void credRef.current({ credential: t }), (m) => setError(m))
    return () => { void h.then((x) => x.remove()).catch(() => {}) }
  }, [])
  useEffect(() => { if (user?.via === 'firebase') void firebaseRestore().then((ok) => { if (!ok) apply(null) }).catch(() => {}) }, [])
  useEffect(() => {
    if (user?.via !== 'firebase') { setSync(user ? 'local' : ''); return }
    let dead = false, stop = () => {}; startSync(user.uid, setSync).then((s) => { if (dead) s(); else stop = s }).catch(() => setSync('error')); return () => { dead = true; stop() }
  }, [user?.uid])
  return <C.Provider value={{ user, sync, error, renderButton, signIn, signOut }}>{children}</C.Provider>
}
