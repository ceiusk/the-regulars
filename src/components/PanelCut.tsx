import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Cut } from '../game/types'
import { Silhouette, INK, PAPER } from './Piece'
import { DialogueBubble } from './DialogueBubble'
import { cutMs, cutShowsLine } from '../game/panelDirector'
import { tr } from '../i18n'
import { cutTimeline, isBig } from './cutDirector'

const RED = '#d92323'

function rng(seed: number) {
  let s = seed * 9301 + 49297
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
}

const lenVar = (word: string) => ({ ['--len' as string]: String(Math.max(1, [...word].length)) })
const rotVar = (deg: string) => ({ ['--rot' as string]: `${deg}deg` })

export function SpeedLines({ seed, color, cx = 50, cy = 50, count = 44, inner = 14 }: { seed: number; color: string; cx?: number; cy?: number; count?: number; inner?: number }) {
  const polys = useMemo(() => {
    const r = rng(seed)
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + r() * 0.1
      const w = 0.02 + r() * 0.05
      const r1 = inner + r() * 18
      const r2 = 120
      const p = (ang: number, rad: number) => `${cx + Math.cos(ang) * rad},${cy + Math.sin(ang) * rad}`
      return `${p(a - w, r2)} ${p(a + w, r2)} ${p(a, r1)}`
    })
  }, [seed, cx, cy, count, inner])
  return (
    <svg className="speed" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {polys.map((pts, i) => <polygon key={i} points={pts} fill={color} />)}
    </svg>
  )
}

function formatClockMs(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function FlagClock({ cut, reduced }: { cut: Cut; reduced: boolean }) {
  const nightmare = !!cut.nightmare
  const flagSide = cut.flagSide ?? 'player'
  const otherClockMs = cut.otherClockMs ?? 0
  const oppName = cut.oppName ?? tr(['OPPONENT', 'ĐỐI THỦ'])
  const flaggedLeft = flagSide === 'player'
  const [count, setCount] = useState(reduced ? 0 : 3)
  const [red, setRed] = useState(reduced)
  const [cracked, setCracked] = useState(reduced)
  const [shards, setShards] = useState(false)
  useEffect(() => {
    if (reduced) { setCount(0); setRed(true); setCracked(true); setShards(false); return }
    const ts: ReturnType<typeof setTimeout>[] = []
    ts.push(setTimeout(() => setCount(2), 240))
    ts.push(setTimeout(() => setCount(1), 480))
    ts.push(setTimeout(() => { setCount(0); setRed(true) }, 720))
    ts.push(setTimeout(() => { setCracked(true); setShards(true) }, 900))
    ts.push(setTimeout(() => setShards(false), 1080))
    return () => ts.forEach((t) => clearTimeout(t))
  }, [reduced])
  const leftText = flaggedLeft ? `00:0${count}` : formatClockMs(otherClockMs)
  const rightText = flaggedLeft ? formatClockMs(otherClockMs) : `00:0${count}`
  const leftRed = flaggedLeft && red
  const rightRed = !flaggedLeft && red
  const cls = `flag-clock ${nightmare ? 'nightmare' : 'rapid'}${reduced ? ' reduced' : ''}`
  const cellLeft = nightmare ? 'left' : 'left'
  const shardList = shards ? Array.from({ length: 6 }, (_, i) => i) : []
  return (
    <div className={cls} aria-hidden="true">
      <img className="fc-img" src={`${import.meta.env.BASE_URL}assets/ui/flag_clock_${nightmare ? 'nightmare' : 'rapid'}.png`} alt="" draggable={false} />
      <div className={`fc-cell left${leftRed ? ' flagged red' : (flaggedLeft ? ' flagged' : ' muted')}${nightmare && flaggedLeft && !red ? ' jitter' : ''}`}>
        {leftText}
        {nightmare && <div className="fc-scan" />}
      </div>
      <div className={`fc-cell right${rightRed ? ' flagged red' : (!flaggedLeft ? ' flagged' : ' muted')}${nightmare && !flaggedLeft && !red ? ' jitter' : ''}`}>
        {rightText}
        {nightmare && <div className="fc-scan" />}
      </div>
      <div className="fc-label left">{tr(['YOU', 'BẠN'])}</div>
      <div className="fc-label right">{oppName}</div>
      {cracked && (
        <svg className={`fc-crack ${flaggedLeft ? 'left' : 'right'}${nightmare ? ' nightmare' : ''}`} viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="0,6 8,4 16,7 24,5 32,8 40,4 48,7 56,5 64,8 72,4 80,7 88,5 96,6 100,6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {shardList.map((i) => (
        <i key={i} className="fc-shard" style={{ left: `${flaggedLeft ? 28 + i * 4 : 54 + i * 4}%`, top: '54%', ['--dx' as string]: `${(i % 2 ? 1 : -1) * (8 + i * 6)}px`, ['--dy' as string]: `${24 + i * 8}px`, ['--rr' as string]: `${(i % 2 ? 1 : -1) * (10 + i * 7)}deg` } as React.CSSProperties} />
      ))}
    </div>
  )
}

