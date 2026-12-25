import { useEffect, useState } from 'react'
import type { ScoreEntry } from '../game/types'
import { tr } from '../i18n'
import { viLine } from '../data/vi'
import { storyOf, MIRROR_ENDING } from '../data/story'
import { BOT_LINES } from '../data/dialogue'
import { Silhouette, PAPER, INK } from '../components/Piece'
import { SpeedLines } from '../components/PanelCut'
import { DialogueBubble } from '../components/DialogueBubble'
import { MiniBoard } from '../components/Board'
import { shareOrDownload } from '../game/exportPage'
import { sfx } from '../game/audio'
import { STAMP_TEXT } from '../data/story'

export function Climax({ e }: { e: ScoreEntry }) {
  const comp = e.comp ?? [{ t: 'k' as const, atk: true, x: 38, y: 58, s: 56, r: -5 }, { t: 'k' as const, atk: false, x: 76, y: 38, s: 32, r: 8 }]
  return (
    <div className="climax">
      <SpeedLines seed={e.chapterNo + 3} color="#2b2b2b" count={50} inner={10} />
      <div className="comp">
        {comp.map((c, i) => (
          <div key={i} className="cp" style={{ left: `${c.x}%`, top: `${c.y}%`, width: `${c.s}%`, transform: `translate(-50%,-50%) rotate(${c.r}deg)` }}>
            <Silhouette t={c.t} fill={c.atk ? PAPER : c.t === 'k' ? '#d92323' : INK} stroke={PAPER} face={c.atk ? INK : PAPER} w={400} />
          </div>
        ))}
      </div>
      <b className="sfx s3" style={{ transform: 'rotate(-4deg)' }}>{e.sfx}</b>
      <div className="sub3">{e.mateName ?? (e.flag ? 'FLAG FALL' : e.reason.toUpperCase())}</div>
    </div>
  )
}

interface Props {
  entry: ScoreEntry
  onRematch: () => void
  onScorebook: () => void
  onSelect: () => void
}

export function Result({ entry: e, onRematch, onScorebook, onSelect }: Props) {
  const story = storyOf(e.botId)
  const [msg, setMsg] = useState('')
  const [preview, setPreview] = useState('')
  const [step, setStep] = useState(0) // mirror ending progress
  useEffect(() => {
    if (!e.mirrorEnding) return
    sfx.printer()
    const a = setTimeout(() => setStep(1), 900)
    const b = setTimeout(() => setStep(2), 2600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [e.mirrorEnding])
  const closing =
    e.result === 'win' ? viLine(story.playerWinLine, 'player') : e.result === 'loss' ? viLine(story.playerLoseLine, 'player') : viLine(BOT_LINES[e.botId].draw[0], e.botId)
  const voice = e.botId === 'mirror' ? 'system' : 'opponent'
  const headline = e.result === 'win' ? tr(['YOU WIN', 'BẠN THẮNG']) : e.result === 'loss' ? tr(['YOU LOSE', 'BẠN THUA']) : tr(['DRAW', 'HOÀ'])
  const flip = e.color === 'b'
  return (
    <div className="screen result">
      <header className="chap"><span>CH.{e.chapterNo}</span><b>{story.name.toUpperCase()}</b><span className="mono">{e.mode === 'rapid' ? 'RAPID 10+0' : e.mode === 'nightmare' ? 'NIGHTMARE' : 'NORMAL'}</span></header>
      <Climax e={e} />
      <h1 className={'headline ' + e.result}>{headline}<small>{e.reason}</small></h1>
      <div className="titles">
        <div><small>{tr(['CHAPTER TITLE', 'TÊN CHƯƠNG'])}</small><b>{e.title}</b></div>
        <div><small>{tr(['PLAYSTYLE', 'LỐI CHƠI'])}</small><b>{e.playstyle}</b></div>
      </div>
      <div className="closing">
        {e.mirrorEnding ? (
          <div className="ending strip">
            <div className="ep e1">
              <SpeedLines seed={7} color={PAPER} cx={50} cy={60} inner={20} />
              <svg className="prt" viewBox="0 0 120 80" aria-hidden="true"><rect x="8" y="30" width="104" height="44" fill={INK} stroke={PAPER} strokeWidth="2" /><rect x="22" y="36" width="76" height="6" fill={PAPER} /><circle cx="98" cy="58" r="3.4" fill="#d92323" />{step >= 1 && <g className="sheet-out"><rect x="26" y="4" width="68" height="40" fill={PAPER} stroke={INK} strokeWidth="3" /><path d="M34 14H86M34 22H78M34 30H68" stroke={INK} strokeWidth="2.4" /></g>}</svg>
              <div className="ecap sys"><DialogueBubble line={{ voice: 'system', text: MIRROR_ENDING.system }} side="right" /></div>
            </div>
            {step >= 1 && (
              <div className="ep e2">
                <svg className="wb" viewBox="0 0 120 80" aria-hidden="true"><rect x="6" y="6" width="108" height="64" fill={PAPER} stroke={INK} strokeWidth="4" /><path d="M16 20H64M16 32H78M16 44H56M16 56H70" stroke={INK} strokeWidth="3" opacity=".55" /><text x="74" y="64" fontFamily="Bebas Neue, Impact, sans-serif" fontSize="30" fill="#d92323" stroke={INK} strokeWidth=".8" transform="rotate(-8 90 56)">{MIRROR_ENDING.rankingName}</text></svg>
                <p className="ecap">the old printer prints the score sheet. intern pins it to the whiteboard and writes <b>{MIRROR_ENDING.rankingName}</b> on the ranking.</p>
              </div>
            )}
            {step >= 2 && <div className="ep e3"><DialogueBubble line={{ voice: 'player', text: MIRROR_ENDING.inner }} side="left" /></div>}
          </div>
        ) : (
          <DialogueBubble line={{ voice, text: closing }} side="right" />
        )}
      </div>
      {e.newStamp && <div className="stamp-notice"><span className="stamp">STAMP</span> {story.name}: {STAMP_TEXT[e.botId]}</div>}
      <div className="stats">
        <div><small>{tr(['ACCURACY', 'ĐỘ CHÍNH XÁC'])}</small><b>{e.stats.accuracy}%</b></div>
        <div><small>{tr(['CAPTURES', 'ĂN QUÂN'])}</small><b>{e.stats.captures}</b></div>
        <div><small>{tr(['SACRIFICES', 'HY SINH'])}</small><b>{e.stats.sacrifices}</b></div>
        <div><small>{tr(['LONGEST THINK', 'NGHĨ LÂU NHẤT'])}</small><b>{(e.stats.longestThinkMs / 1000).toFixed(1)}s</b></div>
        <div className="wide"><small>{tr(['OPENING', 'KHAI CUỘC'])}</small><b>{e.openingName}</b></div>
        <MiniBoard fen={e.finalFen} flipped={flip} className="mb-small" />
      </div>
      {msg && <p className="note">{msg}</p>}
      {preview && <img className="export-prev" src={preview} alt="exported page, 1080 by 1920. long-press to save" />}
      <div className="btnrow">
        <button onClick={onRematch}>{tr(['REMATCH', 'ĐẤU LẠI'])}</button>
        <button onClick={async () => { setMsg('rendering…'); try { const r = await shareOrDownload(e); setMsg(r.how === 'shared' ? 'shared.' : 'downloaded.'); setPreview(r.url) } catch (err) { console.error(err); setMsg('export failed.') } }}>EXPORT PAGE</button>
        <button onClick={onScorebook}>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</button>
        <button onClick={onSelect}>CH.0</button>
      </div>
    </div>
  )
}
