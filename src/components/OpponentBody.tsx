import { useEffect } from 'react'
import type { BotId } from '../data/story'

export type BodyMood = 'focused' | 'pleased' | 'smug' | 'annoyed' | 'pressured' | 'shocked' | 'grudge' | 'closed'
export const BODY_MOODS: BodyMood[] = ['focused', 'pleased', 'smug', 'annoyed', 'pressured', 'shocked', 'grudge', 'closed']
/** The one-off "just refused a draw" frame each regular has besides the plain grudge (Monk has none). */
export const SPECIAL: Partial<Record<BotId, string>> = { intern: 'grudge_point', gremlin: 'grudge_point', accountant: 'grudge_dark', sumo: 'grudge_slam', queen: 'grudge_stare', mirror: 'grudge_anger' }
export type Lean = 'in' | 'mid' | 'back' | 'deep'
const src = (id: BotId, m: string) => `${import.meta.env.BASE_URL}assets/regulars/${id}/${m}.webp`
const frames = (id: BotId): string[] => (SPECIAL[id] ? [...BODY_MOODS, SPECIAL[id]!] : [...BODY_MOODS])

/** Fetch and decode all eight moods of one regular, so a mood change later is a plain swap. */
export function preloadBody(id: BotId): Promise<void> {
  return Promise.all(frames(id).map((m) => { const im = new Image(); im.decoding = 'sync'; im.src = src(id, m); return (im.decode ? im.decode() : Promise.resolve()).catch(() => undefined) })).then(() => undefined)
}

/** The opponent's own art: all eight moods stacked, one visible, hard cut. Sits on the bottom edge of its box (the table edge), hands out of frame. */
export function OpponentBody({ id, mood, lean, laugh }: { id: BotId; mood: BodyMood | 'special'; lean: Lean; laugh?: boolean }) {
  useEffect(() => { void preloadBody(id) }, [id])
  return (
    <div className={`obody lean-${lean}${laugh ? ' laugh' : ''}${mood === 'special' ? ' bright' : ''}`} data-bot={id}>
      <div className="obody-in">
        {frames(id).map((m) => <img key={m} src={src(id, m)} alt="" draggable={false} decoding="sync" style={{ opacity: m === (mood === 'special' ? SPECIAL[id] ?? (id === 'monk' ? 'focused' : 'grudge') : mood) ? 1 : 0 }} />)}
      </div>
    </div>
  )
}
