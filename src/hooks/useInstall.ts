import { useEffect, useState } from 'react'
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const standalone = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() || matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
/** Add-to-Home-Screen state: Android/desktop Chrome use the install prompt; iOS Safari has none, so we show instructions. */
export function useInstall() {
  const [ev, setEv] = useState<BIP | null>(() => ((window as unknown as { __bip?: BIP }).__bip ?? null)); const [installed, setInstalled] = useState(standalone())
  useEffect(() => {
    const bip = (e: Event) => { e.preventDefault(); setEv(e as BIP) }, done = () => { setInstalled(true); setEv(null) }
    addEventListener('beforeinstallprompt', bip); addEventListener('appinstalled', done); return () => { removeEventListener('beforeinstallprompt', bip); removeEventListener('appinstalled', done) }
  }, [])
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return { installed, canPrompt: !!ev, ios, prompt: async () => { if (!ev) return; await ev.prompt(); await ev.userChoice; setEv(null) } }
}
