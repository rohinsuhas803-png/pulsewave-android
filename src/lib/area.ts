/** Best-effort area label from the browser's timezone + locale (no location permission needed). Users can override it in Settings. */
export function detectArea(): string {
  try {
    const city = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/').pop()?.replace(/_/g, ' ') || ''
    const reg = (navigator.language || '').split('-')[1]; const country = reg ? new Intl.DisplayNames([navigator.language], { type: 'region' }).of(reg.toUpperCase()) || '' : ''
    return [city, country].filter(Boolean).join(', ') || 'Unknown area'
  } catch { return 'Unknown area' }
}
