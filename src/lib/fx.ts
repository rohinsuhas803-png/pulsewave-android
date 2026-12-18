export const BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
export const LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k']
export type FX = { on: boolean; eq: number[]; slow: number; speed: number; pitch: number; reverb: number; bass: number; drive: number }
export const FLAT: FX = { on: true, eq: Array(10).fill(0), slow: 1, speed: 1, pitch: 0, reverb: 0, bass: 0, drive: 0 }
export const PRESETS: Record<string, Partial<FX>> = {
  Flat: {}, 'Bass boost': { eq: [6, 5, 3, 1, 0, 0, 0, 0, 0, 0], bass: 4 }, 'Slowed + reverb': { slow: 0.85, reverb: 0.45 }, Nightcore: { slow: 1.25 },
  Vocals: { eq: [-3, -2, -1, 1, 3, 4, 3, 1, 0, -1] }, Electronic: { eq: [5, 4, 1, 0, -2, 2, 1, 3, 4, 5], drive: 0.15 }, Rock: { eq: [4, 3, 2, -1, -2, -1, 2, 3, 4, 4] },
  'Lo-fi': { eq: [2, 1, 0, 0, -1, -2, -4, -6, -9, -12], drive: 0.2 }, 'Concert hall': { reverb: 0.6, eq: [1, 1, 0, 0, 0, 0, 1, 1, 1, 0] },
}
// Tape-style: slow/pitch change both speed and pitch. "Speed" alone keeps pitch in live playback (preservesPitch).
export const rateOf = (f: FX) => (f.on ? f.slow * f.speed * 2 ** (f.pitch / 12) : 1)
const impulse = (ctx: BaseAudioContext) => { const n = Math.floor(ctx.sampleRate * 2.5), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3 } return b }
const curve = (a: number) => { const k = a * 60, n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)) } return c }
/** One graph for live playback AND offline export, so they match. */
export function buildChain(ctx: BaseAudioContext, src: AudioNode, dest: AudioNode) {
  const filters = BANDS.map((f) => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = 1.1; return b })
  const bass = ctx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 100
  const shaper = ctx.createWaveShaper(), dry = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver(), out = ctx.createGain()
  conv.buffer = impulse(ctx)
  let node: AudioNode = src; for (const f of [...filters, bass, shaper]) { node.connect(f); node = f }
  node.connect(dry); node.connect(conv); conv.connect(wet); dry.connect(out); wet.connect(out); out.connect(dest)
  let last = -1
  return (f: FX) => {
    filters.forEach((b, i) => (b.gain.value = f.on ? f.eq[i] : 0)); bass.gain.value = f.on ? f.bass : 0
    const d = f.on ? f.drive : 0; if (d !== last) { shaper.curve = d ? curve(d) : null; last = d }
    const r = f.on ? f.reverb : 0; wet.gain.value = r; dry.gain.value = 1 - r * 0.4
  }
}
