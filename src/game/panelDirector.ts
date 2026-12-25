import { tr } from '../i18n'
import type { Move } from 'chess.js'
import type { MoveFacts } from './moveFacts'
import type { Cut, PK, Spoken } from './types'
import { cutTimeline } from '../components/cutDirector'

let cutId = 1
export const nextCutId = () => cutId++

export const DURATION = { 1: 600, 2: 1200, 3: 2500 } as const
/** how long a cut stays up (ms); the 3D stage has its own beats, see cutDirector */
export const cutMs = (c: Cut, three: boolean) => (three && c.kind ? cutTimeline({ kind: c.kind, panels: c.panels ?? 2 }).total : DURATION[c.tier])

/** Which tier does this move earn? 0 means a quiet move: no cut, just a slide and a thock. */
export function tierOf(f: MoveFacts): 0 | 1 | 2 | 3 {
  if (f.mate) return 3
  if (f.major || f.sacrifice || f.check || f.promotion || f.enPassant || f.castleUnderAttack) return 2
  if (f.capture) return f.swing > 200 || (f.captured && f.captured !== 'p') ? 2 : 1 // any piece taken gets a cut, a pawn only when it matters
  if (f.swing > 200) return 1
  return 0
}

export function sfxWord(f: MoveFacts): string {
  // plain words in the player's language (interim set; the dialogue pass owns the final list)
  if (f.mate) return tr(['CHECKMATE!', 'CHIẾU BÍ!'])
  if (f.promotion || f.enPassant) return tr(['LEVEL UP!', 'LÊN CẤP!'])
  if (f.sacrifice) return tr(['GAMBLE!', 'LIỀU!'])
  if (f.check) return tr(['CHECK!', 'CHIẾU!'])
  if (f.captured === 'q') return tr(['CRACK!', 'RẮC!'])
  if (f.capture) return tr(['SMASH!', 'ĐẬP!'])
  return tr(['BAM!', 'BỐP!'])
}

export function planCut(f: MoveFacts, m: Move, line?: Spoken): Cut | null {
  const tier = tierOf(f)
  if (tier === 0 || tier === 3) return null
  // what the 3D stage stages: a queen-sized capture gets three panels, other captures two, a promotion a charge-up, a check or sacrifice one dash
  const kind = f.promotion ? 'promo' : f.capture ? 'capture' : f.check ? 'check' : 'solo'
  const panels = f.capture && (f.captured === 'q' || f.swing >= 400) ? 3 : f.capture ? 2 : 1
  return {
    id: nextCutId(), tier, sfx: sfxWord(f), square: m.to, mover: m.color,
    attacker: f.piece, victim: f.captured as PK | undefined, line, kind, panels, from: m.from,
  }
}