export type Look = '25' | '3d' | '2d'
interface Props { cut: Cut; reduced: boolean; onDone: (id: number) => void; look?: Look }

// three slanted manga panels, in % of the viewport; the gutters between them are painted paper with ink borders
const OUTER: number[][] = [[0, 0, 100, 0, 100, 30, 0, 37], [0, 39.5, 100, 32.5, 100, 66, 0, 72], [0, 74.5, 100, 68.5, 100, 100, 0, 100]]
const shrink = (o: number[]) => {
  const cx = (o[0] + o[2] + o[4] + o[6]) / 4, cy = (o[1] + o[3] + o[5] + o[7]) / 4
  return o.map((v, i) => (i % 2 ? cy + (v - cy) * 0.965 : cx + (v - cx) * 0.972))
}
const toPath = (o: number[]) => `M${o[0]} ${o[1]}L${o[2]} ${o[3]}L${o[4]} ${o[5]}L${o[6]} ${o[7]}Z`
const toClip = (o: number[]) => `polygon(${[0, 2, 4, 6].map((i) => `${o[i].toFixed(1)}% ${o[i + 1].toFixed(1)}%`).join(',')})`

function Cut2({ cut, look, reduced, rot, done }: { cut: Cut; look: Look; reduced: boolean; rot: string; done: () => void }) {
  const white = cut.mover === 'w'
  const inner = OUTER.map(shrink)
  const shards = useMemo(() => { const r = rng(cut.id + 5); return Array.from({ length: 14 }, (_, i) => ({ x: 8 + r() * 84, y: 34 + r() * 50, s: 10 + r() * 22, dx: (r() - 0.5) * 220, dy: (r() - 0.3) * 200, rot: r() * 360, c: i % 4 === 0 ? RED : i % 2 ? INK : PAPER })) }, [cut.id])
  const atkFill = white ? PAPER : INK, atkFace = white ? INK : PAPER
  return (
    <div className={`cut t2 look${look}${reduced ? ' reduced' : ''}`} key={cut.id} onPointerDown={done}>
      {look === '25' && (
        <>
          <div className="pc2 p1" style={{ clipPath: toClip(inner[0]) }}>
            <SpeedLines seed={cut.id} color={INK} cx={50} cy={64} inner={18} />
            <div className="big atk"><Silhouette t={cut.attacker} fill={atkFill} stroke={INK} face={atkFace} w={400} /></div>
          </div>
          <div className="pc2 p2" style={{ clipPath: toClip(inner[1]) }}>
            <SpeedLines seed={cut.id + 3} color={PAPER} cx={50} cy={50} inner={10} />
            <i className="star" />
            <div className="clash2">
              <div className="a"><Silhouette t={cut.attacker} fill={atkFill} stroke={INK} face={atkFace} w={300} /></div>
              {cut.victim && <div className="v"><Silhouette t={cut.victim} fill={white ? INK : PAPER} stroke={INK} face={white ? PAPER : INK} w={300} /></div>}
              <svg className="slash2" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="6" y1="96" x2="94" y2="4" stroke={INK} strokeWidth="5" /><line x1="6" y1="96" x2="94" y2="4" stroke={RED} strokeWidth="2.4" /></svg>
            </div>
          </div>
          <div className="pc2 p3" style={{ clipPath: toClip(inner[2]) }}>
            <SpeedLines seed={cut.id + 9} color={INK} cx={50} cy={40} inner={16} />
            {cut.victim ? (
              <div className="big vic">
                <div className="half l"><Silhouette t={cut.victim} fill={white ? INK : PAPER} stroke={INK} face={white ? PAPER : INK} w={400} /></div>
                <div className="half r"><Silhouette t={cut.victim} fill={white ? INK : PAPER} stroke={INK} face={white ? PAPER : INK} w={400} /></div>
              </div>
            ) : <div className="big atk2"><Silhouette t={cut.attacker} fill={atkFill} stroke={INK} face={atkFace} w={400} /></div>}
          </div>
        </>
      )}
      {look === '3d' && OUTER.map((_, i) => (
        <div key={'ov' + i} className="pc2 ov" style={{ clipPath: toClip(inner[i]) }}>
          <SpeedLines seed={cut.id + i * 7} color={i === 1 ? PAPER : INK} cx={50} cy={i === 0 ? 62 : i === 2 ? 40 : 50} inner={i === 1 ? 24 : 30} />
          <div className={'vig v' + i} />
        </div>
      ))}
      <svg className="cframe" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path fillRule="evenodd" d={`M0 0H100V100H0Z${OUTER.map(toPath).join('')}`} fill={PAPER} />
        {OUTER.map((o, i) => <path key={i} fillRule="evenodd" d={toPath(o) + toPath(inner[i])} fill={INK} />)}
      </svg>
      {look === '25' && !reduced && shards.map((h, i) => (
        <i key={i} className="shd" style={{ left: `${h.x}%`, top: `${h.y}%`, width: h.s, height: h.s, background: h.c, ['--dx' as string]: `${h.dx}px`, ['--dy' as string]: `${h.dy}px`, ['--rr' as string]: `${h.rot}deg` } as React.CSSProperties} />
      ))}
      <b className="sfx s2 big2" style={{ ...lenVar(cut.sfx), ...rotVar(rot) } as React.CSSProperties}>{cut.sfx}</b>
      <div className="sq-tag">{cut.square}</div>
      {!reduced && <div className="flash" />}
    </div>
  )
}

