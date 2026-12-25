// Chroma-key the opponent body art: assets-upload/regulars/<name>/<mood>.webp (flat green) -> public/assets/regulars/<name>/<mood>.webp (transparent).
// Run by hand when the art changes: npm run key-regulars
import sharp from 'sharp'
import { mkdirSync, readdirSync } from 'node:fs'

const SRC = 'assets-upload/regulars', OUT = 'public/assets/regulars'
const CROP_BOTTOM = {} // v3 frames have no table edge under the hands
const OUT_W = 704, OUT_H = 880 // every frame the same size (a few gremlin frames come 1296x1616), so the figure never jumps between moods

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

for (const who of readdirSync(SRC).filter((n) => !n.includes('.'))) {
  mkdirSync(`${OUT}/${who}`, { recursive: true })
  for (const f of readdirSync(`${SRC}/${who}`).filter((n) => n.endsWith('.webp'))) {
    let img = sharp(`${SRC}/${who}/${f}`)
    const meta = await img.metadata()
    const cut = Math.round(meta.height * (CROP_BOTTOM[who] ?? 0))
    if (cut) img = img.extract({ left: 0, top: 0, width: meta.width, height: meta.height - cut })
    const { data, info } = await img.resize(OUT_W, OUT_H, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width: W, height: H } = info
    // background colour: median of the top rows and both side columns (the sitter never touches them)
    const rs = [], gs = [], bs = []
    const sample = (x, y) => { const i = (y * W + x) * 3; rs.push(data[i]); gs.push(data[i + 1]); bs.push(data[i + 2]) }
    for (let x = 0; x < W; x += 4) { sample(x, 0); sample(x, 3) }
    for (let y = 0; y < H * 0.4; y += 4) { sample(0, y); sample(W - 1, y) }
    const med = (a) => a.sort((p, q) => p - q)[a.length >> 1]
    const [br, bg, bb] = [med(rs), med(gs), med(bs)]
    const out = Buffer.alloc(W * H * 4)
    for (let p = 0, i = 0, o = 0; p < W * H; p++, i += 3, o += 4) {
      let r = data[i], g = data[i + 1], b = data[i + 2]
      const d = Math.hypot(r - br, g - bg, b - bb)
      const green = g - Math.max(r, b) // how green; ink, skin, white and the olive hoodie stay low
      const a = sm(34, 95, d) * (green > 22 ? 1 - sm(22, 70, green) : 1)
      if (green > 0) g = Math.min(g, Math.max(r, b) + 4) // despill the green fringe on the edge
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = Math.round(a * 255)
    }
    // the sheet cut leaves slivers of the neighbouring cell along the top edge: drop short pieces up there
    const seen = new Uint8Array(W * H)
    for (let x0 = 0; x0 < W * H * 0.07; x0++) {
      if (seen[x0] || out[x0 * 4 + 3] < 40) continue
      const comp = [x0]; seen[x0] = 1; let maxY = 0
      for (let k = 0; k < comp.length; k++) {
        const q = comp[k], qx = q % W, qy = (q / W) | 0
        maxY = Math.max(maxY, qy)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = qx + dx, ny = qy + dy
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const n = ny * W + nx
          if (!seen[n] && out[n * 4 + 3] >= 40) { seen[n] = 1; comp.push(n) }
        }
      }
      if (maxY < H * 0.07) for (const q of comp) out[q * 4 + 3] = 0
    }
    // a full-width band along the top is the neighbouring cell's chessboard (never a sitter)
    for (let y = 0; y < H * 0.05; y++) {
      let n = 0
      for (let x = 0; x < W; x++) if (out[(y * W + x) * 4 + 3] > 40) n++
      if (n < W * 0.55) break
      for (let x = 0; x < W; x++) out[(y * W + x) * 4 + 3] = 0
    }
    let x0 = W, x1 = 0, y0 = H
    for (let p = 0; p < W * H; p++) if (out[p * 4 + 3] > 128) { const x = p % W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, (p / W) | 0) }
    console.log(who, f, 'bbox x', x0, x1, 'top', y0)
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 88, alphaQuality: 92 }).toFile(`${OUT}/${who}/${f}`)
  }
}
console.log('done')
