import { createElement } from 'react'
import type { ScoreEntry } from './types'
import { storyOf } from '../data/story'
import { Piece, Silhouette, INK, PAPER } from '../components/Piece'
import { EyeCloseup } from '../components/OpponentPortrait'

const W = 1080
const H = 1920
const DISPLAY = '"Bebas Neue", Impact, "Arial Narrow", "Helvetica Neue", sans-serif'
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace'
const RED = '#d92323'

type Render = (el: ReturnType<typeof createElement>) => string
let render: Render | null = null
const cache = new Map<string, Promise<HTMLImageElement>>()

function img(markup: string, w: number, h: number): Promise<HTMLImageElement> {
  const svg = markup.replace(/^<svg[^>]*>/, (tag) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" ${tag.slice(5).replace(/ (width|height)="[^"]*"/g, '')}`)
  const key = svg
  let p = cache.get(key)
  if (!p) {
    p = new Promise((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('svg load failed'))
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    })
    cache.set(key, p)
  }
  return p
}

function dots(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step = 9, r = 1.6, color = 'rgba(17,17,17,0.35)') {
  ctx.save()
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.fillStyle = color
  for (let j = 0, yy = y; yy < y + h; yy += step, j++) for (let xx = x + (j % 2 ? step / 2 : 0); xx < x + w; xx += step) { ctx.beginPath(); ctx.arc(xx, yy, r, 0, 7); ctx.fill() }
  ctx.restore()
}

function frame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = PAPER) {
  ctx.fillStyle = INK
  ctx.fillRect(x + 12, y + 12, w, h) // hard offset shadow
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
}
function border(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineJoin = 'miter'
  ctx.beginPath()
  ctx.moveTo(x + 2, y); ctx.lineTo(x + w, y + 3); ctx.lineTo(x + w - 2, y + h); ctx.lineTo(x, y + h - 3); ctx.closePath(); ctx.stroke()
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = INK, font = DISPLAY, align: CanvasTextAlign = 'left', rot = 0, outline = false) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate(rot)
  ctx.font = `bold ${size}px ${font}`
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.strokeText(s, 0, 0) }
  ctx.fillText(s, 0, 0)
  ctx.restore()
}

async function drawBoard(ctx: CanvasRenderingContext2D, fen: string, x: number, y: number, size: number, flipped: boolean, hi?: string) {
  const sq = size / 8
  const rows = fen.split(' ')[0].split('/')
  ctx.fillStyle = INK; ctx.fillRect(x - 8, y - 8, size + 16, size + 16)
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const rr = flipped ? 7 - r : r, cc = flipped ? 7 - c : c
    const px = x + c * sq, py = y + r * sq
    const dark = (rr + cc) % 2 === 1
    ctx.fillStyle = PAPER; ctx.fillRect(px, py, sq, sq)
    if (dark) dots(ctx, px, py, sq, sq, 8, 1.7)
  }
  if (hi) {
    const f = 'abcdefgh'.indexOf(hi[0]), rk = Number(hi[1]) - 1
    const c = flipped ? 7 - f : f, r = flipped ? rk : 7 - rk
    ctx.strokeStyle = RED; ctx.lineWidth = 7
    ctx.strokeRect(x + c * sq + 4, y + r * sq + 4, sq - 8, sq - 8)
  }
  const jobs: Promise<void>[] = []
  rows.forEach((row, rr) => {
    let cc = 0
    for (const ch of row) {
      if (/\d/.test(ch)) { cc += Number(ch); continue }
      const t = ch.toLowerCase() as 'p', white = ch === ch.toUpperCase()
      const c = flipped ? 7 - cc : cc, r = flipped ? 7 - rr : rr
      const px = x + c * sq, py = y + r * sq
      const markup = render!(createElement(Piece, { t, white }))
      jobs.push(img(markup, 100, 100).then((im) => { ctx.drawImage(im, px, py, sq, sq) }))
      cc++
    }
  })
  await Promise.all(jobs)
}

export async function renderExport(e: ScoreEntry): Promise<Blob> {
  try { await Promise.all(['400 40px "Bebas Neue"', 'bold 24px "JetBrains Mono"', '400 24px "JetBrains Mono"'].map((f) => document.fonts.load(f))) } catch { /* fall back to system fonts */ }
  if (!render) { const m = await import('react-dom/server'); render = (el) => m.renderToStaticMarkup(el) }
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H)
  dots(ctx, 0, 0, W, H, 14, 1.2, 'rgba(17,17,17,0.12)')
  const story = storyOf(e.botId)
  const M = 30, gap = 26
  const hs = [300, 380, 380, 420, 270]
  const ys: number[] = []
  let yy = M
  for (const h of hs) { ys.push(yy); yy += h + gap }
  const pw = W - M * 2 - 12

  // 1: eye close-up and chapter number
  frame(ctx, M, ys[0], pw, hs[0])
  const eyeImg = await img(render(createElement(EyeCloseup, { id: e.botId })), pw, hs[0])
  ctx.save(); ctx.beginPath(); ctx.rect(M, ys[0], pw, hs[0]); ctx.clip()
  // 200x70 viewBox scaled to cover
  ctx.drawImage(eyeImg, M, ys[0], pw, hs[0])
  ctx.restore()
  border(ctx, M, ys[0], pw, hs[0])
  ctx.fillStyle = INK; ctx.fillRect(M, ys[0] + hs[0] - 96, 360, 96)
  text(ctx, `CH.${e.chapterNo}`, M + 22, ys[0] + hs[0] - 22, 84, PAPER)
  text(ctx, story.name.toUpperCase(), M + pw - 22, ys[0] + hs[0] - 24, 56, INK, DISPLAY, 'right')

  // 2: opening
  frame(ctx, M, ys[1], pw, hs[1])
  dots(ctx, M, ys[1], pw, hs[1], 12, 1.4, 'rgba(17,17,17,0.10)')
  await drawBoard(ctx, e.openingFen, M + 40, ys[1] + 40, 300, e.color === 'b')
  text(ctx, 'OPENING', M + 380, ys[1] + 110, 92)
  text(ctx, e.openingName.toUpperCase(), M + 380, ys[1] + 170, 40, INK, MONO)
  text(ctx, `${e.moves.slice(0, 6).join(' ')}`, M + 380, ys[1] + 230, 30, INK, MONO)
  border(ctx, M, ys[1], pw, hs[1])

  // 3: turning point
  frame(ctx, M, ys[2], pw, hs[2])
  await drawBoard(ctx, e.turningFen, M + pw - 340, ys[2] + 40, 300, e.color === 'b', e.turningSq)
  text(ctx, 'TURNING', M + 40, ys[2] + 130, 110)
  text(ctx, 'POINT', M + 40, ys[2] + 235, 110)
  text(ctx, `after ${e.moves.length ? Math.max(1, Math.round(e.moves.length / 2)) : 0} moves, the page turned`, M + 40, ys[2] + 300, 28, INK, MONO)
  border(ctx, M, ys[2], pw, hs[2])

  // 4: climax
  frame(ctx, M, ys[3], pw, hs[3], INK)
  ctx.save(); ctx.beginPath(); ctx.rect(M, ys[3], pw, hs[3]); ctx.clip()
  const cx = M + pw / 2, cy = ys[3] + hs[3] / 2
  ctx.fillStyle = '#2b2b2b'
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2, wv = 0.012 + ((i * 37) % 10) / 400, r1 = 80 + ((i * 53) % 90)
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - wv) * 900, cy + Math.sin(a - wv) * 900); ctx.lineTo(cx + Math.cos(a + wv) * 900, cy + Math.sin(a + wv) * 900); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.fill()
  }
  const comp = e.comp ?? [{ t: 'k' as const, atk: true, x: 38, y: 56, s: 60, r: -5 }, { t: 'k' as const, atk: false, x: 74, y: 40, s: 34, r: 8 }]
  for (const c of comp) {
    const sz = (c.s / 100) * pw * 0.9
    const markup = render(createElement(Silhouette, { t: c.t, fill: c.atk ? PAPER : c.t === 'k' ? RED : INK, stroke: PAPER, face: c.atk ? INK : PAPER, w: 100 }))
    const im = await img(markup, 100, 100)
    ctx.save(); ctx.translate(M + (c.x / 100) * pw, ys[3] + (c.y / 100) * hs[3]); ctx.rotate((c.r * Math.PI) / 180)
    ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz); ctx.restore()
  }
  ctx.restore()
  border(ctx, M, ys[3], pw, hs[3])
  text(ctx, e.sfx, M + pw / 2, ys[3] + hs[3] / 2 + 60, 230, PAPER, DISPLAY, 'center', -0.08, true)
  ctx.strokeStyle = INK; ctx.lineWidth = 2
  const res = e.mateName ?? (e.result === 'win' ? 'YOU WIN' : e.result === 'loss' ? 'YOU LOSE' : 'DRAW')
  text(ctx, res.toUpperCase(), M + pw / 2, ys[3] + hs[3] - 26, 52, PAPER, DISPLAY, 'center')

  // 5: result
  frame(ctx, M, ys[4], pw, hs[4])
  dots(ctx, M, ys[4], pw, hs[4], 12, 1.5, 'rgba(17,17,17,0.12)')
  text(ctx, e.result === 'win' ? 'WIN' : e.result === 'loss' ? 'LOSS' : 'DRAW', M + 40, ys[4] + 100, 90, e.result === 'win' ? INK : INK)
  text(ctx, e.title.toUpperCase(), M + 40, ys[4] + 170, 62)
  text(ctx, e.playstyle.toUpperCase(), M + 40, ys[4] + 222, 40, INK, MONO)
  text(ctx, `THE REGULARS · ${new Date(e.date).toLocaleDateString()}`, M + pw - 30, ys[4] + hs[4] - 24, 26, INK, MONO, 'right')
  border(ctx, M, ys[4], pw, hs[4])

  return new Promise((res2, rej) => canvas.toBlob((b) => (b ? res2(b) : rej(new Error('toBlob failed'))), 'image/png'))
}

export async function shareOrDownload(e: ScoreEntry): Promise<{ how: 'shared' | 'downloaded'; url: string }> {
  const blob = await renderExport(e)
  const file = new File([blob], `the-regulars-ch${e.chapterNo}.png`, { type: 'image/png' })
  const url = URL.createObjectURL(blob)
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: `THE REGULARS CH.${e.chapterNo}` }); return { how: 'shared', url } } catch (err) { if ((err as Error).name === 'AbortError') return { how: 'shared', url } }
  }
  const a = document.createElement('a')
  a.href = url; a.download = file.name
  document.body.appendChild(a); a.click(); a.remove()
  return { how: 'downloaded', url }
}