export function PanelCut({ cut, reduced, onDone, look = '2d' }: Props) {
  const done = useRef(onDone)
  done.current = onDone
  const fired = useRef<number | null>(null)
  const fire = useCallback(() => {
    if (fired.current === cut.id) return
    fired.current = cut.id
    done.current(cut.id)
  }, [cut.id])
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const arm = () => {
      if (t !== undefined) clearTimeout(t)
      t = setTimeout(fire, cutMs(cut, look === '3d' && !!cut.kind && !cut.flag && !reduced))
    }
    const onVis = () => {
      if (document.hidden) { if (t !== undefined) { clearTimeout(t); t = undefined } return }
      // returning mid-cut: close the cut cleanly so the timer, the animation and the queue never drift apart
      if (t !== undefined) { clearTimeout(t); t = undefined }
      fire()
    }
    arm()
    document.addEventListener('visibilitychange', onVis)
    return () => { if (t !== undefined) clearTimeout(t); document.removeEventListener('visibilitychange', onVis) }
  }, [cut.id, cut.tier, cut.kind, cut.flag, look, reduced, fire])
  const rot = useMemo(() => (rng(cut.id)() * 8 - 4).toFixed(1), [cut.id])
  const white = cut.mover === 'w'
  const cls = `cut t${cut.tier}${reduced ? ' reduced' : ''}`
  const attackerFill = white ? PAPER : INK
  const attackerStroke = INK
  const attackerFace = white ? INK : PAPER

  if (look === '3d' && cut.kind && !cut.flag && !reduced) return <Cut3D cut={cut} done={fire} />

  if (cut.tier === 1) {
    return (
      <div className={cls} key={cut.id} onPointerDown={fire}>
        <div className="inset">
          <Silhouette t={cut.attacker} fill={attackerFill} stroke={attackerStroke} face={attackerFace} w={46} />
          <svg className="slashline" viewBox="0 0 100 100" aria-hidden="true"><line x1="0" y1="100" x2="100" y2="0" stroke={INK} strokeWidth="9" /><line x1="0" y1="100" x2="100" y2="0" stroke="#fff" strokeWidth="4" /></svg>
          {cut.victim && <Silhouette t={cut.victim} fill={white ? INK : PAPER} stroke={INK} face={white ? PAPER : INK} w={38} />}
          <b className="sfx s1" style={{ ...lenVar(cut.sfx), ...rotVar(rot) } as React.CSSProperties}>{cut.sfx}</b>
        </div>
      </div>
    )
  }

  if (cut.tier === 2 && look !== '2d') return <Cut2 cut={cut} look={look} reduced={reduced} rot={rot} done={fire} />

  if (cut.tier === 2) {
    return (
      <div className={cls} key={cut.id} onPointerDown={fire}>
        <div className="band">
          <SpeedLines seed={cut.id} color={INK} />
          <div className="clash">
            <div className="atk"><Silhouette t={cut.attacker} fill={attackerFill} stroke={attackerStroke} face={attackerFace} w={150} /></div>
            {cut.victim && <div className="vic"><Silhouette t={cut.victim} fill={white ? INK : PAPER} stroke={INK} face={white ? PAPER : INK} w={120} /></div>}
            <svg className="slashline big" viewBox="0 0 100 100" aria-hidden="true"><line x1="0" y1="100" x2="100" y2="0" stroke={INK} strokeWidth="5" /><line x1="0" y1="100" x2="100" y2="0" stroke="#fff" strokeWidth="2.2" /></svg>
          </div>
          <b className="sfx s2" style={{ ...lenVar(cut.sfx), ...rotVar(rot) } as React.CSSProperties}>{cut.sfx}</b>
          <div className="sq-tag">{cut.square}</div>
        </div>
      </div>
    )
  }

  // tier 3: the flag cut (the mate cut with a 3D stage goes through Cut3D above)
  const isFlag = !!cut.flag
  return (
    <div className={cls} key={cut.id} onPointerDown={fire}>
      <div className="spread">
        <SpeedLines seed={cut.id} color="#2b2b2b" count={60} inner={10} />
        {isFlag ? (
          <FlagClock cut={cut} reduced={reduced} />
        ) : (
          <div className="comp">
            {(cut.comp ?? []).map((c, i) => (
              <div key={i} className="cp" style={{ left: `${c.x}%`, top: `${c.y}%`, width: `${c.s}%`, transform: `translate(-50%,-50%) rotate(${c.r}deg)` }}>
                {c.atk ? (
                  <Silhouette t={c.t} fill={PAPER} stroke={PAPER} face={INK} w={400} />
                ) : (
                  <Silhouette t={c.t} fill={c.t === 'k' ? RED : INK} stroke={c.t === 'k' ? PAPER : PAPER} face={c.t === 'k' ? INK : PAPER} w={400} />
                )}
              </div>
            ))}
          </div>
        )}
        <b className="sfx s3" style={{ ...(isFlag ? { animation: 'popRot .26s ease-out 1050ms both' } : { ...lenVar(cut.sfx), ...rotVar(rot) }), ...lenVar(cut.sfx), ...rotVar(rot) } as React.CSSProperties}>{cut.sfx}</b>
        {cut.sub && (isFlag ? <div className="sub3" style={{ animation: 'fadein .12s ease-out 1250ms both' }}>{cut.sub}</div> : <div className="sub3">{cut.sub}</div>)}
        {cut.title && (isFlag ? <div className="title3" style={{ animation: 'fadein .12s ease-out 1250ms both' }}><small>{tr(['CHAPTER', 'CHƯƠNG'])}</small>{cut.title}</div> : <div className="title3"><small>{tr(['CHAPTER', 'CHƯƠNG'])}</small>{cut.title}</div>)}
        {cut.line && cutShowsLine(cut) && (isFlag ? <div className="cut-line c3" style={{ animation: 'fadein .12s ease-out 1450ms both' }}><DialogueBubble line={{ ...cut.line }} side="right" className="burst" /></div> : <div className="cut-line c3"><DialogueBubble line={{ ...cut.line }} side="right" className="burst" /></div>)}
      </div>
    </div>
  )
}

