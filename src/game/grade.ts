export type Grade = 'brilliant' | 'great' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

// tuning knobs. cp = centipawns lost against the best move found by the shared search in engine.grade()
export const GRADE_CP = { inaccuracy: 90, mistake: 200, blunder: 380 }
export const NM_HEALTH = 10 // 5 hearts, half-hearts shown
export const NM_COST: Record<'inaccuracy' | 'mistake' | 'blunder', number> = { inaccuracy: 1, mistake: 2, blunder: 3 }
const GRADE_FROM_PLY = 6 // opening moves are never graded

export function classify(i: { loss?: number; played?: number; ply: number; sacrifice: boolean; delta: number }): Grade | null {
  if (i.loss === undefined || i.played === undefined || i.ply <= GRADE_FROM_PLY) return null
  const loss = Math.min(i.loss, 3000)
  // already crushing: an imprecise move is not worth a heart
  if (i.played > 900 && loss < GRADE_CP.blunder) return 'good'
  if (loss >= GRADE_CP.blunder) return 'blunder'
  if (loss >= GRADE_CP.mistake) return 'mistake'
  if (loss >= GRADE_CP.inaccuracy) return 'inaccuracy'
  if (i.sacrifice && loss <= 25 && i.played > -100) return 'brilliant'
  if (loss <= 15 && i.delta >= 150) return 'great'
  return 'good'
}
