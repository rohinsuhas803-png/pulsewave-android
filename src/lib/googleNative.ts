import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { GOOGLE_IOS_CLIENT_ID, GOOGLE_IOS_REDIRECT_URI } from './config'

// Sign in with Google inside the iOS app. Google blocks its web sign-in button in embedded WebViews, so the native build
// uses the standard OAuth 2.0 PKCE code flow instead: the system browser sheet (SFSafariViewController) opens Google's
// consent page for the iOS client, and Google returns to the app through the reversed client ID URL scheme.
// No client secret is needed for iOS clients. The ID token then goes through the same path as the web button.

const PENDING = 'pw-oauth-pending'
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)))

export async function startNativeGoogleSignIn(): Promise<void> {
  const verifier = random(32)
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
  const state = random(16)
  localStorage.setItem(PENDING, JSON.stringify({ verifier, state }))
  const q = new URLSearchParams({
    client_id: GOOGLE_IOS_CLIENT_ID,
    redirect_uri: GOOGLE_IOS_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    prompt: 'select_account',
  })
  await Browser.open({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}` })
}

/** Listens for Google's redirect back into the app. Calls onToken with the Google ID token, or onError with a message. */
export function listenForGoogleRedirect(onToken: (idToken: string) => void, onError: (message: string) => void) {
  return App.addListener('appUrlOpen', (e: { url: string }) => {
    if (!e.url.startsWith(GOOGLE_IOS_REDIRECT_URI)) return
    void Browser.close().catch(() => {})
    const params = new URL(e.url).searchParams
    const saved = JSON.parse(localStorage.getItem(PENDING) || 'null') as { verifier: string; state: string } | null
    localStorage.removeItem(PENDING)
    const err = params.get('error')
    if (err) return onError(err === 'access_denied' ? 'Sign-in was cancelled.' : `Google sign-in failed (${err}).`)
    const code = params.get('code')
    if (!code || !saved || saved.state !== params.get('state')) return onError('Google sign-in expired. Please try again.')
    void (async () => {
      try {
        const body = new URLSearchParams({
          client_id: GOOGLE_IOS_CLIENT_ID,
          code,
          code_verifier: saved.verifier,
          grant_type: 'authorization_code',
          redirect_uri: GOOGLE_IOS_REDIRECT_URI,
        })
        const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
        const j = await r.json()
        if (!j.id_token) return onError(j.error_description || 'Google did not return a sign-in token.')
        onToken(j.id_token as string)
      } catch {
        onError('Could not reach Google. Check your connection and try again.')
      }
    })()
  })
}
