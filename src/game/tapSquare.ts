export interface SqBox { sq: string; minX: number; maxX: number; minY: number; maxY: number } // a square's on-screen box, px

const MIN_SIDE = 44 // effective touch size, px: far-row squares are thin in perspective

/** Each square takes taps 25% beyond each side, and at least 44 px across. Among squares that claim the tap, a legal target wins; otherwise the nearest centre. */
export function pickSquare(boxes: SqBox[], x: number, y: number, targets?: Set<string>, onlyTargets = false): string | null {
  let best: string | null = null, bd = Infinity, bestT: string | null = null, bdT = Infinity
  for (const b of boxes) {
    const w = b.maxX - b.minX, h = b.maxY - b.minY
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2
    if (Math.abs(x - cx) > Math.max(w * 0.75, MIN_SIDE / 2) || Math.abs(y - cy) > Math.max(h * 0.75, MIN_SIDE / 2)) continue
    const d = (x - cx) ** 2 + (y - cy) ** 2
    if (targets?.has(b.sq)) { if (d < bdT) { bdT = d; bestT = b.sq } }
    else if (d < bd) { bd = d; best = b.sq }
  }
  return bestT ?? (onlyTargets ? null : best)
}
