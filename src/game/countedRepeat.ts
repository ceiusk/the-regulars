// Pure helpers for the "counted repeat" trigger (Queen 64 / Accountant 64 / Mirror 63):
// a player moving the same individual piece for the 3rd time within any rolling 10 player moves.

/** Returns true if the piece at `index` is appearing for the 3rd+ time within the rolling window ending at `index`. */
export function isThirdInWindow(ids: string[], index: number, windowSize = 10): boolean {
  if (index < 0 || index >= ids.length) return false
  const start = Math.max(0, index - windowSize + 1)
  const slice = ids.slice(start, index + 1)
  const target = ids[index]
  let count = 0
  for (const id of slice) if (id === target) count++
  return count >= 3
}

/** Returns true if spreading the same piece's 3 moves outside the window never reaches 3 in-window. */
export function spreadOutsideWindowDoesNotFire(windowSize = 10): boolean {
  // 3 moves of same piece separated by >= windowSize other moves
  const ids: string[] = []
  for (let i = 0; i < windowSize + 2; i++) ids.push('a')
  // make only 3 'x' far apart
  const arr = new Array(windowSize + 4).fill('o')
  arr[0] = 'x'
  arr[windowSize] = 'x'
  arr[windowSize + 3] = 'x'
  // check the last position
  return !isThirdInWindow(arr, arr.length - 1, windowSize)
}
