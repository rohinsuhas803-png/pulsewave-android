import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Airplay, Check, LogOut, Trash2, Upload, Youtube } from 'lucide-react'
import { Chip, Range, Toggle } from './ui'
import { useLS, type Player } from './hooks/usePlayer'
import type { useInstall } from './hooks/useInstall'
import { loadGIS, useAuth } from './auth'
import { cloudEnabled } from './lib/cloud'
import { GOOGLE_CLIENT_ID, googleSignInSupported, isAndroidApp, isNative } from './lib/config'
import { STYLE_NAMES, LYRIC_STYLES, moodFor } from './lib/lyricstyles'

const SECTIONS = ['Account', 'Performance', 'Sound', 'Lyrics styles', 'General'] as const
const inp = 'w-full rounded-xl bg-black/30 border border-white/10 px-4 py-2.5 outline-none focus:border-[var(--accent)]'
const Card = ({ t, d, children }: { t: string; d?: string; children?: ReactNode }) => <div className="glass rounded-2xl p-5 mb-3 flex items-center justify-between gap-4 min-w-0"><div className="min-w-0"><b>{t}</b>{d && <p className="text-sm text-white/55">{d}</p>}</div>{children}</div>
const Radio = ({ on, title, desc, onClick }: { on: boolean; title: string; desc: string; onClick: () => void }) =>
  <motion.button role="radio" aria-checked={on} whileTap={{ scale: 0.985 }} onClick={onClick} className={`glass rounded-2xl p-5 mb-3 w-full flex items-start gap-4 text-left transition-colors ${on ? '!border-[var(--accent)]' : ''}`}>
    <span className={`mt-1 w-5 h-5 rounded-full border-2 grid place-items-center shrink-0 ${on ? 'border-[var(--accent)]' : 'border-white/40'}`}>{on && <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)]" />}</span>
    <span className="min-w-0"><b className="block">{title}</b><span className="text-sm text-white/55">{desc}</span></span></motion.button>

type Profile = { name?: string; bio?: string; avatar?: string | null; noAvatar?: boolean }
const resizeAvatar = (f: File) => new Promise<string>((res, rej) => { const img = new Image(), u = URL.createObjectURL(f)
  img.onload = () => { const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const m = Math.min(img.width, img.height); c.getContext('2d')!.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.85)) }
  img.onerror = () => rej(new Error('That file is not an image')); img.src = u })

