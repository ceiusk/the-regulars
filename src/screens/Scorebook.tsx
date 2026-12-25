import { tr } from '../i18n'
import { useState } from 'react'
import { getScorebook } from '../game/storage'
import { storyOf } from '../data/story'
import { MiniBoard } from '../components/Board'
import { Climax } from './Result'
import { shareOrDownload } from '../game/exportPage'
import { sfx } from '../game/audio'
import type { ScoreEntry } from '../game/types'

export function Scorebook({ onBack, openId }: { onBack: () => void; openId?: string }) {
  const entries = getScorebook().slice().reverse()
  const [open, setOpen] = useState<ScoreEntry | null>(entries.find((e) => e.id === openId) ?? null)
  const [msg, setMsg] = useState('')
  const [preview, setPreview] = useState('')
  const rows: [string, string | undefined][] = []
  if (open) for (let i = 0; i < open.moves.length; i += 2) rows.push([open.moves[i], open.moves[i + 1]])

  if (open) {
    const st = storyOf(open.botId)
    return (
      <div className="screen scorebook">
        <header className="bar"><button onClick={() => { sfx.pageTurn(); setOpen(null) }}>{tr(['‹ BINDER', '‹ SỔ'])}</button><b>CH.{open.chapterNo}</b></header>
        <div className="page">
          <div className="pagehead"><b>{st.name.toUpperCase()}</b> <span className={'res ' + open.result}>{open.result.toUpperCase()}</span></div>
          <Climax e={open} />
          <h2>{open.title}</h2>
          <p className="mono">{open.playstyle} · {new Date(open.date).toLocaleString()} · {open.mode === 'rapid' ? 'RAPID' : open.mode === 'nightmare' ? 'NIGHTMARE' : 'NORMAL'} · {open.openingName}</p>
          <MiniBoard fen={open.finalFen} flipped={open.color === 'b'} className="mb-big" />
          <div className="ml pageml">{rows.map(([a, b], i) => <div key={i}><i>{i + 1}.</i> {a} {b ?? ''}</div>)}</div>
          {msg && <p className="note">{msg}</p>}
      {preview && <img className="export-prev" src={preview} alt="exported page, 1080 by 1920. long-press to save" />}
          <div className="btnrow">
            <button onClick={async () => { setMsg(tr(['rendering…', 'Đang tạo ảnh…'])); try { const r = await shareOrDownload(open); setMsg(r.how === 'shared' ? tr(['shared.', 'Đã chia sẻ.']) : tr(['downloaded.', 'Đã tải về.'])); setPreview(r.url) } catch (err) { console.error(err); setMsg('export failed.') } }}>EXPORT PAGE</button>
            <button onClick={onBack}>CH.0</button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="screen scorebook">
      <header className="bar"><button onClick={onBack}>‹ CH.0</button><b>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</b></header>
      {entries.length === 0 && <p className="empty">the binder is empty. play a chapter.</p>}
      <div className="binder">
        {entries.map((e) => (
          <button key={e.id} className="sheet-card" onClick={() => { sfx.pageTurn(); setOpen(e) }}>
            <span className="holes"><i /><i /><i /></span>
            <b className="chn">CH.{e.chapterNo}</b>
            <MiniBoard fen={e.finalFen} flipped={e.color === 'b'} className="mb-card" />
            <span className="who">{storyOf(e.botId).name}</span>
            <span className={'res ' + e.result}>{e.result.toUpperCase()}</span>
            <em>{e.title}</em>
            <small>{e.playstyle} · {new Date(e.date).toLocaleDateString()}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
