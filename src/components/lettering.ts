/**
 * Hand-built manga lettering for the impact words: every letter is a handful of wedge-shaped strokes (thick to thin, sharp corners)
 * defined in a unit box (x right, y down, 0..1), so the word does not depend on any font and Vietnamese marks are drawn in the same hand.
 */
type Pt = [number, number]
type Poly = Pt[]

/** a wedge from (x1,y1) with width w1 to (x2,y2) with width w2 */
const wedge = (x1: number, y1: number, w1: number, x2: number, y2: number, w2: number): Poly => {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l
  return [[x1 + (nx * w1) / 2, y1 + (ny * w1) / 2], [x2 + (nx * w2) / 2, y2 + (ny * w2) / 2], [x2 - (nx * w2) / 2, y2 - (ny * w2) / 2], [x1 - (nx * w1) / 2, y1 - (ny * w1) / 2]]
}
/** an elliptical arc as one smooth polygon, thick to thin, angles in degrees measured clockwise from the right */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w0: number, w1: number, n = 14): Poly[] => {
  const outer: Pt[] = [], inner: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = ((a0 + (a1 - a0) * t) * Math.PI) / 180, w = w0 + (w1 - w0) * t
    const nx = Math.cos(a) / rx, ny = Math.sin(a) / ry, l = Math.hypot(nx, ny), ux = nx / l, uy = ny / l
    const px = cx + rx * Math.cos(a), py = cy + ry * Math.sin(a)
    outer.push([px + (ux * w) / 2, py + (uy * w) / 2]); inner.push([px - (ux * w) / 2, py - (uy * w) / 2])
  }
  return [[...outer, ...inner.reverse()]]
}
const dot = (x: number, y: number, r: number): Poly => [[x - r, y - r * 0.6], [x + r, y - r], [x + r * 0.8, y + r], [x - r, y + r * 0.7]]

const GLYPH: Record<string, () => Poly[]> = {
  A: () => [wedge(0.08, 1, 0.3, 0.5, 0, 0.12), wedge(0.92, 1, 0.3, 0.5, 0, 0.12), wedge(0.27, 0.66, 0.15, 0.73, 0.66, 0.15)],
  C: () => arc(0.55, 0.5, 0.4, 0.46, 40, 320, 0.3, 0.13),
  O: () => arc(0.5, 0.5, 0.38, 0.46, 0, 360, 0.28, 0.28, 20),
  G: () => [...arc(0.52, 0.5, 0.4, 0.46, 25, 320, 0.3, 0.14), wedge(0.55, 0.58, 0.16, 0.96, 0.58, 0.16), wedge(0.93, 0.58, 0.2, 0.93, 0.88, 0.2)],
  H: () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.86, 0, 0.24, 0.86, 1, 0.3), wedge(0.14, 0.52, 0.15, 0.86, 0.5, 0.15)],
  N: () => [wedge(0.14, 1, 0.26, 0.14, 0, 0.26), wedge(0.14, 0, 0.3, 0.86, 1, 0.16), wedge(0.86, 1, 0.26, 0.86, 0, 0.26)],
  R: () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.12, 0.02, 0.2, 0.46, 0.02, 0.2), wedge(0.12, 0.54, 0.16, 0.46, 0.54, 0.16), ...arc(0.44, 0.27, 0.4, 0.27, -90, 90, 0.2, 0.16), wedge(0.4, 0.54, 0.2, 0.9, 1, 0.1)],
  S: () => [...arc(0.5, 0.27, 0.38, 0.27, -30, -270, 0.14, 0.26, 6), ...arc(0.5, 0.73, 0.38, 0.27, -90, 150, 0.26, 0.14, 6)],
  M: () => [wedge(0.1, 1, 0.26, 0.1, 0, 0.26), wedge(0.1, 0, 0.3, 0.5, 0.66, 0.1), wedge(0.5, 0.66, 0.1, 0.9, 0, 0.3), wedge(0.9, 0, 0.26, 0.9, 1, 0.26)],
  W: () => [wedge(0.04, 0, 0.3, 0.28, 1, 0.12), wedge(0.28, 1, 0.14, 0.5, 0.28, 0.12), wedge(0.5, 0.28, 0.12, 0.72, 1, 0.14), wedge(0.72, 1, 0.12, 0.96, 0, 0.3)],
  L: () => [wedge(0.14, 0, 0.32, 0.14, 1, 0.22), wedge(0.14, 0.9, 0.22, 0.88, 0.94, 0.12)],
  X: () => [wedge(0.08, 0, 0.3, 0.92, 1, 0.14), wedge(0.92, 0, 0.3, 0.08, 1, 0.14)],
  T: () => [wedge(0.04, 0.08, 0.16, 0.96, 0.06, 0.26), wedge(0.5, 0, 0.3, 0.5, 1, 0.16)],
  E: () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.14, 0.08, 0.16, 0.9, 0.05, 0.12), wedge(0.14, 0.5, 0.14, 0.72, 0.5, 0.1), wedge(0.14, 0.92, 0.16, 0.92, 0.95, 0.12)],
  '!': () => [wedge(0.5, 0, 0.42, 0.5, 0.68, 0.14), dot(0.5, 0.9, 0.13)],
}
GLYPH.P = () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.12, 0.02, 0.2, 0.46, 0.02, 0.2), wedge(0.12, 0.54, 0.16, 0.46, 0.54, 0.16), ...arc(0.44, 0.27, 0.4, 0.27, -90, 90, 0.2, 0.16)]
GLYPH.B = () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.12, 0.02, 0.2, 0.44, 0.02, 0.2), wedge(0.12, 0.5, 0.16, 0.5, 0.5, 0.16), wedge(0.12, 0.98, 0.2, 0.46, 0.98, 0.2), ...arc(0.44, 0.25, 0.38, 0.25, -90, 90, 0.2, 0.16), ...arc(0.48, 0.75, 0.4, 0.25, -90, 90, 0.22, 0.18)]
GLYPH.D = () => [wedge(0.14, 0, 0.3, 0.14, 1, 0.24), wedge(0.12, 0.02, 0.2, 0.42, 0.02, 0.2), wedge(0.12, 0.98, 0.2, 0.42, 0.98, 0.2), ...arc(0.42, 0.5, 0.44, 0.48, -90, 90, 0.26, 0.22)]
GLYPH.V = () => [wedge(0.04, 0, 0.3, 0.5, 1, 0.12), wedge(0.96, 0, 0.3, 0.5, 1, 0.12)]
// Vietnamese marks are drawn in the same hand: A + circumflex + grave, E + dot below
GLYPH['Ầ'] = () => [...GLYPH.A(), wedge(0.2, -0.1, 0.14, 0.5, -0.38, 0.14), wedge(0.5, -0.38, 0.14, 0.8, -0.1, 0.14), wedge(0.3, -0.62, 0.15, 0.55, -0.45, 0.05)]
GLYPH['Ố'] = () => [...GLYPH.O(), wedge(0.2, -0.1, 0.14, 0.5, -0.38, 0.14), wedge(0.5, -0.38, 0.14, 0.8, -0.1, 0.14), wedge(0.62, -0.5, 0.05, 0.88, -0.66, 0.16)]
GLYPH['Ả'] = () => [...GLYPH.A(), wedge(0.38, -0.2, 0.15, 0.62, -0.3, 0.15), wedge(0.62, -0.3, 0.15, 0.58, -0.58, 0.15), wedge(0.58, -0.58, 0.15, 0.36, -0.5, 0.06)]
GLYPH['È'] = () => [...GLYPH.E(), wedge(0.2, -0.52, 0.16, 0.58, -0.18, 0.05)]
GLYPH['Ẹ'] = () => [...GLYPH.E(), dot(0.5, 1.2, 0.12)]

