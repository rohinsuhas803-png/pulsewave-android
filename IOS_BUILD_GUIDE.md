# Build a sideloadable PulseWave `.ipa` from Windows (no Mac)

GitHub's macOS servers do the Xcode build for you. You only need a GitHub account.

## 1. Put the project on GitHub
```
cd hum-web
git init
git add .
git commit -m "PulseWave"
git branch -M main
git remote add origin https://github.com/<you>/pulsewave.git
git push -u origin main
```
Pushing to `main` starts the build automatically.
*Public repos build for free. Private repos use your monthly macOS minutes (macOS minutes count 10×; a build takes ~10–15 min).*

## 2. Run / watch the build
GitHub → your repo → **Actions** → **Build iOS IPA** → (**Run workflow** for a manual run). Green tick = done.

## 3. Download the IPA
Open the finished run → **Artifacts** → **PulseWave-iOS-IPA** (a zip). Unzip it: **`PulseWave-unsigned.ipa`**.
(If a build fails, download the `xcodebuild-log` artifact and send it to me.)

## 4. Install on your iPhone
### Sideloadly (recommended, free Apple ID works)
1. Install **iTunes** and **iCloud** from apple.com / sideloadly.io instructions (not the Microsoft Store versions), then **Sideloadly**.
2. Plug in the iPhone, tap **Trust**. Drag `PulseWave-unsigned.ipa` into Sideloadly.
3. Enter your Apple ID → **Start**. Sideloadly signs the app with your own certificate.
4. iPhone → **Settings → General → VPN & Device Management** → trust your Apple ID. On iOS 16+ also enable **Developer Mode** (Settings → Privacy & Security).
5. Free Apple IDs: the app expires after **7 days** (reinstall/refresh) and you can have 3 sideloaded apps at once.

### ESign
ESign installs an IPA that is **signed with a certificate + provisioning profile**. A free Apple ID cannot provide those; you need one from a paid Apple Developer account. If you have one, use the *signed* IPA (step 5 below) or import `PulseWave-unsigned.ipa` into ESign and sign it there with your own certificate. I don't recommend third-party "certificate" services.

## 5. Optional: have GitHub produce a signed IPA
Repo → Settings → Secrets and variables → Actions → add **secrets**: `APPLE_CERTIFICATE_BASE64` (your .p12, base64), `APPLE_CERTIFICATE_PASSWORD`, `PROVISIONING_PROFILE_BASE64` (.mobileprovision, base64). Optional **variables**: `IOS_EXPORT_METHOD` (`ad-hoc` default, or `development`/`app-store`), `IOS_CODE_SIGN_IDENTITY`. The run then also uploads `PulseWave-signed.ipa`. (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.p12"))`.)

## 6. Bundled native mode (the default) and sign-in / YouTube
* **Bundled is the default.** The website is compiled into the app and loads from the phone. Nothing opens Safari and nothing redirects to Netlify. The build log and the **PulseWave-iOS-IPA** artifact (`ios-mode-report.txt`) show `BUNDLED NATIVE MODE VERIFIED`. The build fails if a live URL gets into the package.
* The app serves its files from `https://localhost` (not `capacitor://localhost`). This is what lets YouTube's embedded player play. Because the origin changed, **a build from this version starts with empty local storage**: files imported in an older build on the same phone won't show up. Re-import them, or delete the old app first.
* **Google sign-in** runs in an in-app browser sheet using the iOS OAuth client `com.pulsewave.music`. Google returns to the app through the URL scheme `com.googleusercontent.apps.830641214850-gt4ad1lv4s75vvcu6dg6j0lckgpdfqbo`, which `scripts/patch-ios.py` writes into Info.plist. Check that the iOS client in Google Cloud Console has bundle ID `com.pulsewave.music`.
* **YouTube:** if a video blocks embedded playback, the app says so and offers **Open on YouTube**. Playback that waits for a tap shows a **Resume** note.
* Optional repo **variables / secrets** (all have built-in fallbacks): `VITE_GOOGLE_IOS_CLIENT_ID` (variable), `VITE_YOUTUBE_API_KEY` (secret).
* Live-website mode is only for development: `PULSEWAVE_LIVE=1` and `CAP_SERVER_URL=<url>` on your own machine. The verifier rejects it in CI.

## What the workflow does
`npm ci/install` → `npm run build` → `cap add ios` (first time) + `cap sync ios` → `scripts/patch-ios.py` (Google URL scheme, `UIBackgroundModes: audio`, dark UI style, audio-session `.playback`, bundle ID, app icon) → `scripts/verify-ios-mode.py` on the source project → `xcodebuild archive` (unsigned) → `scripts/verify-ios-mode.py` on the archived `App.app` → `Payload/App.app` zipped to **PulseWave-unsigned.ipa**.

## Things I could not test
I can't run Xcode or an iPhone here. The first GitHub run may need a small fix (Xcode/CocoaPods version differences); send me the log. Verify on device: lock-screen controls, playback with the screen off, and the Liquid Glass look.
