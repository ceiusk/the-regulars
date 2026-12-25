import { useEffect, useState } from 'react'
import type { ScoreEntry } from '../game/types'
import { tr, getLang } from '../i18n'
import { viLine } from '../data/vi'
import { storyOf, MIRROR_ENDING } from '../data/story'
import { BOT_LINES } from '../data/dialogue'
import { Silhouette, PAPER, INK } from '../components/Piece'
import { SpeedLines } from '../components/PanelCut'
import { DialogueBubble } from '../components/DialogueBubble'
import { Chess } from 'chess.js'
import { Board25 } from '../components/Board25'
import './result.css'
import { shareOrDownload } from '../game/exportPage'
import { sfx } from '../game/audio'
import { STAMP_TEXT } from '../data/story'
import { viTitle, viStyle, viMate, viStamp } from '../data/resultVi'
import { posY } from '../components/BotFace'
import { HERO, heroSrc } from '../game/heroArt'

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
      <div className="sub3">{e.mateName ? viMate(e.mateName) : e.flag ? tr(['FLAG FALL', 'RỚT CỜ']) : tr(REASON[e.reason] ?? [e.reason.toUpperCase()])}</div>
    </div>
  )
}

type Kind = 'win' | 'loss' | 'draw' | 'hearts'
const NM_HEARTS = 5

export const REASON: Record<string, [string, string]> = {
  checkmate: ['CHECKMATE', 'CHIẾU BÍ'], stalemate: ['STALEMATE', 'HẾT NƯỚC ĐI'], flag: ['OUT OF TIME', 'HẾT GIỜ'],
  resign: ['RESIGNED', 'XIN THUA'], draw: ['DRAW', 'HOÀ CỜ'], 'out of hearts': ['OUT OF HEARTS', 'HẾT TIM'],
}
export const WORD: Record<Kind, [string, string]> = { win: ['WIN!', 'THẮNG!'], loss: ['LOSS', 'THUA'], draw: ['DRAW', 'HOÀ'], hearts: ['DOWN!', 'GỤC!'] }
export const MODE_LABEL = { normal: ['NORMAL', 'THƯỜNG'], rapid: ['RAPID 10+0', 'NHANH 10+0'], nightmare: ['NIGHTMARE 5+0', 'NIGHTMARE 5+0'] } as const
const BOX = 6 / 5 // hero panel width / height (css aspect-ratio)
const base = (p: string) => import.meta.env.BASE_URL + p

function Hearts({ hp }: { hp: number }) {
  return (
    <div className="r-hearts" aria-label={`${hp / 2} / ${NM_HEARTS}`}>
      {Array.from({ length: NM_HEARTS }, (_, i) => {
        const v = Math.max(0, Math.min(2, hp - i * 2))
        const d = 'M12 21C4 15 2 11 2 7.5A5 5 0 0 1 12 6a5 5 0 0 1 10 1.5C22 11 20 15 12 21Z'
        return (
          <svg key={i} viewBox="0 0 24 24" className={v === 0 ? 'gone' : ''} style={{ animationDelay: `${0.5 + i * 0.08}s` }}>
            <defs><clipPath id={'rh' + i}><rect width={v === 2 ? 24 : v === 1 ? 12 : 0} height="24" /></clipPath></defs>
            <path d={d} fill={v === 0 ? '#2b2b2b' : PAPER} stroke={PAPER} strokeWidth="2.4" />
            {v > 0 && <path d={d} fill="#d92323" clipPath={`url(#rh${i})`} />}
            {v === 0 && <path d="M13 7l-3 5 3 2-2 5" fill="none" stroke={PAPER} strokeWidth="1.8" />}
          </svg>
        )
      })}
    </div>
  )
}

