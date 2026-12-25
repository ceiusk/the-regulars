import type { CSSProperties } from 'react'
import type { Chess } from 'chess.js'
import { Piece } from './Piece'
import { Reticle } from './Reticle'

const FILES = 'abcdefgh'

export interface BoardProps {
  board: ReturnType<Chess['board']>
  flipped: boolean
  selected?: string | null
  targets: { sq: string; capture: boolean }[]
  last?: { from: string; to: string; key: number } | null
  checkSq?: string | null
  scope?: string[]
  slashSq?: { sq: string; key: number } | null
  zoomSq?: string | null
  onSquare: (sq: string) => void
  disabled?: boolean
}

export function Board({ board, flipped, selected, targets, last, checkSq, scope, slashSq, zoomSq, onSquare, disabled }: BoardProps) {
  const cells = []
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const file = flipped ? 7 - j : j
      const rankIdx = flipped ? i : 7 - i // 0..7 => rank 1..8
      const sq = FILES[file] + (rankIdx + 1)
      const p = board[7 - rankIdx][file]
      const dark = (file + rankIdx) % 2 === 0
      const tgt = targets.find((t) => t.sq === sq)
      const isLast = last && (last.from === sq || last.to === sq)
      const cls = ['sq', dark ? 'dark' : 'light', isLast ? 'last' : '', selected === sq ? 'sel' : '', checkSq === sq ? 'check' : ''].join(' ')
      let slideStyle: CSSProperties | undefined
      let slideKey = ''
      if (last && last.to === sq && p) {
        const ff = FILES.indexOf(last.from[0]), fr = Number(last.from[1]) - 1
        const dx = (flipped ? -1 : 1) * (ff - file) * 100
        const dy = (flipped ? 1 : -1) * (fr - rankIdx) * 100
        slideStyle = { ['--dx' as string]: `${dx}%`, ['--dy' as string]: `${dy}%` } as CSSProperties
        slideKey = `-${last.key}`
      }
      cells.push(
        <div key={sq} className={cls} data-sq={sq} onClick={() => !disabled && onSquare(sq)} role="button" aria-label={sq}>
          {j === 0 && <span className="coord rank">{rankIdx + 1}</span>}
          {i === 7 && <span className="coord file">{FILES[file]}</span>}
          {p && (
            <span key={sq + p.type + p.color + slideKey} className={'pc' + (slideStyle ? ' slide' : '')} style={slideStyle}>
              <Piece t={p.type} white={p.color === 'w'} />
            </span>
          )}
          {scope?.includes(sq) && <svg className="scopemark" viewBox="-1 -1 2 2" aria-hidden="true"><Reticle /></svg>}
          {tgt && !tgt.capture && <span className="dot" />}
          {tgt && tgt.capture && <span className="brackets"><i /><i /><i /><i /></span>}
          {slashSq && slashSq.sq === sq && (
            <svg key={slashSq.key} className="slashmark" viewBox="0 0 100 100" aria-hidden="true">
              <line x1="4" y1="96" x2="96" y2="4" stroke="#111" strokeWidth="11" />
              <line x1="4" y1="96" x2="96" y2="4" stroke="#fff" strokeWidth="6" />
            </svg>
          )}
        </div>,
      )
    }
  }
  let zoom: CSSProperties | undefined
  if (zoomSq) {
    const f = FILES.indexOf(zoomSq[0]), r = Number(zoomSq[1]) - 1
    const col = flipped ? 7 - f : f
    const row = flipped ? r : 7 - r
    zoom = { transformOrigin: `${(col + 0.5) * 12.5}% ${(row + 0.5) * 12.5}%`, transform: 'scale(1.7)' }
  }
  return (
    <div className="board-tilt">
      <div className="board" style={zoom}>{cells}</div>
    </div>
  )
}

/** Static final-position thumbnail. */
export function MiniBoard({ fen, flipped, className }: { fen: string; flipped?: boolean; className?: string }) {
  const rows = fen.split(' ')[0].split('/')
  const grid: ({ t: string; w: boolean } | null)[][] = rows.map((row) => {
    const out: ({ t: string; w: boolean } | null)[] = []
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push(null)
      else out.push({ t: ch.toLowerCase(), w: ch === ch.toUpperCase() })
    }
    return out
  })
  const cells = []
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const r = flipped ? 7 - i : i
    const c = flipped ? 7 - j : j
    const p = grid[r]?.[c]
    cells.push(
      <div key={i * 8 + j} className={'msq ' + ((r + c) % 2 === 0 ? 'light' : 'dark')}>
        {p && <Piece t={p.t as 'p'} white={p.w} />}
      </div>,
    )
  }
  return <div className={'miniboard ' + (className ?? '')}>{cells}</div>
}
