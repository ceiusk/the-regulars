// All sound is synthesized with WebAudio. No audio files.
let ctx: AudioContext | null = null
let soundOn = true
let hapticsOn = true
export const configureFeedback = (sound: boolean, haptics: boolean) => { soundOn = sound; hapticsOn = haptics }

function ac(): AudioContext | null {
  if (!soundOn) return null
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}
export const unlockAudio = () => { void ac() }

function noiseBuf(a: AudioContext, dur: number): AudioBuffer {
  const b = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}
function tone(a: AudioContext, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', at = 0) {
  const t = a.currentTime + at
  const o = a.createOscillator(); const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t); o.stop(t + dur + 0.02)
}
function noise(a: AudioContext, dur: number, gain: number, f0: number, f1: number, q = 1, at = 0, type: BiquadFilterType = 'bandpass') {
  const t = a.currentTime + at
  const s = a.createBufferSource(); s.buffer = noiseBuf(a, dur)
  const f = a.createBiquadFilter(); f.type = type
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); f.Q.value = q
  const g = a.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(a.destination)
  s.start(t)
}

export const sfx = {
  thock() { const a = ac(); if (!a) return; tone(a, 220, 90, 0.09, 0.35, 'triangle'); noise(a, 0.03, 0.12, 1800, 900, 1) },
  slash() { const a = ac(); if (!a) return; noise(a, 0.22, 0.4, 5000, 600, 0.8); tone(a, 180, 70, 0.12, 0.25, 'triangle') },
  checkDrum() { const a = ac(); if (!a) return; tone(a, 110, 45, 0.45, 0.6, 'sine'); tone(a, 80, 40, 0.5, 0.35, 'sine', 0.16) },
  mateDon() { const a = ac(); if (!a) return; tone(a, 70, 28, 1.6, 0.9, 'sine'); tone(a, 140, 50, 0.8, 0.4, 'triangle'); noise(a, 0.5, 0.3, 600, 80, 0.6) },
  tick() { const a = ac(); if (!a) return; tone(a, 1500, 1100, 0.025, 0.12, 'square') },
  heartbeat() { const a = ac(); if (!a) return; tone(a, 70, 45, 0.12, 0.35); tone(a, 60, 40, 0.14, 0.28, 'sine', 0.14) },
  pageTurn() { const a = ac(); if (!a) return; noise(a, 0.28, 0.25, 800, 4000, 0.6, 0, 'highpass'); noise(a, 0.12, 0.2, 3000, 1000, 0.7, 0.2) },
  printer() { const a = ac(); if (!a) return; for (let i = 0; i < 9; i++) { tone(a, 330 + (i % 2) * 40, 300, 0.07, 0.07, 'square', i * 0.11); noise(a, 0.06, 0.1, 2400, 1800, 2, i * 0.11) } },
  shatter() { const a = ac(); if (!a) return; noise(a, 0.5, 0.4, 7000, 1200, 0.7, 0, 'highpass'); tone(a, 900, 200, 0.25, 0.2, 'sawtooth') },
}

export function haptic(pattern: number | number[]) {
  if (!hapticsOn) return
  try { navigator.vibrate?.(pattern) } catch { /* unsupported */ }
}
