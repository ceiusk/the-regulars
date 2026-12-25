// Build the one-room opponent scene assets from the supplied room package:
//   assets-upload/room/{characters,room}/*.webp  ->  public/assets/room/{characters,room}/*.webp
// Run with: npm run room-assets
// - keys out #00B140 foreground + characters, unmixes and despills the green fringe
// - drops slivers of the neighbouring sheet cell along the top edge
// - warms the cutouts to the room light, then remaps each person's skin toward their mood-sprite tone
import sharp from 'sharp'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const SRC = 'assets-upload/room'
const OUT = 'public/assets/room'
const KEY = [0, 177, 64] // #00B140
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const clamp = (v) => Math.min(255, Math.max(0, v))

// Skin centres matched to the existing mood sprites first, then graded for the warm room light.
// Queen and Intern: palest warm ivory. Gremlin: pale, tired, slight grey. Accountant: pale neutral.
// Monk: warmer aged tan. Sumo: warm deeper tan.
const SKIN_TARGET = {
  intern: [238, 220, 208],
  gremlin: [215, 204, 196],
  accountant: [228, 211, 201],
  monk: [197, 162, 134],
  sumo: [186, 146, 116],
  queen: [243, 225, 204],
}

function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, mx ? d / mx : 0, mx]
}

/** Soft skin weight for a pixel: warm hue, low-to-mid saturation, middle/high value. */
function skinWeight(r, g, b) {
  const [h, s, v] = rgb2hsv(r, g, b)
  if (h < 5 || h > 46 || s < 0.055 || s > 0.52 || v < 0.34) return 0
  const hw = sm(5, 11, h) * (1 - sm(38, 46, h))
  const sw = sm(0.055, 0.11, s) * (1 - sm(0.44, 0.52, s))
  const vw = sm(0.34, 0.5, v)
  return hw * sw * vw
}

/** Flood-fill from the top edge and remove small fragments left by a neighbouring sheet cell. */
function dropTopSlivers(rgba, W, H) {
  const seen = new Uint8Array(W * H)
  const remove = []
  for (let x0 = 0; x0 < W; x0++) {
    const p0 = x0
    if (seen[p0] || rgba[p0 * 4 + 3] < 30) continue
    const comp = [p0]; seen[p0] = 1
    let maxY = 0, minX = W, maxX = 0
    for (let k = 0; k < comp.length; k++) {
      const q = comp[k], qx = q % W, qy = (q / W) | 0
      if (qy > maxY) maxY = qy
      if (qx < minX) minX = qx
      if (qx > maxX) maxX = qx
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = qx + dx, ny = qy + dy
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const n = ny * W + nx
        if (!seen[n] && rgba[n * 4 + 3] >= 30) { seen[n] = 1; comp.push(n) }
      }
    }
    // a sliver is short (under 12% of the sheet height) or tiny; the person's hair/head is much larger
    const width = maxX - minX + 1
    if (maxY < H * 0.12 || comp.length < W * H * 0.004 || width > W * 0.92 && maxY < H * 0.04) {
      for (const q of comp) remove.push(q)
    }
  }
  for (const q of remove) rgba[q * 4 + 3] = 0
}

