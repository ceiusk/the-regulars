import { useEffect, useRef, useState } from 'react'
import type { BotId } from '../data/story'

export type Mood = 'calm' | 'gloat' | 'shock' | 'hurt'
const BASE = import.meta.env.BASE_URL

// where the eyes sit in each frame (fraction of image height) and image height / width, measured from the art
export const ART: Record<BotId, { idle: number; picked: number; r: number }> = {
  intern: { idle: 0.51, picked: 0.43, r: 336 / 202 },
  gremlin: { idle: 0.42, picked: 0.46, r: 335 / 206 },
  accountant: { idle: 0.39, picked: 0.35, r: 336 / 218 },
  monk: { idle: 0.27, picked: 0.26, r: 313 / 225 },
  sumo: { idle: 0.27, picked: 0.27, r: 313 / 431 },
  queen: { idle: 0.36, picked: 0.29, r: 308 / 417 },
  mirror: { idle: 0.4, picked: 0.4, r: 300 / 230 },
}

// HD frames (public/assets/panels/hd): eye line (fraction of height) and height / width per frame
type F = { e: number; r: number }
const HD: Record<BotId, { idle: F; picked: F }> = {
  intern: { idle: { e: 0.512, r: 1509 / 900 }, picked: { e: 0.43, r: 1221 / 732 } },
  gremlin: { idle: { e: 0.47, r: 1509 / 936 }, picked: { e: 0.42, r: 1221 / 756 } },
  accountant: { idle: { e: 0.435, r: 1509 / 1017 }, picked: { e: 0.357, r: 1221 / 822 } },
  monk: { idle: { e: 0.3, r: 1389 / 1185 }, picked: { e: 0.287, r: 1128 / 963 } },
  sumo: { idle: { e: 0.27, r: 1389 / 1734 }, picked: { e: 0.24, r: 1128 / 1407 } },
  queen: { idle: { e: 0.396, r: 1476 / 1848 }, picked: { e: 0.254, r: 1194 / 1497 } },
  mirror: { idle: { e: 0.38, r: 1476 / 1068 }, picked: { e: 0.346, r: 1194 / 864 } },
}

/** object-position y (%) that puts the eyes a little above the middle of a box with the given width/height ratio */
export const posY = (e: number, r: number, box: number, at = 0.46) => {
  const H = r, B = 1 / box // image height and box height, in units of box width
  return H <= B ? 50 : Math.max(0, Math.min(100, ((e * H - at * B) / (H - B)) * 100))
}

/** The user's art, two frames per regular. Mood only changes which frame shows and how it moves (zoom, shake, tint). */
export function BotFace({ id, mood, nonce, className, at }: { id: BotId; mood: Mood; nonce: number; className?: string; at?: number }) {
  const [live, setLive] = useState<Mood>('calm')
  const [box, setBox] = useState(1.7)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const m = () => el.clientHeight && setBox(el.clientWidth / el.clientHeight)
    m()
    const ro = new ResizeObserver(m)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (mood === 'calm') { setLive('calm'); return }
    setLive(mood)
    const t = setTimeout(() => setLive('calm'), 2400)
    return () => clearTimeout(t)
  }, [mood, nonce])
  const picked = live !== 'calm'
  const a = HD[id]
  return (
    <div ref={ref} className={`botface ${live} ${className ?? ''}`} data-bot={id}>
      <img src={`${BASE}assets/panels/hd/${id}-idle.webp`} alt="" draggable={false} style={{ opacity: picked ? 0 : 1, objectPosition: `50% ${posY(a.idle.e, a.idle.r, box, at)}%` }} />
      <img src={`${BASE}assets/panels/hd/${id}-picked.webp`} alt="" draggable={false} style={{ opacity: picked ? 1 : 0, objectPosition: `50% ${posY(a.picked.e, a.picked.r, box, at)}%` }} />
    </div>
  )
}

/** The whole sitter, face to chest, in one picture that runs from the top of the opponent panel down behind the far edge of the board.
 *  `h` is the height in px of the area it fills; the eye line lands at `eye` px from the top. */
export function BotSeat({ id, mood, nonce, h = 278, eye = 96 }: { id: BotId; mood: Mood; nonce: number; h?: number; eye?: number }) {
  const [live, setLive] = useState<Mood>('calm')
  const [w, setW] = useState(390)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const m = () => el.clientWidth && setW(el.clientWidth)
    m()
    const ro = new ResizeObserver(m)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (mood === 'calm') { setLive('calm'); return }
    setLive(mood)
    const t = setTimeout(() => setLive('calm'), 2400)
    return () => clearTimeout(t)
  }, [mood, nonce])
  const picked = live !== 'calm'
  const a = HD[id]
  const pos = (f: F) => {
    const ih = w * f.r // image height at full width
    return { top: -Math.max(0, Math.min(ih - h, f.e * ih - eye)), height: ih }
  }
  return (
    <div ref={ref} className={`botseat ${live}`} data-bot={id} style={{ height: h }}>
      <img src={`${BASE}assets/panels/hd/${id}-idle.webp`} alt="" draggable={false} style={{ opacity: picked ? 0 : 1, ...pos(a.idle) }} />
      <img src={`${BASE}assets/panels/hd/${id}-picked.webp`} alt="" draggable={false} style={{ opacity: picked ? 1 : 0, ...pos(a.picked) }} />
    </div>
  )
}
