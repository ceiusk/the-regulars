// Audio output and haptics live here so the game core never touches the Web Audio or Vibration APIs.
export function createAudioContext(): AudioContext | null {
  try {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    return C ? new C() : null
  } catch { return null }
}
export function vibrate(pattern: number | number[]): void {
  try { navigator.vibrate?.(pattern) } catch { /* unsupported */ }
}
