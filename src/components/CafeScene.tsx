import { useEffect, useRef } from 'react'
import data from './cafeLayers.json'

const BASE = import.meta.env.BASE_URL
const { w: IW, h: IH, layers } = data as { w: number; h: number; layers: { name: string; x: number; y: number; w: number; h: number; kind: 'tree' | 'leaf' | 'sign' | 'shade'; pivot: number[]; r?: number; air?: boolean }[] }
const pc = (v: number, of: number) => `${(v / of) * 100}%`
const DOOR = [700, 1250] // the push-in aims here
// warm light, only at the two lamps and softly behind the glass
const GLOWS = [{ x: 667, y: 735, r: 190, a: .5 }, { x: 252, y: 368, r: 140, a: .42 }]
const GLASS = ['160,885 512,838 512,1690 160,1575', '615,830 805,800 805,1735 620,1715', '830,780 892,775 892,1760 830,1745']
// the picture's own leaves drift across the pale wall; closer ones (bigger scale) fall faster
const FALL = [
  { img: 'leaf5', x: 300, sc: 1.5, dur: 15, off: 2, sw: 34 }, { img: 'leaf6', x: 520, sc: 1.1, dur: 19, off: 9, sw: 26 },
  { img: 'leaf4', x: 760, sc: 1.7, dur: 16, off: 12, sw: 40 }, { img: 'leaf5', x: 930, sc: .8, dur: 24, off: 5, sw: 22 },
  { img: 'leaf6', x: 140, sc: .9, dur: 26, off: 17, sw: 20 }, { img: 'leaf4', x: 620, sc: .7, dur: 28, off: 22, sw: 18 },
]
const GUST = 2 * Math.PI / 1.05
// leaves hanging in the air at rest: each lets go in a gust, then a new one blows in from the upper left
const AIR = layers.filter((l) => l.air).map((l, i) => ({ name: l.name, P: GUST * (3 + (i % 3)), d0: .8 + GUST * (i % 2) + i * .15 }))
const clock = () => { const t = (window as unknown as { __cafeT?: number }).__cafeT; return t ?? performance.now() / 1000 }