async function keyImage(file, { warm = false, skinTarget = null } = {}) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const rgba = Buffer.alloc(W * H * 4)

  // 1. chroma key + unmix + despill
  for (let p = 0, i = 0, o = 0; p < W * H; p++, i += 3, o += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2]
    const dist = Math.hypot(r - KEY[0], g - KEY[1], b - KEY[2])
    const ge = g - Math.max(r, b)
    let a = sm(26, 96, dist) * (1 - sm(52, 88, ge))
    if (dist < 12) a = 0
    if (a > 0.04 && a < 0.995) {
      // remove the green screen that is mixed into a soft edge pixel
      r = clamp((r - (1 - a) * KEY[0]) / a)
      g = clamp((g - (1 - a) * KEY[1]) / a)
      b = clamp((b - (1 - a) * KEY[2]) / a)
    }
    // despill: pull any remaining green excess back to the stronger of red / blue
    const ge2 = g - Math.max(r, b)
    if (ge2 > 0) g = Math.max(r, b) + ge2 * 0.08
    rgba[o] = Math.round(r); rgba[o + 1] = Math.round(g); rgba[o + 2] = Math.round(b); rgba[o + 3] = Math.round(a * 255)
  }

  // 2. cut slivers of neighbouring cells off the top edge
  dropTopSlivers(rgba, W, H)

  // 3. trim to the visible cutout (alpha > 18), with a small transparent pad
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (rgba[(y * W + x) * 4 + 3] > 18) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(W - 1, x1 + 3); y1 = Math.min(H - 1, y1 + 3)
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1
  const out = Buffer.alloc(bw * bh * 4)
  for (let y = 0; y < bh; y++) rgba.copy(out, y * bw * 4, ((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + bw) * 4)

  // 4. warm room grade (mild, keeps the ink linework)
  if (warm) {
    for (let o = 0; o < out.length; o += 4) {
      if (out[o + 3] === 0) continue
      out[o] = clamp(out[o] * 1.016 + 1)
      out[o + 1] = clamp(out[o + 1] * 1.0)
      out[o + 2] = clamp(out[o + 2] * 0.968)
    }
  }

  // 5. per-person skin remap: measure the current skin pixels, then scale them toward the chosen target
  let before = null, after = null
  if (skinTarget) {
    let sw = 0, sr = 0, sg = 0, sb = 0
    const weights = new Float32Array(bw * bh)
    for (let p = 0, o = 0; p < bw * bh; p++, o += 4) {
      if (out[o + 3] < 200) continue
      const w = skinWeight(out[o], out[o + 1], out[o + 2])
      weights[p] = w
      if (w > 0) { sw += w; sr += out[o] * w; sg += out[o + 1] * w; sb += out[o + 2] * w }
    }
    if (sw > 50) {
      const mean = [sr / sw, sg / sw, sb / sw]
      before = mean.map((v) => Math.round(v))
      const gain = [0, 1, 2].map((i) => skinTarget[i] / mean[i])
      for (let p = 0, o = 0; p < bw * bh; p++, o += 4) {
        const w = weights[p]
        if (w <= 0) continue
        const k = w * 0.92
        out[o] = Math.round(clamp(out[o] + (out[o] * (gain[0] - 1) + (skinTarget[0] - mean[0]) * 0.18) * k))
        out[o + 1] = Math.round(clamp(out[o + 1] + (out[o + 1] * (gain[1] - 1) + (skinTarget[1] - mean[1]) * 0.18) * k))
        out[o + 2] = Math.round(clamp(out[o + 2] + (out[o + 2] * (gain[2] - 1) + (skinTarget[2] - mean[2]) * 0.18) * k))
      }
      // 6. final despill pass after grading (edge pixels may have regained a little green)
      for (let o = 0; o < out.length; o += 4) {
        if (out[o + 3] === 0) continue
        const ge = out[o + 1] - Math.max(out[o], out[o + 2])
        if (ge > 0) out[o + 1] = Math.round(Math.max(out[o], out[o + 2]) + ge * 0.12)
      }
      let aw = 0, ar = 0, ag = 0, ab = 0
      for (let p = 0, o = 0; p < bw * bh; p++, o += 4) {
        const w = weights[p]
        if (w > 0) { aw += w; ar += out[o] * w; ag += out[o + 1] * w; ab += out[o + 2] * w }
      }
      after = [ar / aw, ag / aw, ab / aw].map((v) => Math.round(v))
    }
  }
  return { rgba: out, width: bw, height: bh, before, after }
}

mkdirSync(`${OUT}/characters`, { recursive: true })
mkdirSync(`${OUT}/room`, { recursive: true })
rmSync(OUT, { recursive: true, force: true })
mkdirSync(`${OUT}/characters`, { recursive: true })
mkdirSync(`${OUT}/room`, { recursive: true })