const WIDTH: Record<string, number> = { A: 0.9, C: 0.82, O: 0.82, G: 0.9, H: 0.88, N: 0.9, R: 0.88, S: 0.78, M: 1, W: 1.02, L: 0.75, X: 0.9, T: 0.9, E: 0.78, '!': 0.45, Ầ: 0.9, Ẹ: 0.78, P: 0.85, B: 0.88, D: 0.9, V: 0.95, Ố: 0.82, È: 0.78, Ả: 0.9 }

export type WordStyle = 'n' | 'r' | 'b' | undefined

/** paints the word into the canvas (transparent background, about 1024x512), bent along the direction of the blow */
export function paintLettering(c: HTMLCanvasElement, word: string, style: WordStyle, seed = 1) {
  let s = seed * 9301 + 49297
  const R = (a: number, b: number) => { s = (s * 9301 + 49297) % 233280; return a + (s / 233280) * (b - a) }
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  const ch = [...word.normalize('NFC').toUpperCase()].filter((x) => GLYPH[x])
  const n = ch.length
  const big = (i: number) => 0.8 + 0.5 * Math.sin(Math.PI * (n > 1 ? (i + 0.35) / (n - 0.3) : 0.5)) + R(-0.05, 0.08) // the middle swells, the ends are smaller: a punched balloon
  const H = 0.36 * c.height
  let x = 0
  const items = ch.map((k, i) => {
    const sc = big(i), w = WIDTH[k] * sc * 0.9, rec = { k, sc, x: x + w / 2 }
    x += w * 0.98 // letters touch but do not sit on each other
    return rec
  })
  const total = x + 0.1
  const fit = Math.min(1, (c.width * 0.8) / (total * H))
  const bend = style === 'b' ? 0.5 : style === 'r' ? 0.1 : 0.3 // how much the line of the word bends along the blow
  g.save(); g.translate(c.width / 2, c.height * 0.8); g.scale(fit, fit)
  const jit = items.map(() => ({ b: R(-0.07, 0.07), r: R(-1, 1) }))
  const draw = (dx: number, dy: number, mode: 'halo' | 'ext' | 'main') => {
    items.forEach((it, i) => {
      const t = n > 1 ? i / (n - 1) : 0.5, cx = (it.x - total / 2) * H
      const baseline = (style === 'r' ? 0 : jit[i].b) * H + Math.sin(t * Math.PI) * (-bend * 0.18 * H) + (t - 0.5) * bend * 0.4 * H
      g.save(); g.translate(cx + dx, baseline + dy)
      g.rotate((t - 0.5) * bend * 0.7 + (i % 2 ? 1 : -1) * 0.07 + jit[i].r * (style === 'n' ? 0.14 : 0.05)) // neighbours tilt against each other, as if jolted
      g.transform(1, 0, style === 'b' ? -0.42 : -0.2, 1, 0, 0)
      g.scale(it.sc * H * 0.85, it.sc * H * (style === 'r' ? 1.0 : 0.96)); g.translate(-0.5, -1)
      const polys = GLYPH[it.k]()
      const path = () => { g.beginPath(); for (const p of polys) { g.moveTo(p[0][0], p[0][1]); for (let j = 1; j < p.length; j++) g.lineTo(p[j][0], p[j][1]); g.closePath() } }
      const px = 1 / (it.sc * H * 0.85)
      g.lineJoin = 'miter'; g.miterLimit = 6
      if (mode === 'halo') { path(); g.lineWidth = 34 * px; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fill() } // a white rim lifts the word off the picture
      else if (mode === 'ext') { path(); g.lineWidth = 13 * px; g.strokeStyle = '#111'; g.stroke(); g.fillStyle = '#111'; g.fill() } // the black body of the letter: depth
      else {
        path(); g.lineWidth = 15 * px; g.strokeStyle = '#111'; g.stroke()
        const gr = g.createLinearGradient(0, 0, 0, 1); gr.addColorStop(0, '#ff5a68'); gr.addColorStop(0.5, '#ff2038'); gr.addColorStop(1, '#b30a1e')
        g.save(); path(); g.clip() // the face is lit from the top left: a pale edge, then the gradient shifted over it, then one streak
        g.fillStyle = '#ffc9d0'; g.fillRect(-1, -2, 3, 4)
        g.translate(0.035, 0.04); path(); g.fillStyle = gr; g.fill(); g.translate(-0.035, -0.04)
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.rotate(-0.5); g.fillRect(-1, 0.6, 3, 0.03)
        g.restore()
      }
      g.restore()
    })
  }
  const ex = 0.05 * H, ey = 0.06 * H // the letters stand on a block of black, down and to the right
  for (let k = 0; k <= 4; k++) draw((ex * k) / 4, (ey * k) / 4, 'halo')
  for (let k = 0; k <= 5; k++) draw((ex * k) / 5, (ey * k) / 5, 'ext')
  draw(0, 0, 'main')
  if (style === 'n') { // a few shards fly off the letters
    for (let i = 0; i < 5; i++) { const a = R(0, 6.28), d = R(0.7, 0.95) * H, sz = R(0.07, 0.12) * H; g.save(); g.translate(Math.cos(a) * d * 1.6, Math.sin(a) * d * 0.5 - 0.3 * H); g.rotate(R(0, 6.28)); g.fillStyle = '#ff2038'; g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(-sz, sz * 0.4); g.lineTo(sz, 0); g.lineTo(-sz * 0.3, -sz); g.closePath(); g.fill(); g.stroke(); g.restore() }
  }
  g.restore()
}

/** the six big-capture words, English and Vietnamese, and the lettering style each piece uses */
export const BIG_WORDS: Record<string, [string, string]> = { n: ['CRASH!', 'CHOANG!'], r: ['WHAM!', 'RẦM!'], b: ['SLASH!', 'XOẸT!'], p: ['POW!', 'BỐP!'], q: ['SMASH!', 'XOẢNG!'], k: ['DOOM!', 'ẦM!'] }
export const WORD_STYLE: Record<string, WordStyle> = { n: 'n', r: 'r', k: 'r', b: 'b', q: 'b' }

/** where the painted marks really are, as fractions of the canvas measured from its centre (x right, y up): [minx, maxx, miny, maxy] */
export function inkBounds(c: HTMLCanvasElement): [number, number, number, number] {
  const { width: W, height: H } = c, d = c.getContext('2d')!.getImageData(0, 0, W, H).data
  let x0 = W, x1 = 0, y0 = H, y1 = 0
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return x1 < x0 ? [-0.5, 0.5, -0.5, 0.5] : [x0 / W - 0.5, (x1 + 2) / W - 0.5, 0.5 - (y1 + 2) / H, 0.5 - y0 / H]
}
