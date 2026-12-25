import type { BodyMood } from '../components/OpponentBody'

// Opponent's evaluation, in pawns from the opponent's side. Levels: 0 deep trouble, 1 behind, 2 level, 3 ahead, 4 winning.
const T = [-2.5, -0.8, 0.8, 2.5]
const HYS = 0.4 // dead band around each threshold, so a mood does not flicker when the eval hovers on a line
export type Level = 0 | 1 | 2 | 3 | 4

export const nextLevel = (lv: Level, e: number): Level => {
  let l = lv
  while (l < 4 && e > T[l] + HYS / 2) l++
  while (l > 0 && e < T[l - 1] - HYS / 2) l--
  return l as Level
}

const HARSH: BodyMood[] = ['smug', 'pleased', 'focused', 'annoyed', 'pressured']

/** Face for the evaluation level. A grudge shows one step harsher than the position justifies, and past 60 it is the grudge face itself. */
export const moodOf = (lv: Level, tension: number, grudge: number): BodyMood => {
  const base: BodyMood = lv === 4 ? 'smug' : lv === 3 ? 'pleased' : lv === 2 ? 'focused' : lv === 1 ? (tension >= 0.5 ? 'pressured' : 'annoyed') : 'pressured'
  if (grudge >= 60) return 'grudge'
  return grudge >= 25 ? HARSH[Math.min(4, HARSH.indexOf(base) + 1)] : base
}

/** Smoothed eval update: half the new reading each move. */
export const smooth = (prev: number | null, e: number) => (prev == null ? e : prev + 0.5 * (e - prev))
