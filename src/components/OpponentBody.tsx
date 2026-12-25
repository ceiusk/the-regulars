import { useEffect } from 'react'
import type { BotId } from '../data/story'

export type BodyMood = 'focused' | 'pleased' | 'smug' | 'annoyed' | 'pressured' | 'shocked' | 'grudge' | 'closed'
export const BODY_MOODS: BodyMood[] = ['focused', 'pleased', 'smug', 'annoyed', 'pressured', 'shocked', 'grudge', 'closed']
export type Lean = 'in' | 'mid' | 'back' | 'deep'
const src = (id: BotId, m: BodyMood) => `${import.meta.env.BASE_URL}assets/regulars/${id}/${m}.webp`

/** Fetch and decode all eight moods of one regular, so a mood change later is a plain swap. */
export function preloadBody(id: BotId): Promise<void> {
  return Promise.all(BODY_MOODS.map((m) => { const im = new Image(); im.decoding = 'sync'; im.src = src(id, m); return (im.decode ? im.decode() : Promise.resolve()).catch(() => undefined) })).then(() => undefined)
}

/** The opponent's own art: all eight moods stacked, one visible, hard cut. Sits on the bottom edge of its box (the table edge), hands out of frame. */
export function OpponentBody({ id, mood, lean, laugh }: { id: BotId; mood: BodyMood; lean: Lean; laugh?: boolean }) {
  useEffect(() => { void preloadBody(id) }, [id])
  return (
    <div className={`obody lean-${lean}${laugh ? ' laugh' : ''}`} data-bot={id}>
      <div className="obody-in">
        {BODY_MOODS.map((m) => <img key={m} src={src(id, m)} alt="" draggable={false} decoding="sync" style={{ opacity: m === mood ? 1 : 0 }} />)}
      </div>
    </div>
  )
}
