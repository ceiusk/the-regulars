import { useEffect, useRef } from 'react'
import data from './cafeLayers.json'

const BASE = import.meta.env.BASE_URL
const { w: IW, h: IH, layers } = data as { w: number; h: number; layers: { name: string; x: number; y: number; w: number; h: number; kind: 'tree' | 'leaf' | 'sign'; pivot: number[] }[] }
const pc = (v: number, of: number) => `${(v / of) * 100}%`
const DOOR = [700, 1250] // the push-in aims here
// warm light, only at the two lamps and softly behind the glass
const GLOWS = [{ x: 667, y: 735, r: 190, a: .5 }, { x: 252, y: 368, r: 140, a: .42 }]
const GLASS = ['160,885 512,838 512,1690 160,1575', '615,830 805,800 805,1735 620,1715', '830,780 892,775 892,1760 830,1745']
// two of the picture's own leaves drift down the left edge, outside the glass
const FALL = [{ img: 'leaf0', x: 20, dur: 21, off: 3 }, { img: 'leaf1', x: 70, dur: 27, off: 15 }]
const clock = () => { const t = (window as unknown as { __cafeT?: number }).__cafeT; return t ?? performance.now() / 1000 }

export function CafeScene({ enterRef }: { enterRef?: React.MutableRefObject<(() => Promise<void>) | null> }) {
  const art = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = art.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const el = (n: string) => root.querySelector<HTMLElement>(`[data-n="${n}"]`)!
    const wipe = root.parentElement!.querySelector<HTMLElement>('.cafe-wipe')!
    const gl = [...root.querySelectorAll<HTMLElement>('.cafe-glow')]
    const fall = FALL.map((f) => el(`fall-${f.img}`))
    let raf = 0, last = -1, zs = -1, zres: (() => void) | null = null
    const t0 = clock()
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const now = clock(), t = now - t0 + 4.8
      if (!(window as unknown as { __cafeT?: number }).__cafeT && now - last < 1 / 31) return // ~30fps is enough for slow wind
      last = now
      // gusts pass through with lulls between them
      const G = .15 + .85 * Math.pow(Math.max(0, Math.sin(t * 1.05)), 1.2)
      layers.forEach((l, i) => {
        const n = el(l.name), ph = i * 1.7
        let tf = ''
        if (l.kind === 'tree') {
          const s = Math.sin(t * 1.5 + ph) * G + .35 * Math.sin(t * 3.1 + ph * 2) * G
          const amp = [.042, .06, .05][i] ?? .04
          tf = `rotate(${(s * amp * 57.3).toFixed(3)}deg) translate(${(Math.sin(t * 4.3 + ph) * 2.2 * G).toFixed(2)}px, ${(Math.sin(t * 3.7 + ph) * 1.5 * G).toFixed(2)}px)`
        } else if (l.kind === 'leaf') {
          const s = Math.sin(t * 1.6 + ph) * Math.sin(t * .53 + ph * 2)
          tf = `rotate(${(s * 14 * (.4 + .6 * G)).toFixed(2)}deg) translate(${(s * 5).toFixed(2)}px, ${(Math.sin(t * 1.1 + ph) * 2.5).toFixed(2)}px)`
        } else tf = `rotate(${(Math.sin(t * 1.3 + 1) * 1.7 * (.35 + .65 * G) + Math.sin(t * 3.1) * .4).toFixed(3)}deg)`
        n.style.transform = tf
      })
      gl.forEach((g, i) => { g.style.opacity = String(.88 + .12 * Math.sin(t * .8 + i * 2)) })
      FALL.forEach((f, i) => {
        const k = ((t + f.off) % f.dur) / f.dur
        const fl = layers.find((l) => l.name === f.img)!
        const x = f.x + Math.sin(k * 14 + i) * 18 + k * 30, y = -40 + k * 1750
        fall[i].style.transform = `translate(${(x / fl.w) * 100}%, ${(y / fl.h) * 100}%) rotate(${k * 480 + i * 40}deg) scale(.7)`
        fall[i].style.opacity = String(Math.min(1, k * 12, (1 - k) * 12) * .95)
      })
      if (zs >= 0) {
        const k = Math.min(1, (now - zs) / 1.0)
        root.style.transform = `scale(${1 + 1.7 * k * k * k})`
        wipe.style.opacity = String(Math.max(0, (k - .65) / .35))
        if (k >= 1 && zres) { const r = zres; zres = null; r() }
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
          <img key={l.name} data-n={l.name} className="cafe-lay" src={`${BASE}assets/menu/layers/${l.name}.png`} alt="" draggable={false}
            style={{ left: pc(l.x, IW), top: pc(l.y, IH), width: pc(l.w, IW), transformOrigin: `${pc(l.pivot[0] - l.x, l.w)} ${pc(l.pivot[1] - l.y, l.h)}` }} />
        ))}
        <svg className="cafe-glass" viewBox={`0 0 ${IW} ${IH}`} aria-hidden>{GLASS.map((p) => <polygon key={p} points={p} />)}</svg>
        {GLOWS.map((g, i) => <i key={i} className="cafe-glow" style={{ left: pc(g.x - g.r, IW), top: pc(g.y - g.r, IH), width: pc(g.r * 2, IW), aspectRatio: '1', ['--a' as string]: g.a }} />)}
        {FALL.map((f) => <img key={f.img} data-n={`fall-${f.img}`} className="cafe-fall" style={{ width: pc(layers.find((l) => l.name === f.img)!.w, IW) }} src={`${BASE}assets/menu/layers/${f.img}.png`} alt="" />)}
      </div>
      <div className="cafe-wipe" />
    </div>
  )
}
