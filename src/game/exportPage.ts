import { shareFile } from '../platform/share'
import type { ScoreEntry } from './types'
import { storyOf } from '../data/story'
import { getLang, tr } from '../i18n'
import { viTitle, viStyle, viMate } from '../data/resultVi'
import { INK, PAPER } from '../components/Piece'
import { HERO, heroSrc } from './heroArt'
import { posY } from '../components/BotFace'

const W = 1080
const H = 1920
let DISPLAY = '"Bebas Neue", Impact, "Arial Narrow", "Helvetica Neue", sans-serif'
let MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace'
const RED = '#d92323'
const SANS = '"Be Vietnam Pro", -apple-system, "Helvetica Neue", Arial, sans-serif' // Vietnamese accents need one font that has them

const cache = new Map<string, Promise<HTMLImageElement>>()
function img(url: string): Promise<HTMLImageElement> {
  let p = cache.get(url)
  if (!p) {
    p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image load failed: ' + url)); i.src = import.meta.env.BASE_URL + url })
    cache.set(url, p)
  }
  return p
}

/** cover-fit draw of the opponent's own panel art, in the same black-and-white screentone look as the result screen */
function art(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, eye: number, darken = 1) {
  const k = Math.max(w / im.width, h / im.height), dw = im.width * k, dh = im.height * k
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  ctx.filter = `grayscale(1) contrast(1.25) brightness(${darken})`
  ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) * (posY(eye, im.height / im.width, w / h) / 100), dw, dh)
  ctx.filter = 'none'
  dots(ctx, x, y, w, h, 7, 1.5, 'rgba(0,0,0,0.28)')
  ctx.restore()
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
  const list: { r: number; t: string; white: boolean; px: number; py: number }[] = []
  rows.forEach((row, rr) => {
    let cc = 0
    for (const ch of row) {
      if (/\d/.test(ch)) { cc += Number(ch); continue }
      const c = flipped ? 7 - cc : cc, r = flipped ? 7 - rr : rr
      list.push({ r, t: ch.toLowerCase(), white: ch === ch.toUpperCase(), px: x + c * sq, py: y + r * sq })
      cc++
    }
  })
  list.sort((a, b) => a.r - b.r) // far rows first so near pieces overlap them
  for (const p of list) {
    const im = await img(`spr/${p.white ? 'w' : 'b'}${p.t}.png`)
    const h = sq * 1.45, w = (h * im.width) / im.height
    ctx.drawImage(im, p.px + (sq - w) / 2, p.py + sq * 0.96 - h, w, h)
  }
}