// interior: full-room plate, warm already; keep resolution, recompress lightly
await sharp(`${SRC}/room/interior.webp`).webp({ quality: 90, effort: 5 }).toFile(`${OUT}/room/interior.webp`)

// floor extension: stretch the last rows of the floor so a zoomed camera never shows a hard bottom seam
await sharp(`${SRC}/room/interior.webp`)
  .extract({ left: 0, top: 1120 - 120, width: 2240, height: 120 })
  .resize(2240, 420, { fit: 'fill' })
  .blur(1.2)
  .webp({ quality: 84, effort: 5 })
  .toFile(`${OUT}/room/floor-extension.webp`)

// foreground: key only, very light warm grade so it sits in the room light
const fg = await keyImage(`${SRC}/room/foreground.webp`, { warm: true })
await sharp(fg.rgba, { raw: { width: fg.width, height: fg.height, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, effort: 5 }).toFile(`${OUT}/room/foreground.webp`)

const layout = JSON.parse(readFileSync(`${SRC}/layout.json`, 'utf8'))
const rows = []
for (const c of layout.characters) {
  if (!c.asset) continue
  const r = await keyImage(`${SRC}/${c.asset}`, { warm: true, skinTarget: SKIN_TARGET[c.id] })
  await sharp(r.rgba, { raw: { width: r.width, height: r.height, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, effort: 5 }).toFile(`${OUT}/${c.asset}`)
  rows.push({ id: c.id, px: `${r.width}x${r.height}`, ratio: (r.width / r.height).toFixed(3), skinBefore: r.before?.join(','), skinAfter: r.after?.join(','), target: SKIN_TARGET[c.id].join(',') })
}
// Picker v4 frames: idle ping-pong frames + picked_01 on one shared canvas per character.
// Key the chroma green, despill, keep one union crop across every frame of a person (same canvas and anchor),
// warm the room light and remap skin tone with one shared gain so frames never flicker in tone.
const FRAME_SRC = `${SRC}/picker`
const FRAME_SETS = { intern: 2, gremlin: 2, accountant: 4, monk: 2, sumo: 4, queen: 2 }
function keyFrameRaw(data, W, H) {
  const rgba = Buffer.alloc(W * H * 4)
  for (let p = 0, i = 0, o = 0; p < W * H; p++, i += 3, o += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2]
    const dist = Math.hypot(r - KEY[0], g - KEY[1], b - KEY[2])
    const ge = g - Math.max(r, b)
    let a = sm(26, 96, dist) * (1 - sm(52, 88, ge))
    if (dist < 12) a = 0
    if (a > 0.04 && a < 0.995) {
      r = clamp((r - (1 - a) * KEY[0]) / a)
      g = clamp((g - (1 - a) * KEY[1]) / a)
      b = clamp((b - (1 - a) * KEY[2]) / a)
    }
    const ge2 = g - Math.max(r, b)
    if (ge2 > 0) g = Math.max(r, b) + ge2 * 0.08
    rgba[o] = Math.round(r); rgba[o + 1] = Math.round(g); rgba[o + 2] = Math.round(b); rgba[o + 3] = Math.round(a * 255)
  }
  dropTopSlivers(rgba, W, H)
  return rgba
}
async function buildFrameSet(id, count, skinTarget) {
  const names = [...Array(count)].map((_, i) => `idle_0${i + 1}`).concat('picked_01')
  const frames = []
  for (const name of names) {
    const { data, info } = await sharp(`${FRAME_SRC}/${id}/${name}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    frames.push({ name, W: info.width, H: info.height, rgba: keyFrameRaw(data, info.width, info.height) })
  }
  const { W, H } = frames[0]
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (const f of frames) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (f.rgba[(y * W + x) * 4 + 3] > 18) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(W - 1, x1 + 3); y1 = Math.min(H - 1, y1 + 3)
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1

  // measure the skin gain once on idle_01, after the same warm grade used on every frame
  const warmPixel = (out, o) => { out[o] = clamp(out[o] * 1.016 + 1); out[o + 1] = clamp(out[o + 1] * 1.0); out[o + 2] = clamp(out[o + 2] * 0.968) }
  let before = null, after = null, gain = null, mean = null
  {
    const ref = frames[0]
    let sw = 0, sr = 0, sg = 0, sb = 0
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const o = (y * W + x) * 4
      if (ref.rgba[o + 3] < 200) continue
      const px = [ref.rgba[o], ref.rgba[o + 1], ref.rgba[o + 2]]
      warmPixel(px, 0)
      const w = skinWeight(px[0], px[1], px[2])
      if (w > 0) { sw += w; sr += px[0] * w; sg += px[1] * w; sb += px[2] * w }
    }
    if (sw > 50 && skinTarget) {
      mean = [sr / sw, sg / sw, sb / sw]
      before = mean.map((v) => Math.round(v))
      gain = [0, 1, 2].map((i) => skinTarget[i] / mean[i])
    }
  }
  mkdirSync(`${OUT}/frames/${id}`, { recursive: true })
  for (const f of frames) {
    const out = Buffer.alloc(bw * bh * 4)
    for (let y = 0; y < bh; y++) f.rgba.copy(out, y * bw * 4, ((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + bw) * 4)
    for (let o = 0; o < out.length; o += 4) {
      if (out[o + 3] === 0) continue
      warmPixel(out, o)
      if (gain) {
        const w = skinWeight(out[o], out[o + 1], out[o + 2])
        if (w > 0) {
          const k = w * 0.92
          out[o] = Math.round(clamp(out[o] + (out[o] * (gain[0] - 1) + (skinTarget[0] - mean[0]) * 0.18) * k))
          out[o + 1] = Math.round(clamp(out[o + 1] + (out[o + 1] * (gain[1] - 1) + (skinTarget[1] - mean[1]) * 0.18) * k))
          out[o + 2] = Math.round(clamp(out[o + 2] + (out[o + 2] * (gain[2] - 1) + (skinTarget[2] - mean[2]) * 0.18) * k))
        }
      }
      const ge = out[o + 1] - Math.max(out[o], out[o + 2])
      if (ge > 0) out[o + 1] = Math.round(Math.max(out[o], out[o + 2]) + ge * 0.12)
    }
    let frameBuf = out
    if (id === 'intern' && f.name === 'idle_02') {
      // idle_02 is drawn about 8% wider than idle_01; squeeze it to the same silhouette width so the 550ms frame swap does not pop
      const nw = Math.round(bw * 0.92), padL = Math.floor((bw - nw) / 2)
      const scaled = await sharp(out, { raw: { width: bw, height: bh, channels: 4 } }).resize(nw, bh, { fit: 'fill' }).raw().toBuffer()
      frameBuf = Buffer.alloc(bw * bh * 4)
      for (let y = 0; y < bh; y++) scaled.copy(frameBuf, (y * bw + padL) * 4, y * nw * 4, (y + 1) * nw * 4)
    }
    await sharp(frameBuf, { raw: { width: bw, height: bh, channels: 4 } }).webp({ quality: 88, alphaQuality: 92, effort: 5 }).toFile(`${OUT}/frames/${id}/${f.name}.webp`)
  }
  return { id, frames: names.length, canvas: `${bw}x${bh}`, skinBefore: before?.join(','), skinAfter: null, target: skinTarget.join(',') }
}
const frameRows = []
for (const [id, count] of Object.entries(FRAME_SETS)) frameRows.push(await buildFrameSet(id, count, SKIN_TARGET[id]))

copyFileSync(`${SRC}/layout.json`, 'src/data/roomLayout.json')
writeFileSync(`${OUT}/layout.json`, JSON.stringify(layout, null, 2) + '\n')

// Mirror screen patches: perspective-map the CRT glass from each Mirror mood sprite into the CRT glass
// that is already painted in interior.webp. The result is a transparent 140x140 world-space patch, so the
// screen stays glued to the monitor at every zoom and parallax position.
const MIRROR_PATCH = { left: 2060, top: 460, width: 140, height: 140 }
const MIRROR_GLASS = { tl: [2082.5, 484.6], tr: [2180.6, 486.2], br: [2175.2, 582.4], bl: [2080.2, 573.4] }
const MIRROR_SRC = { tl: [180, 414], tr: [506, 409], br: [503, 675], bl: [177, 673] }
const mirrorSm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const quadPoint = (q, u, v) => [
  (1 - u) * (1 - v) * q.tl[0] + u * (1 - v) * q.tr[0] + u * v * q.br[0] + (1 - u) * v * q.bl[0],
  (1 - u) * (1 - v) * q.tl[1] + u * (1 - v) * q.tr[1] + u * v * q.br[1] + (1 - u) * v * q.bl[1],
]
function quadUV(q, x, y) {
  let u = 0.5, v = 0.4
  for (let k = 0; k < 10; k++) {
    const topY = q.tl[1] + u * (q.tr[1] - q.tl[1])
    const botY = q.bl[1] + u * (q.br[1] - q.bl[1])
    v = (y - topY) / (botY - topY)
    const leftX = q.tl[0] + v * (q.bl[0] - q.tl[0])
    const rightX = q.tr[0] + v * (q.br[0] - q.tr[0])
    u = (x - leftX) / (rightX - leftX)
  }
  return [u, v]
}
function sampleRGBA(src, W, H, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
  const out = [0, 0, 0, 0]
  for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
    const xi = Math.min(W - 1, Math.max(0, x0 + dx)), yi = Math.min(H - 1, Math.max(0, y0 + dy))
    const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy)
    const i = (yi * W + xi) * 4
    for (let c = 0; c < 4; c++) out[c] += src[i + c] * w
  }
  return out
}
async function makeMirrorOverlay(mood) {
  const SS = 2 // 280x280 pixels for the 140x140 world patch
  const { data, info } = await sharp(`public/assets/regulars/mirror/${mood}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = MIRROR_PATCH.width * SS, H = MIRROR_PATCH.height * SS
  const out = Buffer.alloc(W * H * 4)
  for (let oy = 0; oy < H; oy++) for (let ox = 0; ox < W; ox++) {
    const wx = MIRROR_PATCH.left + (ox + 0.5) / SS, wy = MIRROR_PATCH.top + (oy + 0.5) / SS
    const [u, v] = quadUV(MIRROR_GLASS, wx, wy)
    if (u < -0.01 || u > 1.01 || v < -0.01 || v > 1.01) continue
    let a = mirrorSm(0, 0.018, u) * (1 - mirrorSm(0.982, 1, u)) * mirrorSm(0, 0.018, v) * (1 - mirrorSm(0.982, 1, v))
    // the sticky notes on the interior CRT sit in front of the glass: never paint the patch over them
    a *= 1 - (1 - mirrorSm(2106, 2111, wx)) * (1 - mirrorSm(495, 500, wy))
    if (a <= 0.001) continue
    const [sx, sy] = quadPoint(MIRROR_SRC, u, v)
    const p = sampleRGBA(data, info.width, info.height, sx, sy)
    const o = (oy * W + ox) * 4
    // slight warm balance so the glowing glass sits in the room light
    out[o] = clamp(p[0] * 1.03 + 2)
    out[o + 1] = clamp(p[1] * 0.98 + 1)
    out[o + 2] = clamp(p[2] * 0.93)
    out[o + 3] = Math.round(clamp(p[3] * a))
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, effort: 5 }).toFile(`${OUT}/mirror/${mood}.webp`)
}
mkdirSync(`${OUT}/mirror`, { recursive: true })
for (const mood of ['focused', 'closed', 'smug', 'grudge_anger']) await makeMirrorOverlay(mood)
console.table(rows)
console.table(frameRows)
console.log('room assets written to', OUT)
