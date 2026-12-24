import type { Move } from 'chess.js'
import type { MoveFacts } from './moveFacts'
import type { Cut, PK, Spoken } from './types'

let cutId = 1
export const nextCutId = () => cutId++

export const DURATION = { 1: 600, 2: 1200, 3: 2500 } as const

/** Which tier does this move earn? 0 means a quiet move: no cut, just a slide and a thock. */
export function tierOf(f: MoveFacts): 0 | 1 | 2 | 3 {
  if (f.mate) return 3
  if (f.major || f.sacrifice || f.check || f.promotion || f.enPassant || f.castleUnderAttack) return 2
  if (f.capture) return f.swing > 200 ? 2 : 1
  if (f.swing > 200) return 1
  return 0
}

export function sfxWord(f: MoveFacts): string {
  if (f.mate) return 'DON'
  if (f.promotion || f.enPassant) return 'SHAA'
  if (f.sacrifice) return 'BAKI'
  if (f.check) return 'DOKUN'
  if (f.major) return 'GON'
  if (f.castleUnderAttack) return 'ZAA'
  if (f.capture) return f.piece === 'p' ? 'DON' : 'ZAA'
  return 'BAKI'
}

export function planCut(f: MoveFacts, m: Move, line?: Spoken): Cut | null {
  const tier = tierOf(f)
  if (tier === 0 || tier === 3) return null
  return {
    id: nextCutId(), tier, sfx: sfxWord(f), square: m.to, mover: m.color,
    attacker: f.piece, victim: f.captured as PK | undefined, line,
  }
}