function FinalBoard({ e }: { e: ScoreEntry }) {
  const chess = new Chess(e.finalFen)
  let checkSq: string | null = null
  if (chess.isCheck()) {
    chess.board().forEach((row, r) => row.forEach((c, f) => { if (c && c.type === 'k' && c.color === chess.turn()) checkSq = 'abcdefgh'[f] + (8 - r) }))
  }
  return (
    <div className="r-board">
      <Board25 board={chess.board()} flipped={e.color === 'b'} targets={[]} checkSq={checkSq} reduced disabled onSquare={() => {}} />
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
  const kind: Kind = e.reason === 'out of hearts' ? 'hearts' : e.result
  const closing =
    e.result === 'win' ? viLine(story.playerWinLine, e.botId) : e.result === 'loss' ? viLine(story.playerLoseLine, e.botId) : viLine(BOT_LINES[e.botId].draw[0], e.botId)
  const voice = e.botId === 'mirror' ? 'system' : 'opponent'
  const reasonLabel = tr(REASON[e.reason] ?? [e.reason.toUpperCase()])
  const moveNo = Math.max(1, Math.ceil(e.moves.length / 2))
  const sub = e.mateName ? viMate(e.mateName) : e.reason === 'out of hearts' ? tr([`Out of hearts on move ${moveNo}`, `Hết tim ở nước ${moveNo}`]) : reasonLabel
  const mode = MODE_LABEL[e.mode] ?? MODE_LABEL.normal
  const idle = base(heroSrc(e.botId, 'idle')), picked = base(heroSrc(e.botId, 'picked'))
  const acc = e.stats.accuracy
  const h = HERO[e.botId], yIdle = posY(h.idle.eye, h.idle.r, BOX), yPicked = posY(h.picked.eye, h.picked.r, BOX) // portrait framing shared with the game screen
  const hp = e.mode === 'nightmare' ? (kind === 'hearts' ? 0 : e.hp ?? NM_HEARTS * 2) : null
  return (
    <div className={'screen result rk-' + kind}>
      <header className="r-top">
        <span>{story.chapter}</span><b>{story.name.toUpperCase()}</b><span>{tr(['GAME', 'VÁN'])} {e.chapterNo} · {tr(mode)}</span>
      </header>

      <section className="r-hero">
        <div className="r-art">
          {kind === 'draw' ? (
            <>
              <img className="a1" src={idle} alt="" style={{ objectPosition: `30% ${yIdle}%` }} /><img className="a2" src={picked} alt="" style={{ objectPosition: `70% ${yPicked}%` }} />
              <svg className="r-slash" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M62 0L38 100" stroke={INK} strokeWidth="2.6" vectorEffect="non-scaling-stroke" /><path d="M63.4 0L39.4 100" stroke={PAPER} strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg>
            </>
          ) : (
            <img className="a1" src={kind === 'win' ? idle : picked} alt="" style={{ objectPosition: `50% ${kind === 'win' ? yIdle : yPicked}%` }} />
          )}
          <i className="r-tone" />
          <div className="r-rays"><SpeedLines seed={e.chapterNo + 5} color={kind === 'win' ? '#ffffff' : kind === 'draw' ? '#8a8578' : '#000'} count={kind === 'win' ? 40 : 56} inner={kind === 'win' ? 34 : 30} cx={kind === 'win' ? 38 : 40} cy={42} /></div>
          {kind === 'hearts' && (
            <svg className="r-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M70 0L63 20L72 30L58 52L66 64L52 100M63 20L48 26M58 52L40 58M72 30L92 38M66 64L86 74" fill="none" stroke={PAPER} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          {hp !== null && <Hearts hp={hp} />}
          <div className="r-bubble"><span>{closing}</span></div>
          <div className="r-word"><b>{tr(WORD[kind])}</b><em>{sub}</em></div>
        </div>
      </section>

      <section className="r-title">
        <small>{tr(['CHAPTER TITLE', 'TÊN CHƯƠNG'])}</small>
        <b>{viTitle(e.title)}</b>
        <span>{viStyle(e.playstyle)}</span>
      </section>

      {e.mirrorEnding && (
        <div className="closing">
          <div className="ending strip">
            <div className="ep e1">
              <SpeedLines seed={7} color={PAPER} cx={50} cy={60} inner={20} />
              <svg className="prt" viewBox="0 0 120 80" aria-hidden="true"><rect x="8" y="30" width="104" height="44" fill={INK} stroke={PAPER} strokeWidth="2" /><rect x="22" y="36" width="76" height="6" fill={PAPER} /><circle cx="98" cy="58" r="3.4" fill="#d92323" />{step >= 1 && <g className="sheet-out"><rect x="26" y="4" width="68" height="40" fill={PAPER} stroke={INK} strokeWidth="3" /><path d="M34 14H86M34 22H78M34 30H68" stroke={INK} strokeWidth="2.4" /></g>}</svg>
              <div className="ecap sys"><DialogueBubble line={{ voice: 'system', text: viLine(MIRROR_ENDING.system, 'story') }} side="right" /></div>
            </div>
            {step >= 1 && (
              <div className="ep e2">
                <svg className="wb" viewBox="0 0 120 80" aria-hidden="true"><rect x="6" y="6" width="108" height="64" fill={PAPER} stroke={INK} strokeWidth="4" /><path d="M16 20H64M16 32H78M16 44H56M16 56H70" stroke={INK} strokeWidth="3" opacity=".55" /><text x="74" y="64" fontFamily="Bebas Neue, Impact, sans-serif" fontSize="30" fill="#d92323" stroke={INK} strokeWidth=".8" transform="rotate(-8 90 56)">{MIRROR_ENDING.rankingName}</text></svg>
                <p className="ecap">{getLang() === 'vi' ? <>Cái máy in cũ in phiếu điểm. Intern ghim lên bảng trắng và ghi <b>{MIRROR_ENDING.rankingName}</b> lên bảng xếp hạng.</> : <>the old printer prints the score sheet. intern pins it to the whiteboard and writes <b>{MIRROR_ENDING.rankingName}</b> on the ranking.</>}</p>
              </div>
            )}
            {step >= 2 && <div className="ep e3"><DialogueBubble line={{ voice: 'player', text: viLine(MIRROR_ENDING.inner, 'story') }} side="left" /></div>}
          </div>
        </div>
      )}
      {e.newStamp && <div className="stamp-notice"><span className="stamp">{tr(['STAMP', 'DẤU'])}</span> {story.name}: {viStamp(e.botId, STAMP_TEXT[e.botId])}</div>}

      <section className="r-lower">
        <div className="r-pos">
          <FinalBoard e={e} />
          <small>{tr(['FINAL POSITION', 'THẾ CỜ CUỐI'])}</small>
        </div>
        <div className="r-stats">
          <div className="r-acc">
            <small>{tr(['ACCURACY', 'ĐỘ CHÍNH XÁC'])}</small>
            <b>{acc}<i>%</i></b>
            <span className="bar"><u style={{ width: `${acc}%` }} /></span>
          </div>
          <dl>
            <div><dt>{tr(['CAPTURES', 'ĂN QUÂN'])}</dt><dd>{e.stats.captures}</dd></div>
            <div><dt>{tr(['SACRIFICES', 'THÍ QUÂN'])}</dt><dd>{e.stats.sacrifices}</dd></div>
            <div><dt>{tr(['LONGEST THINK', 'NƯỚC NGHĨ LÂU NHẤT'])}</dt><dd>{(e.stats.longestThinkMs / 1000).toFixed(1)}s</dd></div>
          </dl>
          <p className="r-open"><small>{tr(['OPENING', 'KHAI CUỘC'])}</small>{e.openingName}</p>
        </div>
      </section>

      <button className="ghost r-export" onClick={async () => { setMsg('rendering…'); try { const r = await shareOrDownload(e); setMsg(r.how === 'shared' ? 'shared.' : 'downloaded.'); setPreview(r.url) } catch (err) { console.error(err); setMsg('export failed.') } }}>{tr(['EXPORT PAGE', 'XUẤT TRANG'])}</button>
      {msg && <p className="note">{msg}</p>}
      {preview && <img className="export-prev" src={preview} alt="exported page, 1080 by 1920. long-press to save" />}
      <div className="r-actions">
        <button className="primary" onClick={onRematch}>{tr(['REMATCH', 'ĐẤU LẠI'])}</button>
        <button onClick={onScorebook}>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</button>
        <button onClick={onSelect}>{tr(['OPPONENTS', 'ĐỐI THỦ'])}</button>
      </div>
    </div>
  )
}
