import { useEffect, useState } from 'react'
import type { BotId } from '../data/story'

export type Mood = 'calm' | 'gloat' | 'shock' | 'hurt'
const BASE = import.meta.env.BASE_URL

/** The user's art, two frames per regular. Mood only changes which frame shows and how it moves (zoom, shake, tint). */
export function BotFace({ id, mood, nonce, className }: { id: BotId; mood: Mood; nonce: number; className?: string }) {
  const [live, setLive] = useState<Mood>('calm')
  useEffect(() => {
    if (mood === 'calm') { setLive('calm'); return }
    setLive(mood)
    const t = setTimeout(() => setLive('calm'), 2400)
    return () => clearTimeout(t)
  }, [mood, nonce])
  const picked = live !== 'calm'
  return (
    <div className={`botface ${live} ${className ?? ''}`} data-bot={id}>
      <img src={`${BASE}assets/panels/${id}-idle.jpg`} alt="" draggable={false} style={{ opacity: picked ? 0 : 1 }} />
      <img src={`${BASE}assets/panels/${id}-picked.jpg`} alt="" draggable={false} style={{ opacity: picked ? 1 : 0 }} />
    </div>
  )
}
