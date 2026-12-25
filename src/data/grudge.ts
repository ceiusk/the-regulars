import type { BotId } from './story'

/** How hard a declined draw offer lands, by temperament: 1 is full, 0 is none. */
export const GRUDGE_K: Record<BotId, number> = { gremlin: 1, sumo: 1, accountant: 0.45, queen: 0.45, intern: 0.8, monk: 0.05, mirror: 0.3 }
/** Mirror only gets stubborn (contempt): it never plays more aggressively. */
export const GRUDGE_ATTACKS: Record<BotId, boolean> = { gremlin: true, sumo: true, accountant: true, queen: true, intern: true, monk: true, mirror: false }
/** The opponent's own eval (centipawns) at or under which it offers a draw: level for the patient, only a bit behind for the proud. */
export const OFFER_AT: Record<BotId, number> = { intern: 20, gremlin: -90, accountant: 0, monk: 25, sumo: -110, queen: -30, mirror: -50 }
export const GRUDGE_ON = 8 // the opponent counts as bitter above this
