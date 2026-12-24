import type { Chess, Color, Move, Square } from 'chess.js'
import type { PieceComp, PK } from './types'

const files = 'abcdefgh'
const sq = (f: number, r: number): Square => (files[f] + (r + 1)) as Square
const fr = (s: string): [number, number] => [files.indexOf(s[0]), Number(s[1]) - 1]

export interface MateInfo { name: string; comp: PieceComp[] }

type A = [PK, 0 | 1, number, number, number, number]
const mk = (rows: A[]): PieceComp[] => rows.map(([t, atk, x, y, s, r]) => ({ t, atk: !!atk, x, y, s, r }))

// Unique silhouette composition per named mate: [piece, attacker?, x, y, size, rotation]
const COMPS: Record<string, PieceComp[]> = {
  "SCHOLAR'S MATE": mk([['q', 1, 58, 56, 72, -8], ['b', 1, 18, 74, 44, 8], ['k', 0, 82, 24, 38, 18], ['p', 0, 84, 66, 24, 0]]),
  "FOOL'S MATE": mk([['q', 1, 70, 62, 66, 14], ['k', 0, 28, 34, 46, -14], ['p', 0, 16, 74, 22, 0], ['p', 0, 40, 80, 22, 0]]),
  'SMOTHERED MATE': mk([['n', 1, 44, 50, 66, -6], ['k', 0, 82, 22, 40, 10], ['q', 0, 70, 70, 28, 0], ['r', 0, 90, 52, 26, 0], ['p', 0, 62, 36, 22, 0]]),
  "ANASTASIA'S MATE": mk([['n', 1, 24, 40, 52, -10], ['r', 1, 62, 64, 66, 0], ['k', 0, 86, 28, 38, 8], ['p', 0, 62, 24, 22, 0]]),
  'ARABIAN MATE': mk([['r', 1, 76, 46, 52, 0], ['n', 1, 30, 62, 62, 10], ['k', 0, 86, 20, 36, 12]]),
  "BODEN'S MATE": mk([['b', 1, 22, 52, 62, -22], ['b', 1, 66, 52, 62, 22], ['k', 0, 44, 20, 38, 0], ['r', 0, 24, 18, 22, 0], ['p', 0, 62, 20, 22, 0]]),
  "BLACKBURNE'S MATE": mk([['b', 1, 20, 66, 54, -16], ['b', 1, 44, 40, 48, 12], ['n', 1, 74, 62, 52, 6], ['k', 0, 84, 22, 36, 10]]),
  "LEGAL'S MATE": mk([['n', 1, 28, 50, 56, -8], ['n', 1, 58, 62, 52, 8], ['b', 1, 84, 30, 42, 14], ['k', 0, 50, 22, 36, 0]]),
  'EPAULETTE MATE': mk([['q', 1, 50, 70, 60, 0], ['k', 0, 50, 28, 40, 0], ['r', 0, 20, 28, 34, -10], ['r', 0, 80, 28, 34, 10]]),
  'OPERA MATE': mk([['r', 1, 24, 46, 62, 0], ['b', 1, 74, 70, 50, 14], ['k', 0, 60, 24, 40, -6], ['q', 0, 86, 40, 26, 0]]),
  'BACK RANK MATE': mk([['r', 1, 42, 28, 62, 90], ['k', 0, 74, 34, 38, 0], ['p', 0, 62, 66, 22, 0], ['p', 0, 76, 70, 22, 0], ['p', 0, 90, 66, 22, 0]]),
  'LADDER MATE': mk([['r', 1, 30, 30, 50, 90], ['r', 1, 30, 62, 50, 90], ['k', 0, 76, 34, 40, 0]]),
}
const GENERIC: Record<PK, PieceComp[]> = {
  q: mk([['q', 1, 46, 56, 78, -6], ['k', 0, 82, 28, 42, 12]]),
  r: mk([['r', 1, 40, 56, 72, 4], ['k', 0, 82, 26, 42, 12]]),
  b: mk([['b', 1, 40, 56, 72, -12], ['k', 0, 82, 26, 42, 12]]),
  n: mk([['n', 1, 40, 56, 74, 8], ['k', 0, 82, 26, 42, 12]]),
  p: mk([['p', 1, 40, 60, 62, 0], ['k', 0, 82, 26, 42, 12]]),
  k: mk([['k', 1, 40, 56, 66, 0], ['k', 0, 82, 26, 42, 12]]),
}
const PIECE_NAME: Record<PK, string> = { q: 'QUEEN', r: 'ROOK', b: 'BISHOP', n: 'KNIGHT', p: 'PAWN', k: 'KING' }

