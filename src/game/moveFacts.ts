import type { Chess, Move, Color } from 'chess.js'
import { VAL } from '../engine/evaluate'
import type { PK } from './types'

export interface MoveFacts {
  piece: PK
  color: Color
  capture: boolean
  captured?: PK
  major: boolean
  check: boolean
  mate: boolean
  promotion: boolean
  enPassant: boolean
  castle: boolean
  castleUnderAttack: boolean
  sacrifice: boolean
  delta: number // mover's eval change in cp
  swing: number // |eval change|
  blunder: boolean
  turning: boolean
  fork: boolean
  pin: boolean
  bishopPair: boolean
  queenTrade: boolean
  queensFace: boolean
  openFile: boolean
  endgameNow: boolean
}

const clamp = (n: number) => Math.max(-1500, Math.min(1500, n))
const files = 'abcdefgh'
const N_OFF = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
const DIRS: Record<string, number[][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
}

export function nonPawnMaterial(c: Chess): number {
  let n = 0
  for (const row of c.board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') n += VAL[p.type]
  return n
}

export function moveFacts(after: Chess, m: Move, evalBefore: number, evalAfter: number, endgameAlready: boolean): MoveFacts {
  const enemy: Color = m.color === 'w' ? 'b' : 'w'
  const sign = m.color === 'w' ? 1 : -1
  const delta = (clamp(evalAfter) - clamp(evalBefore)) * sign
  const piece = m.piece as PK
  const val = VAL[m.piece]
  const got = m.captured ? VAL[m.captured] : 0
  const castle = m.flags.includes('k') || m.flags.includes('q')

  let castleUnderAttack = false
  if (castle) {
    const rank = m.color === 'w' ? '1' : '8'
    const rookTo = m.flags.includes('k') ? 'f' + rank : 'd' + rank
    const fwd = m.color === 'w' ? '2' : '7'
    const kf = files.indexOf(m.to[0])
    castleUnderAttack = after.isAttacked(rookTo as never, enemy) || [-1, 0, 1].some((d) => kf + d >= 0 && kf + d < 8 && after.isAttacked((files[kf + d] + fwd) as never, enemy))
  }

  // sacrifice: gives up material, evaluation stays level or improves
  let sacrifice = false
  if (piece !== 'k' && !m.flags.includes('e')) {
    const enemyAtk = after.attackers(m.to, enemy).map((s) => VAL[after.get(s)!.type])
    if (enemyAtk.length && !after.isCheckmate()) {
      const minEnemy = Math.min(...enemyAtk)
      const defended = after.attackers(m.to, m.color).length > 0
      const net = got - val + (defended ? minEnemy : 0)
      sacrifice = net <= -200 && delta >= -50
    }
  }

  // fork by knight
  let fork = false
  const tf = files.indexOf(m.to[0]), tr = Number(m.to[1]) - 1
  if (piece === 'n') {
    let n = 0
    for (const [df, dr] of N_OFF) {
      const f = tf + df, r = tr + dr
      if (f < 0 || f > 7 || r < 0 || r > 7) continue
      const p = after.get((files[f] + (r + 1)) as never)
      if (p && p.color === enemy && (p.type === 'k' || VAL[p.type] >= 320)) n++
    }
    fork = n >= 2
  }
  // pin: slider's ray meets an enemy piece with a more valuable one behind it
  let pin = false
  if (piece === 'b' || piece === 'r' || piece === 'q') {
    for (const [df, dr] of DIRS[piece]) {
      let f = tf + df, r = tr + dr, first: { type: string; value: number } | null = null
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const p = after.get((files[f] + (r + 1)) as never)
        if (p) {
          if (p.color === m.color) break
          const v = p.type === 'k' ? 10000 : VAL[p.type]
          if (!first) first = { type: p.type, value: v }
          else { if (first.type !== 'k' && v > first.value && v >= 500) pin = true; break }
        }
        f += df; r += dr
      }
      if (pin) break
    }
  }
  // bishop pair: mover keeps both bishops after taking a minor piece
  let bishops = 0
  let queensAt: string[] = []
  const sqs = after.board().flat()
  for (const p of sqs) { if (!p) continue; if (p.type === 'b' && p.color === m.color) bishops++; if (p.type === 'q') queensAt.push(p.square) }
  const bishopPair = bishops >= 2 && (m.captured === 'b' || m.captured === 'n')
  const queenTrade = m.captured === 'q' && m.piece === 'q'
  // queens face off: both queens on one line with nothing between
  let queensFace = false
  if (queensAt.length === 2) {
    const [a, b] = queensAt
    const af = files.indexOf(a[0]), ar = Number(a[1]) - 1, bf = files.indexOf(b[0]), br = Number(b[1]) - 1
    const df = Math.sign(bf - af), dr = Math.sign(br - ar)
    if ((af === bf || ar === br || Math.abs(bf - af) === Math.abs(br - ar)) && (df || dr)) {
      let f = af + df, r = ar + dr, clear = true
      while (f !== bf || r !== br) { if (after.get((files[f] + (r + 1)) as never)) { clear = false; break } f += df; r += dr }
      queensFace = clear
    }
  }
  // rook onto an open file
  let openFile = false
  if (piece === 'r' && !m.captured) {
    openFile = !sqs.some((p) => p && p.type === 'p' && p.square[0] === m.to[0])
  }
  const endgameNow = !endgameAlready && nonPawnMaterial(after) <= 2600
  const swing = Math.abs(clamp(evalAfter) - clamp(evalBefore))
  return {
    piece, color: m.color, capture: !!m.captured, captured: m.captured as PK | undefined,
    major: m.captured === 'r' || m.captured === 'q', check: after.inCheck(), mate: after.isCheckmate(),
    promotion: !!m.promotion, enPassant: m.flags.includes('e'), castle, castleUnderAttack, sacrifice,
    delta, swing, blunder: delta < -200, turning: delta > 200, fork, pin, bishopPair, queenTrade, queensFace, openFile, endgameNow,
  }
}