export function CafeScene({ enterRef }: { enterRef?: React.MutableRefObject<(() => Promise<void>) | null> }) {
  const art = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = art.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const el = (n: string) => root.querySelector<HTMLElement>(`[data-n="${n}"]`)!
    const wipe = root.parentElement!.querySelector<HTMLElement>('.cafe-wipe')!
    const gl = [...root.querySelectorAll<HTMLElement>('.cafe-glow')]
    const fall = FALL.map((f, i) => el(`fall-${i}`))
    let raf = 0, last = -1, zs = -1, zres: (() => void) | null = null
    const t0 = clock()
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const now = clock(), t = now - t0 + 4.8
      if (!(window as unknown as { __cafeT?: number }).__cafeT && now - last < 1 / 31) return // ~30fps is enough for slow wind
      last = now
      // gusts pass through with lulls between them
      const G = .15 + .85 * Math.pow(Math.max(0, Math.sin(t * 1.05)), 1.2)
      const air = new Map(AIR.map((a) => [a.name, a]))
      layers.forEach((l, i) => {
        const n = el(l.name), ph = i * 1.7
        let tf = ''
        if (l.kind === 'tree') {
          // each piece swings about the spot where it meets something fixed; neighbours are a little out of step, like a wave
          const f = l.pivot[0] * .011 + l.pivot[1] * .006 + (i % 3) * .4
          const s = Math.sin(t * 1.5 + f) * G + .35 * Math.sin(t * 3.1 + f * 2) * G
          const amp = Math.min(.15, 11 / Math.max(l.r ?? 30, 28))
          tf = `rotate(${(s * amp * 57.3).toFixed(3)}deg)`
        } else if (l.kind === 'shade') {
          tf = `translate(${(Math.sin(t * 1.5 + .6) * 5 * G + Math.sin(t * .7) * 1.5).toFixed(2)}px, ${(Math.sin(t * 1.9) * 2 * G).toFixed(2)}px)`
        } else if (l.kind === 'leaf') {
          const s = Math.sin(t * 1.6 + ph) * Math.sin(t * .53 + ph * 2)
          tf = `rotate(${(s * 14 * (.4 + .6 * G)).toFixed(2)}deg) translate(${(s * 5).toFixed(2)}px, ${(Math.sin(t * 1.1 + ph) * 2.5).toFixed(2)}px)`
          const a = air.get(l.name)
          if (a) {
            // 0..3s a new leaf arrives, then hangs, then leaves on a gust over the last 6s of the cycle
            const c = ((t + a.d0) % a.P)
            const u = c < 3 ? -.55 * Math.pow(1 - c / 3, 2) : c > a.P - 6 ? Math.pow((c - (a.P - 6)) / 6, 1.8) : 0
            const fade = c < 3 ? Math.min(1, c / 1.2) : c > a.P - 6 ? Math.max(0, 1 - Math.max(0, (c - (a.P - 6) - 3.5) / 2.5)) : 1
            tf = `translate(${(u * 520).toFixed(1)}px, ${(u * 330 + Math.sin(u * 11) * 14).toFixed(1)}px) rotate(${(u * 300).toFixed(1)}deg) ` + tf
            n.style.opacity = String(fade)
          }
        } else tf = `rotate(${(Math.sin(t * 1.3 + 1) * 1.7 * (.35 + .65 * G) + Math.sin(t * 3.1) * .4).toFixed(3)}deg)`
        n.style.transform = tf
      })
      gl.forEach((g, i) => { g.style.opacity = String(.88 + .12 * Math.sin(t * .8 + i * 2)) })
      FALL.forEach((f, i) => {
        const k = ((t + f.off) % f.dur) / f.dur
        const fl = layers.find((l) => l.name === f.img)!
        const x = f.x + Math.sin(k * 11 + i * 2) * f.sw + k * 60 * f.sc, y = -60 + k * 2000
        fall[i].style.transform = `translate(${(x / fl.w) * 100}%, ${(y / fl.h) * 100}%) rotate(${k * 420 + i * 40}deg) scale(${f.sc})`
        fall[i].style.opacity = String(Math.min(1, k * 14, (1 - k) * 14) * .95)
      })
      if (zs >= 0) {
        const k = Math.min(1, (now - zs) / 1.0)
        root.style.transform = `scale(${1 + 1.7 * k * k * k})`
        wipe.style.opacity = String(Math.max(0, (k - .65) / .35))
        if (k >= .6 && zres) { const r = zres; zres = null; r() }
      }
    }
    if (enterRef) enterRef.current = () => new Promise<void>((res) => { if (still) { res(); return } zs = clock(); zres = res })
    if (!still) frame() // reduced motion: layers stay at rest, which is the picture exactly
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(frame) }
    document.addEventListener('visibilitychange', vis)
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis) }
  }, [enterRef])

  return (
    <div className="cafe">
      <div className="cafe-art" ref={art} style={{ transformOrigin: `${pc(DOOR[0], IW)} ${pc(DOOR[1], IH)}` }}>
        <img className="cafe-base" src={`${BASE}assets/menu/base.webp`} alt="" draggable={false} />
        {layers.map((l) => (
          <img key={l.name} data-n={l.name} className={`cafe-lay ${l.kind}`} src={`${BASE}assets/menu/layers/${l.name}.png`} alt="" draggable={false}
            style={{ left: pc(l.x, IW), top: pc(l.y, IH), width: pc(l.w, IW), transformOrigin: `${pc(l.pivot[0] - l.x, l.w)} ${pc(l.pivot[1] - l.y, l.h)}` }} />
        ))}
        <svg className="cafe-glass" viewBox={`0 0 ${IW} ${IH}`} aria-hidden>{GLASS.map((p) => <polygon key={p} points={p} />)}</svg>
        {GLOWS.map((g, i) => <i key={i} className="cafe-glow" style={{ left: pc(g.x - g.r, IW), top: pc(g.y - g.r, IH), width: pc(g.r * 2, IW), aspectRatio: '1', ['--a' as string]: g.a }} />)}
        {FALL.map((f, i) => <img key={i} data-n={`fall-${i}`} className="cafe-fall" style={{ width: pc(layers.find((l) => l.name === f.img)!.w, IW) }} src={`${BASE}assets/menu/layers/${f.img}.png`} alt="" />)}
      </div>
      <div className="cafe-wipe" />
    </div>
  )
}