/** DOM layer over the 3D stage: the flash on each cut, the burst lines and the big word, timed to the stage's beats */
function Cut3D({ cut, done }: { cut: Cut; done: () => void }) {
  const tl = cutTimeline({ kind: cut.kind!, panels: cut.panels ?? 2 })
  const word = useMemo(() => ({ rot: (rng(cut.id)() * 6 - 9).toFixed(1) }), [cut.id])
  const d = (ms: number) => ({ animationDelay: `${ms}ms` })
  const big = isBig({ kind: cut.kind!, panels: cut.panels ?? 2 }) // the big cut draws its own flash-free impact and word inside the 3D scene
  const hitAt = big ? tl.hit + (cut.kind === 'mate' ? 300 + 1500 : 0) : tl.hit // only the mate waits for the quiet after the break
  return (
    <div className={`cut c3d k-${cut.kind}`} key={cut.id} onPointerDown={done}>
      {!big && tl.tF > 0 && <i className="c3flash" style={d(tl.tF - 20)} />}
      {!big && cut.kind !== 'promo' && <i className="c3flash hit" style={d(hitAt)} />}
      {!big && <div className="c3burst" style={d(hitAt)}><SpeedLines seed={cut.id} color={cut.kind === 'mate' || (cut.kind === 'promo' && cut.mover === 'w') ? PAPER : INK} cx={50} cy={46} inner={cut.kind === 'mate' ? 20 : 26} count={52} /></div>}
      {!big && cut.kind !== 'promo' && <b className={`sfx c3word w-${cut.kind}`} style={{ ...d(hitAt + 20), ...lenVar(cut.sfx), ['--rot' as string]: `${word.rot}deg` } as React.CSSProperties}>{cut.sfx}</b>}
      <div className="sq-tag">{cut.square}</div>
      {cut.sub && cut.kind === 'mate' && <div className="sub3 c3sub" style={d(hitAt + 420)}>{cut.sub}</div>}
      {cut.title && cut.kind === 'mate' && <div className="title3 c3title" style={d(hitAt + 900)}><small>{tr(['CHAPTER', 'CHƯƠNG'])}</small>{cut.title}</div>}
      {cut.line && cutShowsLine(cut) && <div className="cut-line c3line" style={d(hitAt)}><DialogueBubble line={{ ...cut.line }} side={cut.line.voice === 'opponent' || cut.line.voice === 'system' ? 'right' : 'left'} /></div>}
    </div>
  )
}
