# PulseWave (hum-web)
A responsive web music player: local files + YouTube, 10-band EQ, playlists, smart autoplay, monthly top artists.

    npm install
    npm run typecheck     # type-check first
    npm run dev           # http://localhost:5173 (and on your LAN via --host)
    npm run build         # static site in dist/
    npm run preview       # serve the build locally (also on LAN)

## Custom tab icon ("tab eke danna")
* Overwrite **public/tab-icon.png** with your own square PNG (256px+). It is linked in **index.html** (`<link rel="icon">`), next to a `TODO / PLACEHOLDER` comment.
* Prefer SVG? Add `public/favicon.svg`, change that `<link>` to `type="image/svg+xml" href="/favicon.svg"`, and set `TAB_ICON` in `src/lib/config.ts`.
* Also replace `public/apple-touch-icon.png`, `icon-192.png`, `icon-512.png` (home-screen / installed-app icons).
* Currently all of these are generated from the music_app_icon.png you supplied.

## YouTube key
The built-in default lives in `src/lib/config.ts`. Set `VITE_YOUTUBE_API_KEY` in `.env` (or the GitHub secret of the same name) to replace it at build time; Settings → YouTube Music can override it per device. A key in front-end code is public: restrict it to YouTube Data API v3 + your site's referrers in Google Cloud Console.

## iOS app
See **IOS_BUILD_GUIDE.md**. The iOS app is bundled (no website redirect) and is checked by `npm run verify:ios` after `cap sync`. Native Google sign-in uses the iOS client set in `VITE_GOOGLE_IOS_CLIENT_ID` (built-in default).

## Install on a phone (PWA) & lock-screen playback
* Deploy over **HTTPS** (Netlify does this). Android Chrome shows an *Install app* button (Settings → Install PulseWave, or the banner on Home). iOS Safari: Share → **Add to Home Screen**.
* Files: `public/manifest.json`, `public/sw.js` (registered in production builds only), `public/_headers`, icons in `public/` (`icon-maskable-*.png` are for Android adaptive icons).
* Local files keep playing with the screen off and show title/artist/cover + play/pause/prev/next/seek on the lock screen (Media Session API).
* The Web Audio graph (EQ/effects) is only created once you actually use an EQ/effect; plain playback uses a bare `<audio>` element, which is the most reliable for background playback (iOS suspends Web Audio when locked).
* YouTube tracks play in YouTube's embedded player; phones usually pause it when the screen turns off.

## YouTube art, lyrics & iPhone Liquid Glass
* YouTube covers use `maxresdefault` → `sddefault` → `hqdefault` → medium (probed once per video, cached). Big views (Now Playing, ambient background, lock screen) use the best one; lists keep the small thumbnail.
* The app background and Now Playing blend the blurred cover + palette and cross-fade between songs. *Reduce visual effects* switches to a still gradient (no blurred image, no lyric blur/wipe).
* Liquid Glass (floating tab bar + mini-player) turns on automatically for iPhone (Settings → Liquid Glass: Auto / On / Off) on phone-width screens.
* If the phone pauses playback when the screen turns off, PulseWave retries once and then shows a "Resume" note. YouTube's embed usually can't keep playing while locked.

## Google sign-in & cloud sync
1. **Google Cloud Console → Credentials → your OAuth Web client** (the one in `src/lib/config.ts`): add your site under *Authorized JavaScript origins* (`https://pulsewavep.netlify.app`, `http://localhost:5173`). Without this the Google button won't load.
2. **Without Firebase** the account works as a per-device profile: history, likes, playlists and Wrapped are stored on this device under that Google account.
3. **Cross-device sync (phone ↔ PC)** needs Firebase: create a project, enable *Authentication → Google* (use the same web client ID), create a *Firestore* database, copy `.env.example` to `.env` and fill the four `VITE_FIREBASE_*` values (also add them in Netlify → Site settings → Environment variables), then use these rules:

       rules_version = '2';
       service cloud.firestore { match /databases/{db}/documents {
         match /users/{uid}/kv/{key} { allow read, write: if request.auth != null && request.auth.uid == uid; }
       } }
4. Sync is last-write-wins per item (liked, playlists, history, Wrapped ledger, profile, preferences). Local audio files live in the browser and are not uploaded, so a playlist entry for a local file shows "File missing" on another device.

New dependency: `firebase` (loaded only when the env values exist). Run `npm install` again.

## iPhone app (Capacitor) & Liquid Glass
See **IOS_BUILD_GUIDE.md** for the GitHub Actions `.ipa` build (works from Windows) and Sideloadly/ESign install steps.
`npm install` now also installs `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`.

## Android APK
See **ANDROID_BUILD_GUIDE.md**. The Android app has no Google sign-in. It runs as a local player with background playback through a foreground media service. The `Build Android APK` workflow produces `app-debug.apk` and, if release secrets are set, a signed `app-release.apk`.
