import { pickSquare } from '../game/tapSquare'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Chess } from 'chess.js'
import { INK, PAPER } from './Piece'
import { ART25, Fig25, PK25 } from './Piece25'
import { Reticle } from './Reticle'
import type { PK } from '../game/types'

// 2.5D board: a tilted, thick board drawn as SVG polygons with upright hand-inked pieces standing on it.
// Everything is vector, so lines stay crisp at any pixel density.
const FILES = 'abcdefgh'
const RED = '#d92323'
const NIGHT_Q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('n') === '1'
const V = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('v') ?? 'b' : 'b' // sample directions: a sprites from 3D, b night cafe, c tokens
// Viewing angle: steeper than before (rank spacing barely shrinks) and a gentle perspective, so back-row heads stay readable over the front row.
const TH = (26 * Math.PI) / 180, D = 17, PH = 1.35
const PC_H = 1.82 // sprite height in squares
/** layout for a given stage size: scale C (px per square) chosen so the whole board plus the tallest back-row piece fits */
/** where the table starts: the opponent sits behind this line, hands resting on it */
export const EDGE = 128
const YS = 1.18 // ranks are spaced wider than files so the board fills the table without leaving the 78% width
const BOARD_W = 0.78 // share of the screen width the board takes, table shows on both sides
function layout(w: number, h: number) {
  const sP = (v: number) => D / (D - v * Math.sin(TH))
  const proj1 = (v: number) => v * Math.cos(TH) * sP(v) * YS
  const wUnit = 2 * 4.12 * sP(4.12) // front edge width in squares
  const top = proj1(-3.5) - PC_H * 1.12 * sP(-3.5), bot = proj1(4.12) + 0.42
  const C = Math.max(20, Math.min((w * BOARD_W) / wUnit, (h - EDGE + 12) / (bot - top)))
  const THICK = 0.42 * C
  const proj = (u: number, v: number, y0: number) => { const s = sP(v); return { x: w / 2 + u * C * s, y: y0 + v * Math.cos(TH) * C * s * YS, s } }
  // far king tips land just over the table edge, in front of the sitter's hands
  return { C, THICK, proj, y0: EDGE - 32 - top * C, W: w, H: h }
}

export interface Board25Props {
  board: ReturnType<Chess['board']>
  flipped: boolean
  selected?: string | null
  targets: { sq: string; capture: boolean }[]
  last?: { from: string; to: string; key: number } | null
  checkSq?: string | null
  scope?: string[]
  slashSq?: { sq: string; key: number } | null
  zoomSq?: string | null
  reduced?: boolean
  projRef?: React.MutableRefObject<((sq: string) => { x: number; y: number } | null) | null>
  onSquare: (sq: string) => void
  disabled?: boolean
  night?: boolean
}

