import { useMemo, useState } from 'react'
import { STORY, MIRROR_LOCKED_TEXT, STAMP_TEXT, stickyNote } from '../data/story'
import type { BotId } from '../data/story'
import { getFlags, getStamps, getInternNoteOverride, getMirrorEndingSeen } from '../game/storage'
import { Portrait } from '../components/OpponentPortrait'
import type { ColorPref, Mode } from '../game/types'

interface Props {
  mode: Mode
  color: ColorPref
  onMode: (m: Mode) => void
  onColor: (c: ColorPref) => void
  onPlay: (id: BotId) => void
  onScorebook: () => void
  onSettings: () => void
}

// [columns of 12, height px, corner the sticky note hangs off]
const LAYOUT: Record<BotId, [number, number, 'br' | 'bl' | 'tr']> = {
  intern: [7, 118, 'br'], gremlin: [5, 118, 'bl'], accountant: [5, 118, 'br'], monk: [7, 118, 'br'],
  sumo: [12, 132, 'br'], queen: [12, 172, 'br'], mirror: [12, 96, 'br'],
}

export function OpponentSelect({ mode, color, onMode, onColor, onPlay, onScorebook, onSettings }: Props) {
  const flags = useMemo(() => getFlags(), [])
  const stamps = useMemo(() => getStamps(), [])
  const override = getInternNoteOverride()
  const ending = getMirrorEndingSeen()
  const [sheet, setSheet] = useState<BotId | null>(null)
  const [shake, setShake] = useState(0)
  const mirrorLocked = !flags.queen.beaten
  const sheetStory = STORY.find((s) => s.id === sheet)

  return (
    <div className="select-wrap">
      <div className="screen select">
        <header className="s-head">
          <div className="s-title"><small>CH.0</small><h1>THE REGULARS</h1>{ending && <span className="yuo">YUO</span>}</div>
          <div className="s-toggles">
            <div className="seg" role="group" aria-label="color">
              <button className={color === 'w' ? 'on' : ''} onClick={() => onColor('w')}>WHITE</button>
              <button className={color === 'b' ? 'on' : ''} onClick={() => onColor('b')}>BLACK</button>
              <button className={color === 'random' ? 'on' : ''} onClick={() => onColor('random')}>RANDOM</button>
            </div>
          </div>
        </header>

        <div className="mpage">
          {STORY.map((s) => {
            const [span, h, corner] = LAYOUT[s.id]
            const locked = s.id === 'mirror' && mirrorLocked
            const beaten = flags[s.id].beaten
            const stamped = !!stamps[s.id]
            let note = s.id === 'intern' && override ? override : stickyNote(s.id, beaten, ending)
            if (locked) note = MIRROR_LOCKED_TEXT
            const plant = s.id === 'monk' && beaten
            const start = () => {
              if (locked) { setShake((n) => n + 1); return }
              onPlay(s.id)
            }
            return (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={`${s.name} ${s.rating}${locked ? ' locked' : ''}`}
                className={`mp ${s.id}${locked ? ' locked' : ''}${locked && shake ? ' shake' : ''}`}
                style={{ gridColumn: `span ${span}`, height: h }}
                onClick={start}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') start() }}
                onAnimationEnd={() => locked && setShake(0)}
               
              >
                <div className="art"><Portrait id={s.id} locked={locked} /></div>
                <button
                  className={'stampc' + (stamped ? ' got' : '')}
                  aria-label={`${s.name} stamp`}
                  onClick={(e) => { e.stopPropagation(); setSheet(s.id) }}
                >
                  {stamped && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5L8.5 15L16 5" fill="none" stroke="#fff" strokeWidth="3" /></svg>}
                </button>
                <span className="rate">{s.rating}</span>
                <div className="nameblock">
                  <b className="nm">{s.name.toUpperCase()}</b>
                  <span className="sub">{s.chapter.toLowerCase()}{s.subtitle ? ` · ${s.subtitle}` : ''}</span>
                </div>
                {(note || plant) && (
                  <span className={`tape ${corner}`}>
                    {plant ? <svg viewBox="0 0 40 40" className="plant" aria-hidden="true"><path d="M20 38V22M20 24Q10 22 8 12Q18 12 20 24M20 24Q30 22 32 12Q22 12 20 24" fill="none" stroke="#111" strokeWidth="2" /><path d="M13 38H27L25 31H15Z" fill="#111" /></svg> : note}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        <footer className="s-foot">
          <button onClick={onScorebook}>SCOREBOOK</button>
          <button onClick={onSettings}>SETTINGS</button>
        </footer>
      </div>

      {sheetStory && (
        <div className="sheet-back" onClick={() => setSheet(null)}>
          <div className="sheet-bottom" onClick={(e) => e.stopPropagation()}>
            <small>{sheetStory.name.toUpperCase()} · STAMP {stamps[sheetStory.id] ? 'EARNED' : 'NOT YET'}</small>
            <p>{STAMP_TEXT[sheetStory.id]}</p>
            <button onClick={() => setSheet(null)}>CLOSE</button>
          </div>
        </div>
      )}
    </div>
  )
}
