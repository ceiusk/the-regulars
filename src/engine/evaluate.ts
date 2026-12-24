import type { Chess, Color, PieceSymbol } from 'chess.js'

export const VAL: Record<PieceSymbol, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

export interface Weights {
  material: number
  pst: number
  pawnStruct: number
  kingAttack: number
  pawnStorm: number
  queenAct: number
  space: number
}
export const DEFAULT_WEIGHTS: Weights = { material: 1, pst: 1, pawnStruct: 1, kingAttack: 0.5, pawnStorm: 0, queenAct: 0.5, space: 0.3 }

// Tables are written from white's point of view, rank 8 at the top.
const PST: Record<string, number[]> = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  ke: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
}

/** Static evaluation in centipawns from the side to move's point of view. */
export function evaluate(chess: Chess, w: Weights): number {
  const board = chess.board()
  let score = 0 // white pov
  let nonPawn = 0
  const pawns: Record<Color, number[][]> = { w: [], b: [] } // [row,col]
  const kings: Partial<Record<Color, [number, number]>> = {}
  const queens: Record<Color, [number, number][]> = { w: [], b: [] }
  const pieces: Record<Color, [number, number][]> = { w: [], b: [] }
  let matW = 0
  let matB = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      if (p.type !== 'p' && p.type !== 'k') nonPawn += VAL[p.type]
      if (p.type === 'p') pawns[p.color].push([r, c])
      else if (p.type === 'k') kings[p.color] = [r, c]
      else {
        pieces[p.color].push([r, c])
        if (p.type === 'q') queens[p.color].push([r, c])
      }
    }
  }
  const endgame = nonPawn <= 2600
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      const sign = p.color === 'w' ? 1 : -1
      const idx = p.color === 'w' ? r * 8 + c : (7 - r) * 8 + c
      const t = p.type === 'k' && endgame ? PST.ke : PST[p.type]
      score += sign * (VAL[p.type] * w.material + t[idx] * w.pst)
      if (p.color === 'w') matW += VAL[p.type]
      else matB += VAL[p.type]
    }
  }
  // pawn structure and storm
  for (const col of ['w', 'b'] as Color[]) {
    const sign = col === 'w' ? 1 : -1
    const mine = pawns[col]
    const theirs = pawns[col === 'w' ? 'b' : 'w']
    const files = new Array(8).fill(0)
    mine.forEach(([, c]) => files[c]++)
    for (const [r, c] of mine) {
      const adv = col === 'w' ? 6 - r : r - 1 // 0 at start rank .. 5
      if (files[c] > 1) score -= sign * 12 * w.pawnStruct
      if ((c === 0 || !files[c - 1]) && (c === 7 || !files[c + 1])) score -= sign * 14 * w.pawnStruct
      const passed = !theirs.some(([tr, tc]) => Math.abs(tc - c) <= 1 && (col === 'w' ? tr < r : tr > r))
      if (passed) score += sign * (10 + adv * adv * 4) * w.pawnStruct
      if (w.space && adv >= 3) score += sign * (adv - 2) * 8 * w.space
      const ek = kings[col === 'w' ? 'b' : 'w']
      if (w.pawnStorm && ek && Math.abs(ek[1] - c) <= 3) score += sign * adv * 9 * w.pawnStorm
    }
    // king attack: pieces near the enemy king
    const ek = kings[col === 'w' ? 'b' : 'w']
    if (ek && w.kingAttack) {
      for (const [r, c] of pieces[col]) {
        const d = Math.max(Math.abs(r - ek[0]), Math.abs(c - ek[1]))
        if (d <= 3) score += sign * (4 - d) * 6 * w.kingAttack
      }
      for (const [r, c] of queens[col]) {
        const d = Math.abs(r - ek[0]) + Math.abs(c - ek[1])
        score += sign * Math.max(0, 8 - d) * 3 * w.queenAct
      }
    }
  }
  // mop-up: drive the lone king to the edge when clearly ahead in an endgame
  if (endgame) {
    const diff = matW - matB
    if (Math.abs(diff) >= 250 && kings.w && kings.b) {
      const winner: Color = diff > 0 ? 'w' : 'b'
      const lk = kings[winner === 'w' ? 'b' : 'w']!
      const wk = kings[winner === 'w' ? 'w' : 'b']!
      const centerDist = Math.abs(lk[0] - 3.5) + Math.abs(lk[1] - 3.5)
      const kd = Math.abs(lk[0] - wk[0]) + Math.abs(lk[1] - wk[1])
      score += (diff > 0 ? 1 : -1) * (centerDist * 10 + (14 - kd) * 4)
    }
  }
  return chess.turn() === 'w' ? score : -score
}
