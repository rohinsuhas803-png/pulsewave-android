import { SYNC_KEYS, hasKey, hooks, keyTime, readKey, writeKey } from './store'
// Cloud sync is ON only when these VITE_FIREBASE_* variables exist (see .env.example). Without them everything stays on this device, per Google account.
const cfg = { apiKey: import.meta.env.VITE_FIREBASE_API_KEY, authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID, appId: import.meta.env.VITE_FIREBASE_APP_ID }
export const cloudEnabled = !!(cfg.apiKey && cfg.projectId && cfg.appId)
type FB = { auth: any; fs: any; authI: any; db: any }
let fb: Promise<FB> | null = null
const load = () => (fb ??= Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]).then(([app, auth, fs]) => { const a = app.initializeApp(cfg); return { auth, fs, authI: auth.getAuth(a), db: fs.getFirestore(a) } }))
const DEV = localStorage.getItem('pw-dev') || (() => { const d = Math.random().toString(36).slice(2); localStorage.setItem('pw-dev', d); return d })()

export async function firebaseSignIn(googleIdToken: string): Promise<string> { const f = await load(); const r = await f.auth.signInWithCredential(f.authI, f.auth.GoogleAuthProvider.credential(googleIdToken)); return r.user.uid }
export async function firebaseRestore(): Promise<boolean> { const f = await load(); return new Promise((res) => { const un = f.auth.onAuthStateChanged(f.authI, (u: unknown) => { un(); res(!!u) }) }) }
export async function firebaseSignOut() { if (!fb) return; const f = await fb; await f.auth.signOut(f.authI) }

/** Realtime sync: users/{uid}/kv/{key} = { v: JSON, t: ms, dev }. Last write wins per key; remote edits appear instantly via onSnapshot. */
export async function startSync(uid: string, onStatus: (s: string) => void): Promise<() => void> {
  const f = await load(), col = f.fs.collection(f.db, 'users', uid, 'kv'), timers = new Map<string, number>(); let first = true
  const push = (k: string, v: unknown, t: number) => { clearTimeout(timers.get(k)); timers.set(k, window.setTimeout(() => { f.fs.setDoc(f.fs.doc(col, k), { v: JSON.stringify(v), t, dev: DEV }).then(() => onStatus('synced')).catch(() => onStatus('error')) }, 1200)) }
  hooks.onWrite = (k, v, t) => { if (SYNC_KEYS.includes(k)) { onStatus('syncing'); push(k, v, t) } }
  const unsub = f.fs.onSnapshot(col, (snap: any) => {
    const seen = new Set<string>()
    snap.docChanges().forEach((ch: any) => {
      const k: string = ch.doc.id; if (!SYNC_KEYS.includes(k) || ch.doc.metadata.hasPendingWrites) return; seen.add(k); const d = ch.doc.data()
      try { if (d.t > keyTime(k)) writeKey(k, JSON.parse(d.v), d.t); else if (first && d.t < keyTime(k)) push(k, readKey(k, null), keyTime(k)) } catch { /* bad doc */ }
    })
    if (first) { snap.docs.forEach((x: any) => seen.add(x.id)); SYNC_KEYS.forEach((k) => { if (!seen.has(k) && hasKey(k)) push(k, readKey(k, null), keyTime(k) || Date.now()) }) }
    first = false; onStatus('synced')
  }, () => onStatus('error'))
  return () => { unsub(); timers.forEach((t) => clearTimeout(t)); hooks.onWrite = undefined }
}
