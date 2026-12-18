export const APP_NAME = 'PulseWave'

/** Build-time setting: VITE_* variables are baked in by Vite (see .env.example and the GitHub workflow). Empty = use the built-in default. */
const env = (name: string): string => ((import.meta.env as Record<string, unknown>)[name] as string | undefined)?.toString().trim() || ''

// YouTube Data API v3 key for search and metadata. VITE_YOUTUBE_API_KEY overrides the built-in key at build time;
// Settings → YouTube Music can override it per device. A key in front-end code is public, so restrict it in Google Cloud Console
// to "YouTube Data API v3" and to your site's HTTP referrers.
export const DEFAULT_YT_KEY = env('VITE_YOUTUBE_API_KEY') || 'AIzaSyDFQWifHcxdwkrZsBMBXQjpMFR15Y00obM'

// TODO / PLACEHOLDER: Replace with custom tab icon provided by user.
// Drop your own image at public/tab-icon.png (square, 256×256+ PNG) or point this at an SVG, e.g. '/favicon.svg'.
// (Currently set to the music_app_icon.png you supplied.)
export const TAB_ICON = '/tab-icon.png'

// Google Identity Services, used on the web. In Google Cloud Console add your site origins (https://pulsewavep.netlify.app, http://localhost:5173) under "Authorized JavaScript origins".
export const GOOGLE_CLIENT_ID = '830641214850-din6jt5tcu1fc0mni900h6eddbdfpr6q.apps.googleusercontent.com'

// Google OAuth client for the iOS app (bundle ID com.pulsewave.music). Used by the native build via src/lib/googleNative.ts.
// The client ID is not a secret. Override with VITE_GOOGLE_IOS_CLIENT_ID if you ever create a new iOS client.
export const GOOGLE_IOS_CLIENT_ID = env('VITE_GOOGLE_IOS_CLIENT_ID') || '830641214850-gt4ad1lv4s75vvcu6dg6j0lckgpdfqbo.apps.googleusercontent.com'
/** Reversed iOS client ID. Google sends the user back to the app through this URL scheme; scripts/patch-ios.py registers the same value in Info.plist. */
export const GOOGLE_IOS_URL_SCHEME = 'com.googleusercontent.apps.' + GOOGLE_IOS_CLIENT_ID.replace(/\.apps\.googleusercontent\.com$/, '')
export const GOOGLE_IOS_REDIRECT_URI = `${GOOGLE_IOS_URL_SCHEME}:/oauth2redirect`

/** true inside the Capacitor iOS/Android wrapper (window.Capacitor is injected by the native shell) */
export const isNative = () => !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()

/** true inside the Android app wrapper. */
export const isAndroidApp = () => (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.() === 'android'
/** Google sign-in runs on the web and on iOS. The Android app has no Google OAuth wiring (no client ID or SHA-1 needed) and works as a local, per-device player. */
export const googleSignInSupported = () => !isAndroidApp()