export async function renderExport(e: ScoreEntry): Promise<Blob> {
  try { await Promise.all(['400 40px "Bebas Neue"', '600 24px "Be Vietnam Pro"', 'bold 24px "JetBrains Mono"', '400 24px "JetBrains Mono"'].map((f) => document.fonts.load(f))) } catch { /* fall back to system fonts */ }
  if (getLang() === 'vi') { DISPLAY = SANS; MONO = SANS } else { DISPLAY = '"Bebas Neue", Impact, "Arial Narrow", "Helvetica Neue", sans-serif'; MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace' } // Vietnamese accents need one font that has them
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
  const heart = e.reason === 'out of hearts'
  const which = e.result === 'win' ? 'idle' : 'picked'
  const artIm = await img(heroSrc(e.botId, which))
  const eye = HERO[e.botId][which].eye
  if (artIm) art(ctx, artIm, M, ys[0], pw, hs[0], eye)
  border(ctx, M, ys[0], pw, hs[0])
  ctx.fillStyle = INK; ctx.fillRect(M, ys[0] + hs[0] - 96, 360, 96)
  text(ctx, `${story.chapter}`, M + 22, ys[0] + hs[0] - 22, 84, PAPER)
  text(ctx, story.name.toUpperCase(), M + pw - 22, ys[0] + hs[0] - 24, 56, PAPER, DISPLAY, 'right', 0, true)

  // 2: opening
  frame(ctx, M, ys[1], pw, hs[1])
  dots(ctx, M, ys[1], pw, hs[1], 12, 1.4, 'rgba(17,17,17,0.10)')
  await drawBoard(ctx, e.openingFen, M + 40, ys[1] + 40, 300, e.color === 'b')
  text(ctx, tr(['OPENING', 'KHAI CUỘC']), M + 380, ys[1] + 110, 92)
  text(ctx, e.openingName.toUpperCase(), M + 380, ys[1] + 170, 40, INK, MONO)
  // the board above is the position after 8 plies, so list those 8 moves, numbered, four plies a line
  const numbered = e.moves.slice(0, 8).map((m, i) => (i % 2 ? m : `${i / 2 + 1}.${m}`))
  text(ctx, numbered.slice(0, 4).join(' '), M + 380, ys[1] + 226, 30, INK, MONO)
  text(ctx, numbered.slice(4).join(' '), M + 380, ys[1] + 270, 30, INK, MONO)
  border(ctx, M, ys[1], pw, hs[1])

  // 3: turning point
  frame(ctx, M, ys[2], pw, hs[2])
  await drawBoard(ctx, e.turningFen, M + pw - 340, ys[2] + 40, 300, e.color === 'b', e.turningSq)
  text(ctx, tr(['TURNING', 'ĐIỂM']), M + 40, ys[2] + 130, 110)
  text(ctx, tr(['POINT', 'NGOẶT']), M + 40, ys[2] + 235, 110)
  text(ctx, tr([`after ${e.moves.length ? Math.max(1, Math.round(e.moves.length / 2)) : 0} moves, the page turned`, `sau ${e.moves.length ? Math.max(1, Math.round(e.moves.length / 2)) : 0} nước, trang truyện lật`]), M + 40, ys[2] + 300, 28, INK, MONO)
  border(ctx, M, ys[2], pw, hs[2])

  // 4: climax
  frame(ctx, M, ys[3], pw, hs[3], INK)
  const heroIm = artIm ?? null
  if (heroIm) art(ctx, heroIm, M, ys[3], pw, hs[3], eye, e.result === 'win' ? 1.05 : 0.75)
  ctx.save(); ctx.beginPath(); ctx.rect(M, ys[3], pw, hs[3]); ctx.clip()
  const cx = M + pw / 2, cy = ys[3] + hs[3] * 0.42
  ctx.fillStyle = e.result === 'win' ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)'
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, wv = 0.012 + ((i * 37) % 10) / 400, r1 = 330 + ((i * 53) % 90)
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - wv) * 1200, cy + Math.sin(a - wv) * 1200); ctx.lineTo(cx + Math.cos(a + wv) * 1200, cy + Math.sin(a + wv) * 1200); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.fill()
  }
  ctx.restore()
  border(ctx, M, ys[3], pw, hs[3])
  const vi = getLang() === 'vi'
  const word = heart ? (vi ? 'GỤC!' : 'DOWN!') : e.result === 'win' ? (vi ? 'THẮNG!' : 'WIN!') : e.result === 'loss' ? (vi ? 'THUA' : 'LOSS') : (vi ? 'HOÀ' : 'DRAW')
  text(ctx, word, M + 36, ys[3] + hs[3] - 118, 124, e.result === 'win' || e.result === 'draw' ? PAPER : RED, SANS, 'left', -0.05, true)
  ctx.fillStyle = INK; ctx.fillRect(M + 28, ys[3] + hs[3] - 92, 640, 64)
  text(ctx, (e.mateName ? viMate(e.mateName) : e.reason === 'out of hearts' ? tr([`out of hearts on move ${Math.max(1, Math.ceil(e.moves.length / 2))}`, `hết tim ở nước ${Math.max(1, Math.ceil(e.moves.length / 2))}`]) : e.reason).toUpperCase(), M + 44, ys[3] + hs[3] - 44, 44, PAPER, SANS)

  // 5: result
  frame(ctx, M, ys[4], pw, hs[4])
  dots(ctx, M, ys[4], pw, hs[4], 12, 1.5, 'rgba(17,17,17,0.12)')
  text(ctx, tr(e.result === 'win' ? ['WIN', 'THẮNG'] : e.result === 'loss' ? ['LOSS', 'THUA'] : ['DRAW', 'HOÀ']), M + 40, ys[4] + 100, 90, e.result === 'win' ? INK : INK)
  text(ctx, viTitle(e.title).toUpperCase(), M + 40, ys[4] + 170, 62)
  text(ctx, viStyle(e.playstyle).toUpperCase(), M + 40, ys[4] + 222, 40, INK, MONO)
  text(ctx, `THE REGULARS · ${new Date(e.date).toLocaleDateString()}`, M + pw - 30, ys[4] + hs[4] - 24, 26, INK, MONO, 'right')
  border(ctx, M, ys[4], pw, hs[4])

  return new Promise((res2, rej) => canvas.toBlob((b) => (b ? res2(b) : rej(new Error('toBlob failed'))), 'image/png'))
}

export async function shareOrDownload(e: ScoreEntry): Promise<{ how: 'shared' | 'downloaded'; url: string }> {
  const blob = await renderExport(e)
  return shareFile(blob, `the-regulars-ch${e.chapterNo}.png`, `THE REGULARS CH.${e.chapterNo}`)
}
