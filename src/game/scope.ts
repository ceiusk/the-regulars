import type { Chess, Square } from 'chess.js'
import { VAL } from '../engine/evaluate'

/** Enemy pieces the last-moved piece now threatens for real: undefended, or worth more than the attacker. Max 3, biggest first. */
export function scopeTargets(chess: Chess): string[] {
  const h = chess.history({ verbose: true })
  const m = h[h.length - 1]
  if (!m) return []
  const me = m.color, them = me === 'w' ? 'b' : 'w'
  const here = m.to as Square
  const found: { sq: string; v: number }[] = []
  for (const row of chess.board()) for (const p of row) {
    if (!p || p.color !== them || p.type === 'k') continue // the king is already marked by the check square
    if (!chess.attackers(p.square, me).includes(here)) continue
    const mine = VAL[chess.get(here)?.type ?? m.piece]
    if (VAL[p.type] > mine || chess.attackers(p.square, them).length === 0) found.push({ sq: p.square, v: VAL[p.type] })
  }
  return found.sort((a, b) => b.v - a.v).slice(0, 3).map((f) => f.sq)
}
