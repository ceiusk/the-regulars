import type { Spoken } from '../game/types'

interface Props {
  line: Spoken
  /** which side of the lane the tail points to */
  side: 'left' | 'right'
  className?: string
  style?: React.CSSProperties
}

/** Rectangular ink-bordered bubble for opponents, cloud thought bubble for the player's inner voice, small bubble for pieces. */
export function DialogueBubble({ line, side, className = '', style }: Props) {
  if (line.voice === 'player') {
    return (
      <div className={`bubble thought ${side} ${className}`} style={style}>
        <span>{line.text}</span>
        <i className="t1" /><i className="t2" />
      </div>
    )
  }
  if (line.voice === 'piece') {
    return (
      <div className={`bubble piece-b ${side} ${className}`} style={style}>
        <span>{line.text}</span>
        <i className="tail" />
      </div>
    )
  }
  return (
    <div className={`bubble speech ${line.voice === 'system' ? 'system' : ''} ${side} ${className}`} style={style}>
      <span>{line.text}</span>
      <i className="tail" />
    </div>
  )
}