function YtLink() {
  const [link, setLink] = useLS<{ title: string; thumb: string } | null>('ytlink', null); const [err, setErr] = useState('')
  const connect = async () => {
    setErr('')
    try {
      await loadGIS()
      window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: 'https://www.googleapis.com/auth/youtube.readonly',
        callback: async (r: { access_token?: string; error?: string }) => { if (!r.access_token) return setErr(r.error || 'Not authorised')
          const j = await (await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + r.access_token } })).json(); const ch = j.items?.[0]
          if (!ch) return setErr(j.error?.message || 'No YouTube channel found on this account'); setLink({ title: ch.snippet.title, thumb: ch.snippet.thumbnails?.default?.url || '' }) },
        error_callback: (e: { type?: string }) => setErr(e?.type === 'popup_closed' ? 'Cancelled' : 'Could not open Google') }).requestAccessToken()
    } catch (e) { setErr((e as Error).message) }
  }
  return <div className="glass rounded-2xl p-5 mb-3"><div className="flex items-center gap-4 min-w-0"><span className="w-10 h-10 rounded-xl grid place-items-center bg-red-500/20 text-red-400 shrink-0"><Youtube size={20} /></span>
    <div className="min-w-0 flex-1"><b>YouTube Music / YouTube account</b><p className="text-sm text-white/55 truncate">{link ? `Linked as ${link.title}` : 'Not linked'}</p></div>
    {link ? <button className="px-4 py-2 rounded-full border border-white/15 text-sm shrink-0" onClick={() => setLink(null)}>Unlink</button> : <button className="px-4 py-2 rounded-full bg-white text-black text-sm font-medium shrink-0" onClick={() => void connect()}>Link</button>}</div>
    {err && <p className="text-sm text-red-300 mt-3">{err}</p>}{!link && <p className="text-xs text-white/40 mt-3">Needs the YouTube Data API v3 and the youtube.readonly scope on your Google OAuth consent screen. Playback and search work without linking.</p>}</div>
}
function AccountSection({ P }: { P: Player }) {
  const auth = useAuth(), u = auth.user; const [prof, setProf] = useLS<Profile>('profile', {}); const btn = useRef<HTMLDivElement>(null); const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(prof.name ?? u?.name ?? ''); const [bio, setBio] = useState(prof.bio ?? '')
  useEffect(() => { if (!u && !isNative()) auth.renderButton(btn.current) }, [u?.uid])
  if (!u && isAndroidApp()) return <div className="glass rounded-2xl p-6"><b className="text-lg">On this device</b><p className="text-sm text-white/55 mt-2">Your library, playlists, likes and Wrapped are stored on this phone. The Android app doesn’t use Google sign-in.</p></div>
  if (!u && isNative()) return <div className="glass rounded-2xl p-6"><b className="text-lg">Sign in with Google</b><p className="text-sm text-white/55 my-3">Google opens in its own secure sign-in sheet. Your history, liked songs, playlists and Wrapped then follow your account{cloudEnabled ? ' on every device you sign in to.' : ' on this device.'}</p>
    <button onClick={() => void auth.signIn()} className="px-5 py-2.5 rounded-full bg-white text-black font-medium active:scale-95 transition-transform">Continue with Google</button>{auth.error && <p className="text-sm text-red-300 mt-3">{auth.error}</p>}<p className="text-xs text-white/40 mt-3">Without signing in, everything stays on this device.</p></div>
  if (!u) return <div className="glass rounded-2xl p-6"><b className="text-lg">Sign in with Google</b><p className="text-sm text-white/55 my-3">Your listening history, liked songs, playlists and Wrapped follow your account — {cloudEnabled ? 'on every device you sign in to.' : 'on this device. (Cross-device sync needs the Firebase keys in .env — see the README.)'}</p>
    <div ref={btn} className="min-h-11" />{auth.error && <p className="text-sm text-red-300 mt-3">{auth.error}</p>}</div>
  const avatar = prof.avatar ?? (prof.noAvatar ? null : u.picture), handle = (u.email.split('@')[0] || 'you').toLowerCase()
  return <div>
    <div className="glass rounded-2xl p-5 mb-3"><div className="flex flex-col sm:flex-row gap-5 min-w-0">
      <div className="flex sm:flex-col items-center gap-3 shrink-0">{avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" className="w-24 h-24 rounded-full object-cover" /> : <span className="w-24 h-24 rounded-full grid place-items-center bg-white/10 text-3xl font-bold">{(name || u.name).slice(0, 1).toUpperCase()}</span>}
        <div className="flex sm:flex-col gap-2"><button onClick={() => file.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/15 text-xs"><Upload size={13} />Upload</button>
          <button onClick={() => setProf({ ...prof, avatar: null, noAvatar: true })} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/15 text-xs"><Trash2 size={13} />Remove picture</button></div>
        <input ref={file} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setProf({ ...prof, avatar: await resizeAvatar(f), noAvatar: false }) } catch (x) { P.say((x as Error).message) } }} /></div>
      <div className="min-w-0 flex-1 space-y-3"><label className="block text-xs text-white/55">Name<input value={name} onChange={(e) => setName(e.target.value)} className={`${inp} mt-1 text-base text-white`} /></label>
        <p className="text-sm text-white/55 truncate">@{handle} · {u.email}</p>
        <label className="block text-xs text-white/55">Bio<textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={200} placeholder="Tell people what you listen to" className={`${inp} mt-1 text-base text-white resize-none`} /></label>
        <button onClick={() => { setProf({ ...prof, name: name.trim() || u.name, bio }); P.say('Profile saved') }} className="px-5 py-2 rounded-full bg-white text-black font-medium active:scale-95 transition-transform">Save</button></div></div></div>
    {googleSignInSupported() && <YtLink />}
    <Card t="Sync" d={auth.sync === 'synced' ? 'Up to date on all your devices' : auth.sync === 'syncing' ? 'Syncing…' : auth.sync === 'error' ? 'Sync problem — will retry on the next change' : cloudEnabled ? 'Connecting…' : 'Stored on this device for this account (cloud sync is not configured)'}>{auth.sync === 'synced' && <Check className="text-emerald-400 shrink-0" />}</Card>
    <button onClick={() => void auth.signOut()} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/15 hover:bg-white/10 mt-2"><LogOut size={16} />Sign out</button>
  </div>
}
function PerfSection() {
  const [perf, setPerf] = useLS('perf', 'balanced')
  return <div role="radiogroup">{[['high', 'High performance', 'Every effect at full speed, the sharpest backdrop and frosted glass everywhere.'], ['balanced', 'Balanced', 'The full look while music plays; effects rest when it is paused.'], ['low', 'Low end', 'Still backgrounds, no blur or motion. Best for older phones and battery saving.']].map(([k, t, d]) => <Radio key={k} on={perf === k} title={t} desc={d} onClick={() => setPerf(k)} />)}</div>
}
function SoundSection({ P, openSound }: { P: Player; openSound: () => void }) {
  const [devs, setDevs] = useState<MediaDeviceInfo[]>([]); const can = 'setSinkId' in HTMLMediaElement.prototype
  useEffect(() => { const md = navigator.mediaDevices; const f = () => void md?.enumerateDevices().then((d) => setDevs(d.filter((x) => x.kind === 'audiooutput'))).catch(() => {}); f(); md?.addEventListener?.('devicechange', f); return () => md?.removeEventListener?.('devicechange', f) }, [])
  return <div>
    <Card t="Sound effects" d="10-band equalizer, slowed / nightcore, pitch, reverb and bass boost for your own files."><div className="flex items-center gap-3 shrink-0"><Toggle on={P.fx.on} set={(v) => P.setFx({ on: v })} /><button onClick={openSound} className="px-4 py-2 rounded-full bg-white text-black text-sm font-medium">Open</button></div></Card>
    <div className="glass rounded-2xl p-5"><b>Output</b><p className="text-sm text-white/55 mb-3">{can ? 'Choose where your own files play.' : 'Your browser always plays through the system output. On iPhone use Control Center or the AirPlay button in Now Playing.'}</p>
      <div className="flex gap-2 items-center"><select value={P.sink} disabled={!can} onChange={(e) => P.setSink(e.target.value)} className={`${inp} flex-1 min-w-0`}><option value="">System default</option>{devs.filter((d) => d.deviceId && d.deviceId !== 'default').map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Output ${i + 1}`}</option>)}</select>
        <button aria-label="AirPlay / Cast" onClick={P.pickOutput} className="w-11 h-11 rounded-xl border border-white/15 grid place-items-center shrink-0"><Airplay size={18} /></button></div></div></div>
}
function LyricsSection({ P, hue }: { P: Player; hue: number }) {
  const [mode, setMode] = useLS('lyricsMode', 'follow'); const [chosen, setChosen] = useLS('lyricsStyle', ''); const [size, setSize] = useLS('lyricsSize', 100)
  const [tryName, setTry] = useState(mode === 'song' && chosen ? chosen : moodFor(hue)); const st = LYRIC_STYLES[mode === 'fixed' ? 'Classic' : tryName]
  const another = () => { const o = STYLE_NAMES.filter((n) => n !== tryName); setTry(o[Math.floor(Math.random() * o.length)]) }
  return <div>
    <div role="radiogroup">{[['follow', 'Follow the music', 'The look changes with each song’s mood and colours.'], ['song', 'One style, song colors', 'Keep one style you like; the colours still follow the song.'], ['fixed', 'Fixed look', 'A plain, steady lyrics look for every song.']].map(([k, t, d]) => <Radio key={k} on={mode === k} title={t} desc={d} onClick={() => setMode(k)} />)}</div>
    <div className="rounded-2xl p-5 mb-3 overflow-hidden border border-white/10" style={{ backgroundImage: 'linear-gradient(135deg, var(--tint), color-mix(in srgb, var(--accent) 25%, #07070d))' }}>
      <p className="text-xs uppercase tracking-widest text-white/60 mb-3">Now: {mode === 'fixed' ? 'Classic' : tryName}</p>
      <div className="text-center space-y-2 py-2 lyr-line" style={{ ...st.css, ['--lk' as string]: size / 100 } as React.CSSProperties}><p className="opacity-40">Rain on the window, city lights low</p><p style={{ textShadow: st.glow && mode !== 'fixed' ? '0 0 24px var(--glow-color)' : undefined }}>We keep the radio on till the morning</p><p className="opacity-40">Every little street begins to glow</p></div>
      {mode !== 'fixed' && <div className="flex gap-2 mt-4"><button onClick={another} className="px-4 py-2 rounded-full border border-white/25 text-sm">Try another</button><button onClick={() => { setChosen(tryName); setMode('song'); P.say(`Keeping ${tryName}`) }} className="px-4 py-2 rounded-full bg-white text-black text-sm font-medium">Keep this</button></div>}</div>
    <div className="glass rounded-2xl p-5"><div className="flex justify-between mb-3"><b>Lyrics text size</b><span className="text-white/60 tabular-nums">{size}%</span></div><Range label="Lyrics text size" value={size} min={80} max={140} step={5} onChange={setSize} /></div></div>
}
function GeneralSection({ P, inst, isIphone, detected }: { P: Player; inst: ReturnType<typeof useInstall>; isIphone: boolean; detected: string }) {
  const [rm, setRm] = useLS('rm', false); const [rve, setRve] = useLS('rve', false); const [liquid, setLiquid] = useLS('liquid', 'auto'); const [ytKey, setYtKey] = useLS('ytkey', ''); const [areaOv, setAreaOv] = useLS('area', '')
  return <div>
    <Card t="Autoplay" d="When the queue ends, keep playing similar songs."><Toggle on={P.autoplay} set={P.setAutoplay} /></Card>
    <Card t="Reduce motion" d="Turns off page entrances, springs and transitions."><Toggle on={rm} set={setRm} /></Card>
    <Card t="Reduce visual effects" d="Keeps one still colour theme instead of track-reactive colours."><Toggle on={rve} set={setRve} /></Card>
    <div className="glass rounded-2xl p-5 mb-3"><b>Liquid Glass (iPhone)</b><p className="text-sm text-white/55 mb-3">A floating glass tab bar and mini-player. {isIphone ? 'iPhone detected, so Auto turns it on.' : 'Auto only turns it on for iPhone; choose On to preview it on any phone-sized screen.'}</p>
      <div className="flex gap-2">{(['auto', 'on', 'off'] as const).map((m) => <Chip key={m} on={liquid === m} onClick={() => setLiquid(m)}>{m[0].toUpperCase() + m.slice(1)}</Chip>)}</div></div>
    <div className="glass rounded-2xl p-5 mb-3"><b>Install PulseWave</b><p className="text-sm text-white/55 mb-3">{inst.installed ? 'Installed — you’re running the standalone app.' : inst.canPrompt ? 'Add PulseWave to your home screen to run it full-screen.' : inst.ios ? 'On iPhone/iPad: tap Share in Safari, then “Add to Home Screen”.' : 'Use your browser’s menu → “Install app”.'}</p>
      {inst.canPrompt && !inst.installed && <button onClick={() => void inst.prompt()} className="px-5 py-2 rounded-full bg-white text-black font-medium active:scale-95 transition-transform">Install app</button>}</div>
    <div className="glass rounded-2xl p-5 mb-3"><b>YouTube Music</b><p className="text-sm text-white/55 mb-3">PulseWave includes a built-in key. {ytKey ? 'Using your own key.' : 'Using the built-in key.'} Enter your own to override; leave empty to use the built-in one.</p><input value={ytKey} onChange={(e) => setYtKey(e.target.value.trim())} placeholder="Your own YouTube Data API v3 key (optional)" className={inp} /></div>
    <div className="glass rounded-2xl p-5"><b>Listening area</b><p className="text-sm text-white/55 mb-3">Used for top-artist insights. Detected: <span className="text-white">{detected}</span>.</p><input value={areaOv} onChange={(e) => setAreaOv(e.target.value)} placeholder="Override, e.g. Harrow, UK" className={inp} /></div></div>
}
export function Settings(p: { P: Player; inst: ReturnType<typeof useInstall>; isIphone: boolean; detected: string; hue: number; openSound: () => void }) {
  const [sec, setSec] = useState<(typeof SECTIONS)[number]>('Account')
  return <div className="max-w-5xl min-w-0"><h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-6">Settings</h1>
    <div className="md:grid md:grid-cols-[190px_minmax(0,1fr)] md:gap-8 min-w-0">
      <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-3 md:pb-0 mb-3 md:mb-0 thin-scroll">{SECTIONS.map((s) => <button key={s} onClick={() => setSec(s)} className={`relative px-4 py-2.5 rounded-xl text-left whitespace-nowrap ${sec === s ? 'text-white' : 'text-white/55 hover:text-white'}`}>
        {sec === s && <motion.span layoutId="setpill" className="absolute inset-0 rounded-xl bg-white/10" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}<span className="relative">{s}</span></button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="min-w-0">
        {sec === 'Account' && <AccountSection P={p.P} />}{sec === 'Performance' && <PerfSection />}{sec === 'Sound' && <SoundSection P={p.P} openSound={p.openSound} />}
        {sec === 'Lyrics styles' && <LyricsSection P={p.P} hue={p.hue} />}{sec === 'General' && <GeneralSection P={p.P} inst={p.inst} isIphone={p.isIphone} detected={p.detected} />}</motion.div></div></div>
}
