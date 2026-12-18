# PulseWave Android APK (no Google sign-in on Android)

## What the Android app does
* Runs the bundled web player (local files, YouTube search, the YouTube embed fallback, EQ for local files).
* **No Google OAuth on Android:** no Android client ID or SHA-1 is needed. Accounts and cloud sync are off; library, playlists, likes and Wrapped are stored on the phone.
* **Background playback:** a foreground service (`mediaPlayback`) with a MediaSession and media notification keeps audio going with the screen off or the app in the background, and provides Play / Pause / Next / Previous / Seek on the notification and lock screen, plus headset keys.
* **Limit:** playback runs in the web view. If you swipe the app away from Recents, Android destroys the web view and the music stops (the notification is removed too).

## Build on GitHub (no Android Studio needed)
1. Push to `main`, or run **Actions → Build Android APK → Run workflow**.
2. Download the **PulseWave-Android-APK** artifact: `app-debug.apk` (always) and `app-release.apk` (only if release secrets are set).

### Optional release signing (repo secrets)
| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Create a keystore once and keep it safe (losing it means you can't update installs):
`keytool -genkeypair -v -keystore release.jks -alias pulsewave -keyalg RSA -keysize 2048 -validity 10000`

## Build locally (optional)
Requires Node 20, JDK 17 and the Android SDK.
```
npm ci
npm run typecheck
npm run build
CAP_APP_ID=com.pulsewave.app npx cap add android   # first time only
CAP_APP_ID=com.pulsewave.app npx cap sync android
python3 scripts/patch-android.py
python3 scripts/verify-android.py source
cd android && ./gradlew assembleDebug             # → android/app/build/outputs/apk/debug/app-debug.apk
```

## Install on a phone
Copy `app-debug.apk` to the phone and open it (allow "Install unknown apps" for your file manager). Debug APKs use Android's debug key; use the signed release APK for updates.

## Verify on a device (not possible in CI)
* Start a song, lock the screen: audio continues and the notification shows the cover, title and controls.
* Use the lock-screen and notification Play / Pause / Next / Previous, and seek on the lock screen.
* Switch to another app for a few minutes: audio keeps going.
* Swipe the app away from Recents: audio stops (expected, see above).
* Full-screen player: no drifting background, no bounce when dismissing, fixed layout.