export function detectMate(chess: Chess, last: Move, plies: number): MateInfo {
  const by: Color = last.color
  const mated: Color = by === 'w' ? 'b' : 'w'
  let kingSq: Square | undefined
  const mine: { t: PK; s: Square }[] = []
  for (const row of chess.board()) for (const p of row) {
    if (!p) continue
    if (p.type === 'k' && p.color === mated) kingSq = p.square
    if (p.color === by) mine.push({ t: p.type, s: p.square })
  }
  const done = (name: string): MateInfo => ({ name, comp: COMPS[name] })
  if (!kingSq) return { name: 'MATE', comp: GENERIC.k }
  const [kf, kr] = fr(kingSq)
  const [tf, tr] = fr(last.to)
  const piece = last.piece as PK
  const get = (f: number, r: number) => (f < 0 || f > 7 || r < 0 || r > 7 ? undefined : chess.get(sq(f, r)))
  const has = (t: PK, s: string) => mine.some((p) => p.t === t && p.s === s)
  const backRank = by === 'w' ? 7 : 0
  const homeRank = by === 'w' ? 0 : 7 // mating side's own back rank

  // Fool's mate: black queen mates at move 2
  if (plies === 4 && by === 'b' && piece === 'q') return done("FOOL'S MATE")
  // Scholar's mate
  if (piece === 'q' && ((by === 'w' && last.to === 'f7' && has('b', 'c4')) || (by === 'b' && last.to === 'f2' && has('b', 'c5'))) && plies <= 12) return done("SCHOLAR'S MATE")
  // Legal's mate
  const lk = by === 'w' ? 'e7' : 'e2'
  if (piece === 'n' && kingSq === lk && has('b', by === 'w' ? 'f7' : 'f2') && has('n', by === 'w' ? 'd5' : 'd4') && has('n', by === 'w' ? 'e5' : 'e4')) return done("LEGAL'S MATE")
  // Opera mate
  if (piece === 'r' && kingSq === (by === 'w' ? 'e8' : 'e1') && last.to === (by === 'w' ? 'd8' : 'd1') && has('b', by === 'w' ? 'g5' : 'g4')) return done('OPERA MATE')
  // Smothered mate
  if (piece === 'n') {
    let smothered = true
    for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue
      const f = kf + df, r = kr + dr
      if (f < 0 || f > 7 || r < 0 || r > 7) continue
      const p = get(f, r)
      if (!p || p.color !== mated) smothered = false
    }
    if (smothered) return done('SMOTHERED MATE')
  }
  // Anastasia's mate
  if (piece === 'r' && (kf === 0 || kf === 7) && tf === kf) {
    const nf = kf === 7 ? kf - 3 : kf + 3
    const nb = get(nf, kr)
    const pawn = get(kf === 7 ? kf - 1 : kf + 1, kr)
    if (nb && nb.type === 'n' && nb.color === by && pawn && pawn.type === 'p' && pawn.color === mated) return done("ANASTASIA'S MATE")
  }
  // Arabian mate
  if (piece === 'r' && (kf === 0 || kf === 7) && (kr === 0 || kr === 7) && Math.abs(tf - kf) + Math.abs(tr - kr) === 1) {
    const kn = mine.find((p) => { if (p.t !== 'n') return false; const [f, r] = fr(p.s); const d = [Math.abs(f - tf), Math.abs(r - tr)].sort(); return d[0] === 1 && d[1] === 2 })
    if (kn) return done('ARABIAN MATE')
  }
  // Boden's / Blackburne's mate
  const bishops = mine.filter((p) => p.t === 'b').length
  if (piece === 'b' && bishops >= 2 && kr === backRank) {
    const knightNear = mine.some((p) => { if (p.t !== 'n') return false; const [f, r] = fr(p.s); return Math.max(Math.abs(f - kf), Math.abs(r - kr)) <= 3 })
    if (kf >= 5 && knightNear) return done("BLACKBURNE'S MATE")
    if (kf <= 3) return done("BODEN'S MATE")
    if (knightNear) return done("BLACKBURNE'S MATE")
  }
  // Epaulette mate
  const l = get(kf - 1, kr), rr = get(kf + 1, kr)
  if (l && rr && l.type === 'r' && rr.type === 'r' && l.color === mated && rr.color === mated && tf === kf && Math.abs(tr - kr) === 1) return done('EPAULETTE MATE')
  // Back rank / ladder
  if ((piece === 'r' || piece === 'q') && kr === backRank && tr === kr) {
    let blocked = true
    for (let df = -1; df <= 1; df++) {
      const f = kf + df
      if (f < 0 || f > 7) continue
      const p = get(f, backRank === 7 ? 6 : 1)
      if (!p || p.color !== mated) blocked = false
    }
    if (blocked) return done('BACK RANK MATE')
  }
  if ((piece === 'r' || piece === 'q') && (tr === kr || tf === kf)) {
    const horizontal = tr === kr && (kr === 0 || kr === 7)
    const vertical = tf === kf && (kf === 0 || kf === 7)
    const second = mine.some((p) => {
      if (p.s === last.to || (p.t !== 'r' && p.t !== 'q')) return false
      const [f, r] = fr(p.s)
      return (horizontal && Math.abs(r - kr) === 1) || (vertical && Math.abs(f - kf) === 1)
    })
    if ((horizontal || vertical) && second) return done('LADDER MATE')
  }
  void homeRank
  return { name: `${PIECE_NAME[piece]} MATE`, comp: GENERIC[piece] }
}

export const SILHOUETTE_FOR_RESULT: PieceComp[] = [
  { t: 'k', atk: true, x: 40, y: 56, s: 70, r: -4 },
  { t: 'k', atk: false, x: 80, y: 40, s: 40, r: 10 },
]
