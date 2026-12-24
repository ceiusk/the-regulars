import type { Weights } from '../engine/evaluate'
import { DEFAULT_WEIGHTS } from '../engine/evaluate'
import type { BotId } from './story'
import { STORY } from './story'

export interface Bias {
  check: number
  capture: number
  sac: number
  pawnPush: number // toward enemy king flank
  queenMove: number
}
export interface BotConfig {
  id: BotId
  depth: number
  timeMs: number // search time cap
  blunder: number // chance of replacing the chosen move with a random weaker one
  noise: number // root score jitter in cp
  margin: number // near-equal window in cp
  sacWindow?: number // sacrifices within this many cp of the best move stay candidates
  weights: Weights
  bias: Bias
  /** normal-mode think delay range (ms) before moving; rapid scales this up */
  delay: [number, number]
}

const W = (o: Partial<Weights>): Weights => ({ ...DEFAULT_WEIGHTS, ...o })
const B = (o: Partial<Bias>): Bias => ({ check: 0, capture: 0, sac: 0, pawnPush: 0, queenMove: 0, ...o })

export const BOTS: Record<BotId, BotConfig> = {
  intern: { id: 'intern', depth: 1, timeMs: 400, blunder: 0.3, noise: 120, margin: 150, weights: W({ pst: 0.3, kingAttack: 0, queenAct: 0, space: 0 }), bias: B({ capture: 20 }), delay: [800, 1700] },
  gremlin: { id: 'gremlin', depth: 2, timeMs: 700, blunder: 0.1, noise: 60, margin: 90, sacWindow: 300, weights: W({ pst: 0.5, kingAttack: 0.8, pawnStruct: 0.2 }), bias: B({ check: 70, capture: 45, sac: 200, queenMove: 20 }), delay: [250, 800] },
  accountant: { id: 'accountant', depth: 3, timeMs: 1500, blunder: 0.03, noise: 12, margin: 15, weights: W({ material: 1.15, pst: 0.7, pawnStruct: 1.2 }), bias: B({ sac: -160, capture: 10 }), delay: [1100, 1300] },
  monk: { id: 'monk', depth: 3, timeMs: 1800, blunder: 0.02, noise: 10, margin: 20, weights: W({ pst: 1.8, pawnStruct: 2, space: 0.5, kingAttack: 0.2 }), bias: B({ capture: -10, check: -20, sac: -60 }), delay: [2200, 3800] },
  sumo: { id: 'sumo', depth: 3, timeMs: 1500, blunder: 0.04, noise: 15, margin: 40, weights: W({ pst: 0.7, pawnStorm: 1.6, space: 1.4, kingAttack: 1.4, pawnStruct: 0.3 }), bias: B({ pawnPush: 55, check: 25, capture: 10 }), delay: [500, 500] },
  queen: { id: 'queen', depth: 4, timeMs: 2600, blunder: 0, noise: 5, margin: 10, weights: W({ queenAct: 1.6, kingAttack: 1 }), bias: B({ check: 35, queenMove: 30, capture: 10 }), delay: [1200, 1600] },
  mirror: { id: 'mirror', depth: 4, timeMs: 3200, blunder: 0, noise: 0, margin: 35, weights: W({ queenAct: 1, kingAttack: 0.8 }), bias: B({}), delay: [900, 2500] },
}

export const BOT_IDS: BotId[] = STORY.map((s) => s.id)

export const ACCENT_BOT: BotId = 'queen'
