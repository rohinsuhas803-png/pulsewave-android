import { createRoot } from 'react-dom/client'
import App from './App'
import { AuthProvider, useAuth } from './auth'
import { PageBoundary } from './boundary'
import './index.css'

// Keep Chrome's install prompt (it can fire before React mounts) so Settings / the banner can trigger it later.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); (window as unknown as { __bip?: Event }).__bip = e })
function Root() { const { user } = useAuth(); return <PageBoundary onHome={() => { location.hash = 'home' }}><App key={user?.uid ?? 'guest'} /></PageBoundary> }
createRoot(document.getElementById('root')!).render(<AuthProvider><Root /></AuthProvider>)
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* optional */ }) })

// Debug aid: open the app with ?overflow=1 to outline (and log) any element that sticks out past the viewport.
if (new URLSearchParams(location.search).has('overflow')) setTimeout(() => {
  document.querySelectorAll<HTMLElement>('body *').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1)) { el.style.outline = '2px solid red'; console.warn('overflowing:', el, Math.round(r.left), Math.round(r.right), 'viewport', innerWidth) } })
}, 2500)
