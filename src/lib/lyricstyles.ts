import type { CSSProperties } from 'react'
export type LStyle = { css: CSSProperties; glow: boolean }
export const LYRIC_STYLES: Record<string, LStyle> = {
  Monsoon: { css: { fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic', fontWeight: 600 }, glow: true },
  Neon: { css: { fontFamily: '"Trebuchet MS", system-ui, sans-serif', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }, glow: true },
  Ember: { css: { fontFamily: 'Impact, "Arial Narrow", system-ui, sans-serif', fontWeight: 700, letterSpacing: '.01em' }, glow: true },
  Aurora: { css: { fontFamily: 'system-ui, sans-serif', fontWeight: 300, letterSpacing: '.03em' }, glow: true },
  Classic: { css: { fontWeight: 600 }, glow: false },
}
export const STYLE_NAMES = Object.keys(LYRIC_STYLES).filter((n) => n !== 'Classic')
export const moodFor = (h: number) => (h >= 180 && h < 260 ? 'Monsoon' : h >= 260 && h < 340 ? 'Neon' : h >= 340 || h < 40 ? 'Ember' : 'Aurora')
/** follow = style changes with each song's colours · song = one chosen style, song colours · fixed = plain look */
export function resolveLyric(mode: string, chosen: string, hue: number) {
  const name = mode === 'follow' ? moodFor(hue) : mode === 'song' ? chosen || 'Monsoon' : 'Classic'
  return { name, ...LYRIC_STYLES[name], colors: mode !== 'fixed' }
}