const LOOK: string = V === 'b' ? 'b' : 'a' // 'a' calm screentone squares (chosen); 'b' solid ink squares (compared and dropped)
const rnd = (seed: number) => { let t = seed + 0x6d2b79f5; return () => { t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export function Board25({ board, flipped, selected, targets, last, checkSq, scope, slashSq, zoomSq, reduced, projRef, onSquare, disabled, night }: Board25Props) {
  const NIGHT = night ?? NIGHT_Q
  const stageRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 390, h: 350 })
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const read = () => { const r = el.getBoundingClientRect(); if (r.width > 50 && r.height > 50) setBox((b) => (Math.abs(b.w - r.width) < 1 && Math.abs(b.h - r.height) < 1 ? b : { w: r.width, h: r.height })) }
    read()
    const ro = new ResizeObserver(read); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { C, THICK, proj, y0, W, H } = layout(box.w, box.h)
  const uv = (sq: string) => {
    const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1
    return { u: (flipped ? 7 - f : f) - 3.5, v: (flipped ? r : 7 - r) - 3.5 }
  }
  const at = (sq: string) => { const { u, v } = uv(sq); return proj(u, v, y0) }
  const poly = (sq: string, inset = 0) => {
    const { u, v } = uv(sq), a = 0.5 - inset
    return [[-a, -a], [a, -a], [a, a], [-a, a]].map(([du, dv]) => { const p = proj(u + du, v + dv, y0); return `${p.x.toFixed(1)},${p.y.toFixed(1)}` }).join(' ')
  }
  const corners = (sq: string) => {
    const { u, v } = uv(sq), a = 0.44, l = 0.2
    const pts = (cu: number, cv: number, du: number, dv: number) => [[cu + du * l, cv], [cu, cv], [cu, cv + dv * l]].map(([x, y]) => { const p = proj(u + x, v + y, y0); return `${p.x.toFixed(1)},${p.y.toFixed(1)}` }).join(' ')
    return [pts(-a, -a, 1, 1), pts(a, -a, -1, 1), pts(-a, a, 1, -1), pts(a, a, -1, -1)]
  }

  useEffect(() => {
    if (!projRef) return
    projRef.current = (sq) => { const p = at(sq); return { x: (p.x / W) * 100, y: ((p.y - 0.7 * C * p.s) / H) * 100 } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped, projRef, C, W, H])

  const pieces: { sq: string; t: PK; w: boolean; v: number }[] = []
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board[7 - r][f]
    if (p) pieces.push({ sq: FILES[f] + (r + 1), t: p.type as PK, w: p.color === 'w', v: uv(FILES[f] + (r + 1)).v })
  }
  pieces.sort((a, b) => a.v - b.v) // far to near

  const tiles: string[] = []
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) tiles.push(FILES[f] + (r + 1))
  const tileSort = tiles.slice().sort((a, b) => uv(a).v - uv(b).v)

  const front = [proj(-4, 4, y0), proj(4, 4, y0)]
  const left = [proj(-4, -4, y0), proj(-4, 4, y0)], right = [proj(4, -4, y0), proj(4, 4, y0)]
  const fk = (p: { x: number; y: number }, dy = 0) => `${p.x.toFixed(1)},${(p.y + dy).toFixed(1)}`

  // Tap resolution on the visible silhouette of each piece (sprite alpha), front piece first, so the visible part of a back-row
  // piece selects it even when the piece in front is closer to the finger. Own piece beats enemy when nothing is selected; a legal
  // target beats whatever overlaps it when something is.
  const spr = useRef(new Map<string, ImageData | null>()).current
  useEffect(() => {
    for (const k of ['w', 'b']) for (const t of ['p', 'n', 'b', 'r', 'q', 'k']) {
      if (spr.has(k + t)) continue
      spr.set(k + t, null)
      const im = new Image()
      im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); if (!x) return; x.drawImage(im, 0, 0); spr.set(k + t, x.getImageData(0, 0, c.width, c.height)) }
      im.src = `${import.meta.env.BASE_URL}spr/${k}${t}.png`
    }
  }, [spr])
  const solid = (pc: { sq: string; t: PK; w: boolean }, px: number, py: number) => {
    const img = spr.get((pc.w ? 'w' : 'b') + pc.t)
    if (!img) return false
    const p = at(pc.sq), lift = selected === pc.sq ? 4 : 0
    const H = PC_H * (pc.t === 'k' ? 1.12 : pc.t === 'q' ? 1.02 : 1) * C * p.s, Wd = (H * 140) / 291
    const u = (px - p.x + Wd / 2) / Wd, v = (py - (p.y - lift) + H - 9 * p.s) / H
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false
    return img.data[((Math.floor(v * img.height) * img.width + Math.floor(u * img.width)) << 2) + 3] > 60
  }
  const svgRef = useRef<SVGSVGElement>(null)
  const tap = (e: React.MouseEvent<SVGSVGElement>) => {
    if (disabled) return
    const el = e.target as SVGElement
    const r = svgRef.current!.getBoundingClientRect()
    const px = e.clientX - r.left, py = e.clientY - r.top
    const k = r.width / W
    const boxes = tiles.map((sq) => { const q = poly(sq).split(' ').map((t) => t.split(',').map(Number)); const xs = q.map((t) => t[0] * k), ys = q.map((t) => t[1] * k); return { sq, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) } })
    const tset = new Set(targets.map((t) => t.sq))
    if (selected) { const t = pickSquare(boxes, px, py, tset, true); if (t) { onSquare(t); return } } // a legal target takes the tap before anything else
    const front = pieces.slice().reverse() // pieces are sorted far to near
    const hits = (tol: number) => front.filter((pc) => solid(pc, px, py) || (tol > 0 && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => solid(pc, px + Math.cos((i * Math.PI) / 4) * tol, py + Math.sin((i * Math.PI) / 4) * tol))))
    const own = flipped ? 'b' : 'w'
    const choose = (hs: typeof front) => (hs.find((h) => h.w === (own === 'w')) ?? hs[0])?.sq
    const exact = hits(0)
    const tgt = exact.find((h) => targets.some((t) => t.sq === h.sq))
    if (selected && tgt) { onSquare(tgt.sq); return }
    const ownHit = exact.find((h) => h.w === (own === 'w'))
    if (el.dataset?.t && !ownHit) { onSquare(el.dataset.sq!); return }
    const hit = choose(exact) ?? choose(hits(7))
    if (hit) { onSquare(hit); return }
    const near = pickSquare(boxes, px, py)
    if (near) onSquare(near)
    else if (el.dataset?.sq) onSquare(el.dataset.sq)
  }

  const zoomStyle: React.CSSProperties | undefined = undefined // the big-capture cut covers the screen, so the board stays put

  const shard = slashSq ? (() => {
    const p = at(slashSq.sq); const R = rnd(slashSq.key * 97 + 13)
    return Array.from({ length: 16 }, (_, i) => {
      const a = R() * Math.PI * 2, d = 60 + R() * 110, sz = 7 + R() * 11
      return { i, x: p.x, y: p.y - 14 * p.s, sx: Math.cos(a) * d, sy: Math.sin(a) * d - 20, sr: (R() - 0.5) * 720, sz, red: i % 5 === 0, white: i % 5 !== 0 && i % 3 === 0 }
    })
  })() : null

  return (
    <div className="b25-stage" ref={stageRef}>
      <svg style={V === 'b' ? { overflow: 'visible' } : undefined} className={'b25' + (V === 'b' ? ' vb' + (NIGHT ? ' vn' : '') : '')} ref={svgRef} onClick={tap} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="board">
        <defs>
          <pattern id="b25hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill={PAPER} /><rect width="2.4" height="5" fill={INK} /></pattern>
          <pattern id="b25red" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="6" height="6" fill={PAPER} /><rect width="3.4" height="6" fill={RED} /></pattern>
          <pattern id="b25dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.7" fill={INK} /></pattern>
          <pattern id="b25shade" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.3" height="3.2" fill={INK} /></pattern>
          <pattern id="b25pc" width="6.4" height="6.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6.4" height="6.4" fill={PAPER} /><rect width="2.6" height="6.4" fill={INK} /></pattern>
          <pattern id="b25tone" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill={PAPER} /><circle cx="2.5" cy="2.5" r="1.2" fill={INK} /></pattern>
          {PK25.map((t) => <clipPath key={t} id={'b25c' + t}><path d={ART25[t].body} /></clipPath>)}
        </defs>

        <g className="b25zoom" style={zoomStyle}>
        {V === 'b' && (
          <g pointerEvents="none">
            <defs>
              <clipPath id="cfTable"><rect x="-300" y={EDGE + 8} width={W + 600} height={H + 600} /></clipPath>
              <radialGradient id="cfSun" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#e9e4da" stopOpacity="0.3" /><stop offset="0.5" stopColor="#e4ded2" stopOpacity="0.14" /><stop offset="1" stopColor="#e4ded2" stopOpacity="0" /></radialGradient>
              <linearGradient id="cfEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.4" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
              <radialGradient id="cfPool" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffd48a" stopOpacity="0.8" /><stop offset="0.65" stopColor="#ff9f4a" stopOpacity="0.2" /><stop offset="1" stopColor="#ff9f4a" stopOpacity="0" /></radialGradient>
              <radialGradient id="cfVig" cx="50%" cy="55%" r="75%"><stop offset="0.55" stopColor="#0a0a1a" stopOpacity="0" /><stop offset="1" stopColor="#0a0a1a" stopOpacity={NIGHT ? 0.85 : 0.42} /></radialGradient>
            </defs>
            {/* tabletop: fills everything around and under the board, ink grain on paper-wood */}
            <rect x="-300" y={EDGE} width={W + 600} height={H + 600} fill={NIGHT ? '#2a1d14' : '#8c7a68'} />
            {/* planks: alternating tones so the tabletop reads as real boards, also past the edges of the frame */}
            {Array.from({ length: 16 }, (_, i) => <rect key={'pl' + i} x="-300" y={EDGE + i * 46} width={W + 600} height="46" fill={NIGHT ? (i % 2 ? '#33241a' : '#2a1d14') : (i % 2 ? '#9a8773' : '#85735f')} />)}
            {Array.from({ length: 50 }, (_, i) => <path key={'g' + i} d={`M-300 ${125 + i * 10}C-100 ${121 + i * 10} 200 ${130 + i * 10} 700 ${124 + i * 10}`} fill="none" stroke={NIGHT ? '#8a6140' : '#3b2f27'} strokeWidth={i % 5 === 0 ? 1.1 : 0.55} opacity={i % 5 === 0 ? 0.6 : 0.36} />)}
            {Array.from({ length: 5 }, (_, i) => <line key={'p' + i} x1={20 + i * 85} y1="130" x2={-30 + i * 105} y2={H} stroke="#2a1d14" strokeWidth="1.6" opacity={NIGHT ? 0.7 : 0.45} />)}
            <rect x="-300" y={EDGE} width={W + 600} height="3" fill="#2a1d14" /><rect x="-300" y={EDGE + 3} width={W + 600} height="34" fill="url(#cfEdge)" />
            {NIGHT ? <ellipse cx={W / 2} cy="300" rx="260" ry="250" fill="url(#cfPool)" clipPath="url(#cfTable)" style={{ mixBlendMode: 'screen' }} /> : <ellipse cx={W / 2} cy="290" rx="300" ry="260" fill="url(#cfSun)" clipPath="url(#cfTable)" />}
            <rect x="-300" y={EDGE} width={W + 600} height={H + 600} fill="url(#cfVig)" />
          </g>
        )}
        {/* cast shadow of the slab on the table (light from the upper left), thick left lit face, dark right face, inked front */}
        <polygon points={`${fk(left[0], THICK)} ${fk(front[0], THICK)} ${fk(front[1], THICK)} ${fk(right[1], THICK)} ${(right[1].x + 17).toFixed(1)},${(right[1].y + THICK + 7).toFixed(1)} ${(front[0].x + 12).toFixed(1)},${(front[0].y + THICK + 12).toFixed(1)}`} fill="url(#b25shade)" opacity="0.8" />
        <polygon points={`${fk(left[0])} ${fk(left[1])} ${fk(left[1], THICK)} ${fk(left[0], THICK)}`} fill="url(#b25shade)" stroke={INK} strokeWidth="1.6" />
        <polygon points={`${fk(right[0])} ${fk(right[1])} ${fk(right[1], THICK)} ${fk(right[0], THICK)}`} fill={INK} />
        <polygon points={`${fk(front[0])} ${fk(front[1])} ${fk(front[1], THICK)} ${fk(front[0], THICK)}`} fill={INK} />
        <polyline points={`${fk(front[0], THICK - 4)} ${fk(front[1], THICK - 4)}`} stroke={PAPER} strokeWidth="1.4" fill="none" />
        <polygon points={[[-4.12, -4.12], [4.12, -4.12], [4.12, 4.12], [-4.12, 4.12]].map(([u, v]) => { const q = proj(u, v, y0); return `${q.x.toFixed(1)},${q.y.toFixed(1)}` }).join(' ')} fill={PAPER} stroke={INK} strokeWidth="2.2" />

        {tileSort.map((sq) => {
          const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1
          const dark = (f + r) % 2 === 0
          const fill = !dark ? PAPER : LOOK === 'b' ? INK : 'url(#b25tone)'
          return <polygon key={sq} data-sq={sq} points={poly(sq)} fill={fill} stroke={INK} strokeWidth={LOOK === 'b' ? 0.8 : 1.1} />
        })}
        {last && [last.from, last.to].map((sq, i) => <polygon key={'l' + sq} points={poly(sq, 0.1)} fill="none" stroke={LOOK === 'b' ? PAPER : INK} strokeWidth={i ? 2.6 : 1.8} strokeDasharray={i ? undefined : '5 3'} strokeLinejoin="miter" pointerEvents="none" />)}
        {checkSq && <polygon points={poly(checkSq, 0.04)} fill={RED} opacity="0.55" stroke={RED} strokeWidth="3" pointerEvents="none" />}
        {targets.map((t) => { const p = at(t.sq), rr = C * p.s; return t.capture
          ? <ellipse key={'m' + t.sq} cx={p.x} cy={p.y} rx={rr * 0.4} ry={rr * 0.4 * Math.cos(TH)} fill="rgba(217,35,35,.14)" stroke={RED} strokeWidth="3.2" pointerEvents="none" />
          : <ellipse key={'m' + t.sq} cx={p.x} cy={p.y} rx={rr * 0.15} ry={rr * 0.15 * Math.cos(TH)} fill={RED} stroke={PAPER} strokeWidth="1.2" pointerEvents="none" /> })}
        {selected && <polygon points={poly(selected, 0.04)} fill="rgba(122,28,28,.12)" stroke="#7a1c1c" strokeWidth="3.6" strokeLinejoin="miter" pointerEvents="none" />}

        {/* rank / file letters on the front and left rims */}
        {Array.from({ length: 8 }, (_, i) => {
          const f = flipped ? 7 - i : i; const p = proj(i - 3.5, 4.0, y0)
          return <text key={'f' + i} x={p.x} y={p.y + THICK - 3} textAnchor="middle" fontSize="8" fontFamily="var(--mono)" fill={PAPER}>{FILES[f]}</text>
        })}

        {pieces.map(({ sq, t, w }) => {
          const p = at(sq)
          const k = (C * PH * p.s) / 100
          const sel = selected === sq
          let slide: React.CSSProperties | undefined
          if (last && last.to === sq && !reduced) {
            const a = at(last.from)
            slide = { ['--dx' as string]: `${((a.x - p.x) / k).toFixed(1)}px`, ['--dy' as string]: `${((a.y - p.y) / k).toFixed(1)}px` } as React.CSSProperties
          }
          const key = sq + t + (w ? 'w' : 'b') + (slide ? last!.key : '')
          const lift = sel ? 4 : 0
          if (V === 'a' || V === 'b') {
            const H = PC_H * (t === 'k' ? 1.12 : t === 'q' ? 1.02 : 1) * C * p.s, Wd = (H * 140) / 291
            return (
              <g key={key} pointerEvents="none" transform={`translate(${p.x.toFixed(1)} ${(p.y - lift).toFixed(1)})`}>
                <g className={slide ? 'b25slide' : undefined} style={slide ? { ...slide, ['--dx' as string]: `${((at(last!.from).x - p.x)).toFixed(1)}px`, ['--dy' as string]: `${((at(last!.from).y - p.y)).toFixed(1)}px` } as React.CSSProperties : undefined}>
                  <ellipse cx={5 * p.s} cy={1 * p.s} rx={16 * p.s} ry={5 * p.s} fill={INK} opacity="0.9" />
                  <image href={`${import.meta.env.BASE_URL}spr/${w ? 'w' : 'b'}${t}.png`} x={-Wd / 2} y={-H + 9 * p.s} width={Wd} height={H} />
                </g>
              </g>
            )
          }
          if (V === 'c') {
            const r = 17 * p.s
            return (
              <g key={key} pointerEvents="none" transform={`translate(${p.x.toFixed(1)} ${(p.y - lift).toFixed(1)})`}>
                <g className={slide ? 'b25slide' : undefined} style={slide ? { ['--dx' as string]: `${(at(last!.from).x - p.x).toFixed(1)}px`, ['--dy' as string]: `${(at(last!.from).y - p.y).toFixed(1)}px` } as React.CSSProperties : undefined}>
                  <ellipse cx={4} cy={6 * p.s} rx={r} ry={r * 0.62} fill={INK} opacity="0.45" />
                  <ellipse cx="0" cy={5 * p.s} rx={r} ry={r * 0.62} fill={INK} />
                  <ellipse cx="0" cy="0" rx={r} ry={r * 0.62} fill={w ? PAPER : INK} stroke={INK} strokeWidth="2.6" />
                  <ellipse cx="0" cy="0" rx={r - 3.5} ry={(r - 3.5) * 0.62} fill="none" stroke={w ? INK : PAPER} strokeWidth="1.1" />
                  <g transform={`translate(0 ${(6 * p.s).toFixed(1)}) scale(${(0.5 * p.s * C / 40.5).toFixed(3)}) translate(-50 -90)`}><Fig25 t={t} w={w} /></g>
                </g>
              </g>
            )
          }
          return (
            <g key={key} transform={`translate(${p.x.toFixed(1)} ${(p.y + 2 * p.s - lift).toFixed(1)}) scale(${(k * (t === 'k' ? 1.22 : t === 'q' ? 1.1 : 1) * (V === 'b' ? 1.12 : 1)).toFixed(3)}) translate(-50 -90)`} pointerEvents="none">
              <g className={slide ? 'b25slide' : undefined} style={slide}>
                <path d="M54 90L96 94L78 99L38 96Z" fill="url(#b25shade)" opacity="0.75" />
                <ellipse cx="52" cy="91" rx="31" ry="6.5" fill={INK} />
                <Fig25 t={t} w={w} />
              </g>
            </g>
          )
        })}

        {/* scope: the enemy pieces the last move now threatens */}
        {(scope ?? []).map((sq) => {
          const p = at(sq), pc = pieces.find((x) => x.sq === sq)
          if (!pc) return null
          const hh = PC_H * (pc.t === 'k' ? 1.12 : pc.t === 'q' ? 1.02 : 1) * C * p.s
          const mid = ({ p: 0.2, r: 0.28, n: 0.32, b: 0.34, q: 0.36, k: 0.38 } as Record<string, number>)[pc.t]
          return <g key={'sc' + sq + (last?.key ?? '')} transform={`translate(${p.x.toFixed(1)} ${(p.y - hh * mid).toFixed(1)})`} pointerEvents="none"><g className="b25lock"><Reticle r={(pc.t === 'p' ? 0.5 : 0.6) * C * p.s} /></g></g>
        })}
        {/* capture brackets sit above the pieces so a tall piece never hides the square being taken */}
        {targets.filter((t) => t.capture).map((t) => <g key={'t' + t.sq} pointerEvents="none">{corners(t.sq).map((pts, i) => <polyline key={i} points={pts} fill="none" stroke={RED} strokeWidth="4" strokeLinejoin="miter" />)}</g>)}
        {/* generous tap targets for every legal square */}
        {targets.map((t) => <polygon key={'h' + t.sq} data-sq={t.sq} data-t="1" points={poly(t.sq, -0.05)} fill="transparent" />)}

        {shard && (
          <g key={slashSq!.key} pointerEvents="none">
            {shard.map((s) => (
              <g key={s.i} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
                <polygon className="b25shard" points={`0,${-s.sz} ${s.sz},${s.sz * 0.8} ${-s.sz * 0.9},${s.sz * 0.6}`} fill={s.red ? RED : s.white ? PAPER : INK} stroke={s.white || s.red ? INK : PAPER} strokeWidth="2.4"
                  style={{ ['--sx' as string]: `${s.sx.toFixed(0)}px`, ['--sy' as string]: `${s.sy.toFixed(0)}px`, ['--sr' as string]: `${s.sr.toFixed(0)}deg` } as React.CSSProperties} />
              </g>
            ))}
          </g>
        )}
        </g>
      </svg>
    </div>
  )
}
