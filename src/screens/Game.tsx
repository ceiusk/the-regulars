import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'
import { Board } from '../components/Board'
import { Board3D } from '../components/Board3D'
import { Board25 } from '../components/Board25'
import { Piece } from '../components/Piece'
import { PanelCut } from '../components/PanelCut'
import type { CutSpec } from '../components/cutDirector'
import { DialogueBubble } from '../components/DialogueBubble'
import { BOTS } from '../data/bots'
import { storyOf } from '../data/story'
import { NM_LINES, NM_REMARKS } from '../data/midnight'
import { tr, getLang } from '../i18n'
import { drawLine } from '../data/drawLines'
import { viLine } from '../data/vi'
import { BotFace } from '../components/BotFace'
import { OpponentBody, preloadBody } from '../components/OpponentBody'
import type { BodyMood, Lean } from '../components/OpponentBody'
import { nextLevel, moodOf, smooth } from '../game/bodyMood'
import type { Level } from '../game/bodyMood'
import { GRUDGE_ATTACKS, GRUDGE_K, GRUDGE_ON, OFFER_AT } from '../data/grudge'
import type { Mood } from '../components/BotFace'
import { classify, NM_COST, NM_HEALTH } from '../game/grade'
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
import type { BotId } from '../data/story'
import { openingName } from '../data/openings'
import type { Trigger } from '../data/dialogue'
import type { EngineRequest, EngineResponse } from '../engine/engine'
import { VAL } from '../engine/evaluate'
import { moveFacts } from '../game/moveFacts'
import type { MoveFacts } from '../game/moveFacts'
import { planCut, nextCutId, mateWord, cutShowsLine, BOT_AFTER_CUT_MIN, PLAYER_FREEZE_AFTER_BOT_CUT, flagSideFor, otherClockMsFor, minBotDelayAfterPlayerCut, cutUses3DStage } from '../game/panelDirector'
import { viTitle, viMate } from '../data/resultVi'
import { scopeTargets } from '../game/scope'
import { SpeechDirector } from '../game/speechDirector'
import { detectMate } from '../game/mates'
import { chapterTitle, playstyleTitle } from '../game/chapterTitle'
import * as store from '../game/storage'
import { sfx, haptic } from '../game/audio'
import type { Cut, GameStats, Mode, PK, ScoreEntry, Spoken, Result, ColorPref, PieceComp } from '../game/types'
import type { Settings } from '../game/storage'

interface Props {
  botId: BotId
  mode: Mode
  colorPref: ColorPref
  settings: Settings
  onExit: () => void
  resume?: store.SavedGame | null
  onResult: (id: string) => void
}

const RAPID_MS = 600000
const NM_MS = 300000 // Midnight: 5 minutes a side, no increment
const startMs = (m: Mode) => (m === 'midnight' ? NM_MS : RAPID_MS)
const fmt = (ms: number) => {
  const t = Math.max(0, ms)
  if (t < 10000) return `${Math.floor(t / 1000)}.${Math.floor((t % 1000) / 100)}`
  const s = Math.ceil(t / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

// the bot is losing by about 0.8 of a pawn or more: it offers a draw itself, and says yes when the player asks
const DRAW_EVAL = -80
const OFFER_AFTER_PLY = 16
const OFFER_FLOOR = 250 // cp under OFFER_AT: a bot that is already lost does not ask, the offer belongs to level or slightly worse positions
const MAX_OFFERS = 2
const OFFER_GAP = 16
// BOT_AFTER_CUT_MIN and PLAYER_FREEZE_AFTER_BOT_CUT imported from panelDirector
const acceptsDraw = (evalBot: number, ply: number, grudge: number) => ply >= 16 && evalBot <= (grudge > GRUDGE_ON ? -300 : DRAW_EVAL) // a bitter bot only takes a draw when it is lost anyway

interface Ctx {
  chess: Chess
  playerColor: 'w' | 'b'
  botColor: 'w' | 'b'
  started: boolean
  over: boolean
  dead: boolean
  busy: boolean
  eval: number // white pov
  turnStart: number
  clock: { w: number; b: number }
  recs: { san: string; swing: number; fen: string; to: string; thinkMs: number; byPlayer: boolean }[]
  stats: GameStats
  speech: SpeechDirector
  endgame: boolean
  openingShown: string
  warned: Record<string, boolean>
  lastTickSec: number
  drawBlocked: number
  drawOffers: number
  lastOfferPly: number
  ver: number // bumps on every move or takeback: keys the move-list caches below (chess.js history() replays the game)
  lowStreak: number // player moves in a row with the bot clearly behind
  grudge: number // 0-100: how sore the bot is after the player turned its draw offer down; fades every move
  bodyLv: Level // the face's evaluation level, with a dead band so it does not flicker
  sore: number // how sour the face looks (0-100): jumps when the player turns a draw down, eases every move. The engine's grudge is this scaled per person.
  evalSm: number | null // opponent-side eval in pawns, smoothed
  moodBase: 'focused' | 'smug' | 'pressured'
  moodPrev: number | null
  moodStreakSmug: number
  moodStreakPressured: number
  moodOverride: 'pleased' | 'annoyed' | 'shocked' | null
  moodOverrideUntil: number
  moveSnapshots: { stats: GameStats; evalSm: number | null; bodyLv: Level; grudge: number; sore: number; playerThinks: number[]; lastCapturePly: number; turningIdx: number; speech: SpeechDirector; eval: number }[]
  offering: { at: number; t0: number; resolve: (yes: boolean) => void } | null
  afterCut: (() => void) | null
  playerThinks: number[]
  lastCapturePly: number
  turningIdx: number
  hp: number
  mirror: store.MirrorData
  workerId: number
  epoch: number // bumped by takeback so a bot reply that is still on its way is dropped
  pending: Map<number, (r: EngineResponse) => void>
}

const LESSONS: { dialogue: [string, string]; body: React.ReactNode }[] = [
  {
    dialogue: ['Lesson one. The pieces. Learn them before we play.', 'Bài một. Các quân cờ. Học xong rồi mới chơi.'],
    body: (
      <div style={{ padding: '12px', fontSize: '13px', lineHeight: 1.5, textAlign: 'left' }}>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="k" white={true} /></span><b>{tr(['King', 'Vua'])}</b> (K) — {tr(['moves one square. must be protected.', 'đi một ô. phải được bảo vệ.'])}</p>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="q" white={true} /></span><b>{tr(['Queen', 'Hậu'])}</b> (Q) — {tr(['rook + bishop combined.', 'kết hợp xe và tượng.'])}</p>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="r" white={true} /></span><b>{tr(['Rook', 'Xe'])}</b> (R) — {tr(['straight lines.', 'đi thẳng.'])}</p>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="b" white={true} /></span><b>{tr(['Bishop', 'Tượng'])}</b> (B) — {tr(['diagonals.', 'đi chéo.'])}</p>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="n" white={true} /></span><b>{tr(['Knight', 'Mã'])}</b> (N) — {tr(['L-shape, jumps.', 'hình chữ L, nhảy qua quân.'])}</p>
        <p><span style={{ width: 18, height: 18, display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}><Piece t="p" white={true} /></span><b>{tr(['Pawn', 'Tốt'])}</b> (P) — {tr(['forward one, captures diagonal.', 'tiến một ô, ăn chéo.'])}</p>
      </div>
    ),
  },
  {
    dialogue: ['Lesson two. Check and checkmate. The king must never be left open.', 'Bài hai. Chiếu và chiếu bí. Vua không được để hở.'],
    body: (
      <div style={{ padding: '12px', fontSize: '13px', lineHeight: 1.5, textAlign: 'left' }}>
        <p>{tr(['Check: the king is under attack. You must get out of check on your next move.', 'Chiếu: vua đang bị tấn công. Nước sau phải thoát chiếu.'])}</p>
        <p>{tr(['Checkmate: no legal move gets out of check. The game ends.', 'Chiếu bí: không còn nước thoát chiếu. Ván kết thúc.'])}</p>
        <p>{tr(['Stalemate: no legal move, but not in check. The game is a draw.', 'Hoà cờ: không có nước đi hợp lệ, nhưng không bị chiếu. Ván hoà.'])}</p>
      </div>
    ),
  },
]

const LAST_LESSON = LESSONS.length - 1

export function Game({ botId, mode, colorPref, settings, onExit, onResult, resume }: Props) {
  const bot = BOTS[botId]
  const story = storyOf(botId)
  const reduced = settings.intensity === 'reduced'
  const [, force] = useReducer((n: number) => n + 1, 0)
  const [mood, setMood] = useState<{ k: Mood; n: number }>({ k: 'calm', n: 0 })
  const [tall, setTall] = useState(() => matchMedia('(min-height: 800px)').matches) // tall phones: bigger opponent panel, speech inside it
  useEffect(() => { const m = matchMedia('(min-height: 800px)'), f = () => setTall(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const [moodOn, setMoodOn] = useState<Mood>('calm') // same 2.4 s window BotFace uses, so the whole panel can react
  useEffect(() => { setMoodOn(mood.k) }, [mood])
  const [lostHeart, setLostHeart] = useState(0)
  const [, setBodyTick] = useState(0)
  const [flash, setFlash] = useState<BodyMood | 'special' | null>(null)
  const [blink, setBlink] = useState(false)
  const [thinkLong, setThinkLong] = useState(false) // the opponent has been thinking for a while: eyes closed
  const [bodyReady, setBodyReady] = useState(false)
  const flashT = useRef<ReturnType<typeof setTimeout>>(undefined)
  const flashBody = useCallback((m: BodyMood | 'special', ms = 800) => { setFlash(m); clearTimeout(flashT.current); flashT.current = setTimeout(() => setFlash(null), ms) }, [])
  useEffect(() => { // now and then a focused opponent blinks: the closed-eyes frame for 120 ms
    let t: ReturnType<typeof setTimeout>, u: ReturnType<typeof setTimeout>
    const loop = () => { t = setTimeout(() => { setBlink(true); u = setTimeout(() => setBlink(false), 120); loop() }, 3000 + Math.random() * 3500) }
    loop()
    return () => { clearTimeout(t); clearTimeout(u) }
  }, [])
  useEffect(() => { let on = true; void preloadBody(botId).then(() => on && setBodyReady(true)); return () => { on = false; clearTimeout(flashT.current) } }, [botId])
  const workerRef = useRef<Worker | null>(null)
  const flags = useMemo(() => store.getFlags(), [])
  const firstEncounter = !flags[botId].met
  const g = useRef<Ctx | null>(null)
  if (!g.current) {
    const pc = colorPref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorPref
    const mirror = store.getMirror()
    g.current = {
      chess: new Chess(), playerColor: pc, botColor: pc === 'w' ? 'b' : 'w', started: false, over: false, dead: false, busy: false,
      eval: 0, turnStart: performance.now(), clock: { w: startMs(mode), b: startMs(mode) }, recs: [],
      stats: { captures: 0, sacrifices: 0, longestThinkMs: 0, totalThinkMs: 0, playerMoves: 0, pawnMoves: 0, queenTradePly: null, endgamePly: null, lostQueen: false, queenSacByPlayer: false, evalLoss: 0, evalLossMoves: 0, timeLeftMs: null, pieceMoves: {}, playerCaptures: 0, playerSacs: 0 },
      speech: new SpeechDirector(botId, settings.dialogue, mode === 'midnight', (() => { const h = store.getScorebook().filter((e) => e.botId === botId); const l = h[h.length - 1]; return { lastResult: l ? (l.result === 'win' ? 'win' : l.result === 'loss' ? 'loss' : 'draw') : undefined, losses: h.filter((e) => e.result === 'loss').length } })()), endgame: false, openingShown: '', warned: {}, lastTickSec: -1,
      ver: 0, drawBlocked: 0, drawOffers: 0, lastOfferPly: -99, lowStreak: 0, grudge: 0, bodyLv: 2, sore: 0, evalSm: null, moodBase: 'focused', moodPrev: null, moodStreakSmug: 0, moodStreakPressured: 0, moodOverride: null, moodOverrideUntil: 0, moveSnapshots: [], offering: null, afterCut: null, playerThinks: [], lastCapturePly: -99, turningIdx: -1, hp: NM_HEALTH, mirror, workerId: 1, epoch: 0, pending: new Map(),
    }
  }
  if (resume && !g.current.started && g.current.chess.history().length === 0 && resume.botId === botId) {
    const c = g.current
    try {
      c.chess.loadPgn(resume.pgn); c.playerColor = resume.pc; c.botColor = resume.pc === 'w' ? 'b' : 'w'
      // saves from before the Midnight clock carry 10 min: cap them
      c.clock = { w: Math.min(resume.clock.w, startMs(mode)), b: Math.min(resume.clock.b, startMs(mode)) }
       c.recs = resume.recs as Ctx['recs']; c.stats = resume.stats as Ctx['stats']; c.turningIdx = resume.turningIdx
      c.endgame = resume.endgame; c.lastCapturePly = resume.lastCapturePly; c.playerThinks = resume.playerThinks; c.hp = (resume as { hp?: number }).hp ?? NM_HEALTH; c.drawOffers = resume.drawOffers ?? 0; c.lastOfferPly = resume.lastOfferPly ?? -99; c.lowStreak = resume.lowStreak ?? 0; c.grudge = resume.grudge ?? (resume.bitter ? 60 : 0); c.sore = c.grudge; c.started = true; c.turnStart = performance.now()
    } catch { store.clearGame() }
  }
  const G = g.current

  // ----- render state
  const [cuts, setCuts] = useState<Cut[]>([])
  const cutsRef = useRef<Cut[]>([])
  const lastCutRef = useRef<{ mover: 'w' | 'b'; tier: number; closedAt: number } | null>(null)
  cutsRef.current = cuts
  const lastBigCut = useRef(-1e9)
  const [selected, setSelected] = useState<string | null>(null)
  const [targets, setTargets] = useState<{ sq: string; capture: boolean }[]>([])
  const [last, setLast] = useState<{ from: string; to: string; key: number } | null>(null)
  const [hitWord, setHitWord] = useState<{ word: string; sq: string; key: number } | null>(null)
  const [slash, setSlash] = useState<{ sq: string; key: number } | null>(null)
  const [bubbles, setBubbles] = useState<{ opp?: Spoken; player?: Spoken; k: number }>({ k: 0 })
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null)
  const [panel, setPanel] = useState<null | 'moves' | 'resign' | 'menu'>(null)
  const [intro, setIntro] = useState(!G.started)
  const [lessonStep, setLessonStep] = useState<number | null>(mode === 'beginner' ? 0 : null)
  const [now, setNow] = useState(0)
  const [fail3d, setFail3d] = useState(false)
  const use25 = settings.boardStyle === '25'
  const use3d = settings.boardStyle === '3d' && !fail3d
  const projRef = useRef<((sq: string) => { x: number; y: number } | null) | null>(null)
  const bubbleTimers = useRef<Record<string, { id?: ReturnType<typeof setTimeout>; remaining: number; started: number; paused: boolean }>>({})
  const speechQueue = useRef<{ s: Spoken; sq?: string }[]>([])
  const cutCoverRef = useRef(false)

  const bubbleSlot = (s: Spoken) => (s.voice === 'player' ? 'player' : 'opp')
  const showSpokenNow = useCallback((s: Spoken, sq?: string) => {
    const slot = bubbleSlot(s)
    setBubbles((b) => ({ ...b, k: b.k + 1, [slot]: s }))
    const prev = bubbleTimers.current[slot]
    if (prev?.id !== undefined) clearTimeout(prev.id)
    const t = { remaining: 3200, started: performance.now(), paused: false } as { id?: ReturnType<typeof setTimeout>; remaining: number; started: number; paused: boolean }
    t.id = setTimeout(() => { delete bubbleTimers.current[slot]; setBubbles((b) => ({ ...b, [slot]: undefined })) }, 3200)
    bubbleTimers.current[slot] = t
  }, [])
  const showSpoken = useCallback((s: Spoken, sq?: string) => {
    if (cutCoverRef.current) { speechQueue.current.push({ s, sq }); return } // the cut hides the board: wait until it closes
    showSpokenNow(s, sq)
  }, [showSpokenNow])
  const pauseBubbles = useCallback(() => {
    const nowTs = performance.now()
    for (const slot of Object.keys(bubbleTimers.current)) {
      const t = bubbleTimers.current[slot]
      if (!t || t.paused) continue
      if (t.id !== undefined) { clearTimeout(t.id); t.id = undefined }
      t.remaining = Math.max(0, t.remaining - (nowTs - t.started))
      t.paused = true
    }
  }, [])
  const resumeBubbles = useCallback(() => {
    for (const slot of Object.keys(bubbleTimers.current)) {
      const t = bubbleTimers.current[slot]
      if (!t || !t.paused) continue
      if (t.remaining <= 0) { delete bubbleTimers.current[slot]; setBubbles((b) => ({ ...b, [slot]: undefined })); continue }
      t.paused = false; t.started = performance.now(); t.remaining = Math.max(0, t.remaining)
      t.id = setTimeout(() => { delete bubbleTimers.current[slot]; setBubbles((b) => ({ ...b, [slot]: undefined })) }, t.remaining)
    }
  }, [])

  // ----- engine
  const engine = useCallback((req: EngineRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never): Promise<EngineResponse> => {
    return new Promise((resolve) => {
      const id = G.workerId++
      G.pending.set(id, resolve)
      workerRef.current?.postMessage({ ...req, id })
      // a lost reply must never freeze the game: after 15 s answer with nothing and let the caller fall back
      setTimeout(() => { const r = G.pending.get(id); if (r) { G.pending.delete(id); r({ id, score: 0 }) } }, 15000)
    })
  }, [G])

  useEffect(() => {
    const w = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<EngineResponse>) => { const r = G.pending.get(e.data.id); if (r) { G.pending.delete(e.data.id); r(e.data) } }
    workerRef.current = w
    G.dead = false
    return () => { G.dead = true; w.terminate(); Object.values(bubbleTimers.current).forEach((t) => { if (t.id !== undefined) clearTimeout(t.id) }) }
  }, [G])

  // ----- cuts
  const pushCut = useCallback((c: Cut) => {
    if (!cutsRef.current.length) {
      cutCoverRef.current = true
      pauseBubbles()
      // freeze the clock of the side to move at the moment the cut covers the screen
      if (mode !== 'normal' && mode !== 'beginner' && G.started && !G.over && !G.offering) {
        const side = G.chess.turn()
        const nowTs = performance.now()
        G.clock[side] = Math.max(0, G.clock[side] - Math.max(0, nowTs - G.turnStart))
        G.turnStart = nowTs
      }
    }
    const next = [...cutsRef.current, c]
    cutsRef.current = next
    setCuts(next)
  }, [G, mode, pauseBubbles])
  const popCut = useCallback((id?: number) => {
    const q = cutsRef.current
    if (!q.length) return
    if (id !== undefined && q[0].id !== id) return
    const popped = q[0]
    const rest = q.slice(1)
    cutsRef.current = rest
    lastCutRef.current = { mover: popped.mover, tier: popped.tier, closedAt: performance.now() }
    setCuts(rest)
    if (popped.line && !cutShowsLine(popped)) speechQueue.current.push({ s: popped.line })
    if (!rest.length && G.afterCut) { const f = G.afterCut; G.afterCut = null; setTimeout(f, 0) }
  }, [G])

  // when the last cut closes: the clock starts again from this instant, paused bubbles resume, and deferred lines show once
  useEffect(() => {
    if (cuts.length > 0) { cutCoverRef.current = true; return }
    if (!cutCoverRef.current) return
    cutCoverRef.current = false
    if (mode !== 'normal' && mode !== 'beginner' && G.started && !G.over) {
      const closed = lastCutRef.current
      const hold = closed && closed.mover === G.botColor ? PLAYER_FREEZE_AFTER_BOT_CUT : 0 // let the player see the bot's move
      G.turnStart = Math.max(performance.now(), closed?.closedAt ?? performance.now()) + hold
    }
    const q = speechQueue.current
    speechQueue.current = []
    resumeBubbles()
    for (const item of q) showSpokenNow(item.s, item.sq)
  }, [cuts.length, G, mode, resumeBubbles, showSpokenNow])

  // ----- helpers
  const sansNow = () => G.chess.history()
  const capturedBy = (color: 'w' | 'b') => {
    const out: PK[] = []
    for (const m of G.chess.history({ verbose: true })) if (m.captured && m.color === color) out.push(m.captured as PK)
    return out.sort((a, b) => VAL[b] - VAL[a])
  }

  const remaining = (side: 'w' | 'b') => {
    if (mode === 'normal' || mode === 'beginner') return null
    if (!G.started || G.over || G.chess.turn() !== side) return G.clock[side]
    if (cutCoverRef.current || cutsRef.current.length) return G.clock[side] // frozen while a cut covers the screen
    return G.clock[side] - Math.max(0, (G.offering?.t0 ?? performance.now()) - G.turnStart) // frozen while a draw offer waits; a move's settling time is not charged
  }

  // ----- finishing
  const finish = useCallback(async (result: Result, reason: string, mate?: { name: string; comp: PieceComp[]; piece: PK; corner: boolean; last: Move }) => {
    if (G.over) return
    G.over = true
    store.clearGame()
    const chess = G.chess
    const plies = chess.history().length
    const sans = chess.history()
    const st = G.stats
    st.timeLeftMs = mode !== 'normal' && mode !== 'beginner' ? Math.max(0, G.clock[G.playerColor] - (G.chess.turn() === G.playerColor ? performance.now() - G.turnStart : 0)) : null
    if (reason === 'flag') {
      // flagged side shows zero
      const loser = result === 'loss' ? G.playerColor : G.botColor
      G.clock[loser] = 0
      if (loser === G.playerColor) st.timeLeftMs = 0
    }
    const opening = openingName(sans)
    const input = { result, reason, botId, mateName: mate?.name, matingPiece: mate?.piece, mateInCorner: mate?.corner, stats: st, plies, mode }
    const title = chapterTitle(input)
    const playstyle = playstyleTitle(input, opening)
    const chapterNo = store.nextChapter()
    // turning point and opening snapshot
    const tIdx = G.turningIdx >= 0 ? G.turningIdx : Math.max(0, G.recs.length - 1)
    const oIdx = Math.min(G.recs.length - 1, 7)
    const avgLoss = st.evalLossMoves ? st.evalLoss / st.evalLossMoves : 0
    const accuracy = Math.round(100 * Math.exp(-avgLoss / 220))
    let sfxWord = tr(['SLAM!', 'RẦM!'])
    if (reason === 'flag') sfxWord = tr(['WHOOSH!', 'VÙT!'])
    else if (reason === 'checkmate') sfxWord = tr(['SLAM!', 'RẦM!'])
    else if (result === 'draw') sfxWord = tr(['WHOOSH!', 'VÙT!'])
    else if (reason === 'resign') sfxWord = tr(['CRACK!', 'RẮC!'])
    const comp = mate?.comp
    const entryId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
    const entry: ScoreEntry = {
      id: entryId, chapterNo, botId, result, reason, title, playstyle, date: Date.now(), color: G.playerColor, mode,
      moves: sans, finalFen: chess.fen(), openingFen: G.recs[oIdx]?.fen ?? chess.fen(), turningFen: G.recs[tIdx]?.fen ?? chess.fen(),
      turningSq: G.recs[tIdx]?.to ?? 'e4', openingName: opening, mateName: mate?.name, sfx: sfxWord,
      stats: { captures: st.captures, sacrifices: st.sacrifices, longestThinkMs: st.longestThinkMs, accuracy, plies },
      comp, flag: reason === 'flag', matingPiece: mate?.piece, hp: mode === 'midnight' ? G.hp : undefined,
    }
    // stamps and flags
    const fl = store.getFlags()
    fl[botId].met = true
    const stamps = store.getStamps()
    if (result === 'win') {
      fl[botId].beaten = true
      const pieces = chess.board().flat().filter(Boolean) as { type: string }[]
      const queensOff = !pieces.some((p) => p.type === 'q')
      const earned =
        (botId === 'intern' && reason === 'checkmate') ||
        (botId === 'gremlin' && mode === 'rapid' && (st.timeLeftMs ?? 1e9) < 30000) ||
        (botId === 'accountant' && mode === 'rapid' && (st.timeLeftMs ?? 0) > 120000) ||
        (botId === 'monk' && queensOff && pieces.length <= 12) ||
        (botId === 'sumo' && !st.lostQueen) ||
        (botId === 'queen' && reason === 'checkmate') ||
        botId === 'mirror'
      if (earned && !stamps[botId]) { stamps[botId] = true; entry.newStamp = true; store.saveStamps(stamps) }
      if (botId === 'mirror' && !store.getMirrorEndingSeen()) {
        entry.mirrorEnding = true
        store.setMirrorEndingSeen()
        store.setInternNoteOverride('same time tomorrow.')
      }
    }
    store.saveFlags(fl)
    // mirror learns from every game
    const mm = G.mirror
    mm.games++
    const line = sans.slice(0, 12)
    const bucket = mm.openings[G.playerColor]
    bucket.push(line)
    if (bucket.length > 24) bucket.shift()
    mm.captures += st.playerCaptures
    mm.moves += st.playerMoves
    mm.sacs += st.playerSacs
    for (const [k, v] of Object.entries(st.pieceMoves)) mm.pieceMoves[k] = (mm.pieceMoves[k] ?? 0) + v
    if (st.queenTradePly !== null) mm.queenTradeGames++
    mm.thinkTotalMs += G.playerThinks.reduce((a, b) => a + b, 0)
    mm.thinkCount += G.playerThinks.length
    store.saveMirror(mm)
    store.addEntry(entry)
    force()

    if (reason === 'checkmate' || reason === 'flag') {
      const line = G.speech.consider({
        ply: plies, tier: 3, byPlayer: result === 'win', force: 1,
        triggers: reason === 'flag' ? ['flag'] : [result === 'win' ? 'mateWin' : 'mateLoss'],
        mateByPiece: mate?.piece, botTrouble: result === 'win',
      })
      if (reason === 'flag') sfx.shatter(); else { sfx.mateDon(); haptic([60, 40, 120]) }
      G.afterCut = () => onResult(entryId)
      pushCut({
        id: nextCutId(), tier: 3, sfx: sfxWord, square: mate?.last.to ?? 'e4', mover: result === 'win' ? G.playerColor : G.botColor,
        attacker: mate?.piece ?? 'k', kind: reason === 'checkmate' && mate ? 'mate' : undefined, panels: 2, from: mate?.last.from, title: viTitle(title), sub: mate ? viMate(mate.name) : result === 'win' ? 'FLAG FALL: OPPONENT' : 'FLAG FALL', comp, flag: reason === 'flag',
        flagSide: reason === 'flag' ? flagSideFor(result) : undefined,
        otherClockMs: reason === 'flag' ? otherClockMsFor(result === 'loss' ? G.playerColor : G.botColor, G.clock, G.chess.turn() as 'w' | 'b', G.turnStart, performance.now()) : undefined,
        midnight: reason === 'flag' ? mode === 'midnight' : undefined,
        oppName: reason === 'flag' ? story.name : undefined,
        line: line ?? undefined,
      })
    } else {
      const trig: Trigger = result === 'draw' ? 'draw' : 'resign'
      const l = G.speech.consider({ ply: plies, tier: 3, byPlayer: false, force: 1, triggers: [trig] })
      if (l) showSpoken(l)
      setTimeout(() => !G.dead && onResult(entryId), 1100)
    }
  }, [G, botId, mode, onResult, pushCut, showSpoken])

  // ----- processing a played move (either side)
  const processMove = useCallback(async (m: Move, byPlayer: boolean, thinkMs: number) => {
    const chess = G.chess
    if (byPlayer) lastCutRef.current = null // a new player move starts a new cut clock
    const evalBefore = G.eval
    // clock
    const nowTs = performance.now()
    if (mode !== 'normal' && mode !== 'beginner') G.clock[m.color] -= nowTs - G.turnStart
    G.turnStart = nowTs
    G.ver++
    const ply = chess.history().length
    setSelected(null); setTargets([])
    setLast({ from: m.from, to: m.to, key: ply })
    if (m.captured) { setSlash({ sq: m.to, key: ply }); sfx.slash(); haptic(18) } else sfx.thock()
    force()
    const res = await engine({ type: 'eval', fen: chess.fen() })
    if (G.dead) return
    const evalAfter = res.score
    G.eval = evalAfter
    {
      const sign = G.botColor === 'w' ? 1 : -1, eb = (evalAfter * sign) / 100, eb0 = (evalBefore * sign) / 100
      G.evalSm = smooth(G.evalSm, eb)
      G.bodyLv = nextLevel(G.bodyLv, G.evalSm)
      if (Math.abs(eb - eb0) > 1.8) flashBody(eb - eb0 > 0 ? 'smug' : 'shocked', 1000) // a big swing: react for 1 s, then settle by the position
      setBodyTick((t) => t + 1)
    }
    // mood math from the spec: p from bot pov, scaled per person, locked until the next move
    {
      const cp = G.eval * (G.botColor === 'w' ? 1 : -1)
      const p = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
      const K: Record<string, number> = { intern: 0.45, gremlin: 0.70, accountant: 0.95, monk: 0.80, sumo: 0.75, queen: 0.95, mirror: 1.00 }
      const pp = 50 + (p - 50) * (K[botId] ?? 1)
      const prev = G.moodPrev
      G.moodPrev = pp
      G.moodStreakSmug = pp >= 65 ? G.moodStreakSmug + 1 : 0
      G.moodStreakPressured = pp <= 35 ? G.moodStreakPressured + 1 : 0
      const need = botId === 'monk' ? 3 : botId === 'gremlin' ? 1 : 2
      if (G.moodStreakSmug >= need) G.moodBase = 'smug'
      else if (G.moodStreakPressured >= need) G.moodBase = 'pressured'
      if (G.moodBase === 'smug' && pp < 58) G.moodBase = 'focused'
      if (G.moodBase === 'pressured' && pp > 42) G.moodBase = 'focused'
      const delta = prev == null ? 0 : pp - prev
      if (delta >= 10) { G.moodOverride = 'pleased'; G.moodOverrideUntil = performance.now() + 1000 }
      else if (delta <= -18) { G.moodOverride = 'shocked'; G.moodOverrideUntil = performance.now() + 1000 }
      else if (delta <= -10) { G.moodOverride = 'annoyed'; G.moodOverrideUntil = performance.now() + 1000 }
      setTimeout(() => force(), 1050)
    }
    const facts: MoveFacts = moveFacts(chess, m, evalBefore, evalAfter, G.endgame)
    // how good was it? one shared search for best vs played; only the player's moves are graded
    let grade: ReturnType<typeof classify> = null
    if (byPlayer && !chess.isGameOver()) {
      const mv = chess.undo()!
      const fenB = chess.fen()
      chess.move(mv.san)
      const r = await engine({ type: 'grade', fen: fenB, move: { from: m.from, to: m.to, promotion: m.promotion }, timeMs: mode === 'midnight' ? 800 : 350 })
      if (G.dead) return
      grade = classify({ loss: r.loss, played: r.played, ply, sacrifice: facts.sacrifice, delta: facts.delta })
    }
    if (grade === 'brilliant' || grade === 'great') setMood((o) => ({ k: 'shock', n: o.n + 1 }))
    else if (grade === 'inaccuracy' || grade === 'mistake' || grade === 'blunder') setMood((o) => ({ k: 'gloat', n: o.n + 1 }))
    else if (!byPlayer && facts.blunder) setMood((o) => ({ k: 'shock', n: o.n + 1 }))
    else if (!byPlayer && m.captured) setMood((o) => ({ k: 'gloat', n: o.n + 1 }))
    const st = G.stats
    G.recs.push({ san: m.san, swing: facts.swing, fen: chess.fen(), to: m.to, thinkMs, byPlayer })
    if (!G.over) store.saveGame({ botId, mode, pc: G.playerColor, pgn: chess.pgn(), clock: { ...G.clock }, recs: G.recs, stats: G.stats, turningIdx: G.turningIdx, endgame: G.endgame, lastCapturePly: G.lastCapturePly, playerThinks: G.playerThinks, hp: G.hp, drawOffers: G.drawOffers, lastOfferPly: G.lastOfferPly, lowStreak: G.lowStreak, bitter: G.grudge > GRUDGE_ON, grudge: G.grudge, mirror: null })
    if (facts.swing > 200 && (G.turningIdx < 0 || facts.swing > G.recs[G.turningIdx].swing)) G.turningIdx = G.recs.length - 1
    if (byPlayer) {
      st.playerMoves++
      st.totalThinkMs += thinkMs
      st.longestThinkMs = Math.max(st.longestThinkMs, thinkMs)
      G.playerThinks.push(thinkMs)
      if (m.piece === 'p') st.pawnMoves++
      st.pieceMoves[m.piece] = (st.pieceMoves[m.piece] ?? 0) + 1
      if (m.captured) { st.captures++; st.playerCaptures++ }
      if (facts.sacrifice) { st.sacrifices++; st.playerSacs++ }
      st.evalLoss += Math.max(0, -facts.delta); st.evalLossMoves++
      if (facts.sacrifice && m.piece === 'q') st.queenSacByPlayer = true
    } else if (m.captured === 'q') st.lostQueen = true
    if (m.captured && byPlayer === false && m.captured === 'q') st.lostQueen = true
    if (facts.queenTrade && st.queenTradePly === null) st.queenTradePly = ply
    if (facts.endgameNow) { G.endgame = true; st.endgamePly = ply }
    if (m.captured) G.lastCapturePly = ply
    if (facts.check) { sfx.checkDrum(); haptic([30, 40, 30]) }

    // midnight: hearts. each slip costs health, an opponent remark follows, no health left loses the game
    if (grade === 'inaccuracy' || grade === 'mistake' || grade === 'blunder') {
      if (mode === 'midnight') {
        G.hp = Math.max(0, G.hp - NM_COST[grade])
        setLostHeart((n) => n + 1); setMood((o) => ({ k: 'hurt', n: o.n + 1 }))
        const pool = NM_REMARKS[botId][grade]
        showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: viLine(pool[Math.floor(Math.random() * pool.length)], botId) })
        if (G.hp <= 0) { sfx.checkDrum(); haptic([60, 40, 60]); await finish('loss', 'out of hearts'); return }
      } else if (grade === 'blunder' && Math.random() < 0.35) {
        const pool = NM_REMARKS[botId].blunder
        showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: viLine(pool[Math.floor(Math.random() * pool.length)], botId) })
      }
    } else if (grade === 'great' && byPlayer && Math.random() < (mode === 'midnight' ? 0.5 : 0.25)) {
      const pool = NM_REMARKS[botId].great
      showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: viLine(pool[Math.floor(Math.random() * pool.length)], botId) })
    }

    // game end?
    const over = chess.isGameOver()
    if (over) {
      if (chess.isCheckmate()) {
        const info = detectMate(chess, m, ply)
        const kingSq = chess.board().flat().find((p) => p && p.type === 'k' && p.color !== m.color)!.square
        const corner = (kingSq[0] === 'a' || kingSq[0] === 'h') && (kingSq[1] === '1' || kingSq[1] === '8')
        await finish(byPlayer ? 'win' : 'loss', 'checkmate', { ...info, piece: m.piece as PK, corner, last: m })
      } else {
        const why = chess.isStalemate() ? 'stalemate' : chess.isInsufficientMaterial() ? 'insufficient material' : chess.isThreefoldRepetition() ? 'repetition' : 'fifty-move rule'
        await finish('draw', why)
      }
      return
    }

    // speech
    const t: Trigger[] = []
    if (facts.blunder) t.push(byPlayer ? 'playerBlunder' : 'botBlunder')
    if (facts.sacrifice && byPlayer) t.push('sacrifice')
    if (facts.queenTrade) t.push('queenTrade')
    if (facts.promotion) t.push('promotion')
    if (facts.enPassant) t.push('enPassant')
    if (facts.castle) t.push('castling')
    if (facts.check) t.push(byPlayer ? 'checkByPlayer' : 'checkByBot')
    if (facts.capture) t.push(byPlayer ? 'captureByPlayer' : 'captureByBot')
    if (facts.endgameNow) t.push('endgame')
    const sans = chess.history()
    const op = ply <= 10 ? openingName(sans) : viLine('unnamed opening', 'opening')
    let gate: number | undefined
    let openingName2: string | undefined
    if (op !== 'unnamed opening' && op !== G.openingShown) {
      G.openingShown = op
      if (!t.length) { t.push('opening'); openingName2 = op; gate = 0.5 }
    }
    const tierGuess = facts.mate ? 3 : planCut(facts, m)?.tier ?? 0
    const line = G.speech.consider({
      ply, tier: tierGuess as 0 | 1 | 2 | 3, facts, byPlayer, triggers: t, force: gate, toSquare: m.to, openingName: openingName2, from: m.from, thinkMs,
      evalForPlayer: G.eval * (G.playerColor === 'w' ? 1 : -1),
    })
    const cut = planCut(facts, m, line ?? undefined)
    if (cut && cut.kind === 'capture' && cut.panels === 3) { // two full cuts never run back to back: a reply capture soon after gets the short version
      const now = performance.now()
      if (now - lastBigCut.current < 9000) cut.panels = 2
      else lastBigCut.current = now
    }
    if (line && !(cut && cut.tier > 1)) showSpoken(line, m.to) // lines of tier 2+ cuts show once as a bubble after the cut closes (popCut)
    if (cut && cut.tier > 1) pushCut(cut)
    else if (cut) { setHitWord({ word: cut.sfx, sq: m.to, key: ply }); setTimeout(() => setHitWord((h) => (h && h.key === ply ? null : h)), 700) }
  }, [G, engine, finish, mode, pushCut, showSpoken])

  // ----- bot turn
  const botTurn = useCallback(async () => {
    if (G.over || G.dead) return
    const chess = G.chess
    const myMs = mode !== 'normal' && mode !== 'beginner' ? G.clock[G.botColor] : null
    const evalBot = G.eval * (G.botColor === 'w' ? 1 : -1)
    const ply = chess.history().length
    const avg = G.playerThinks.length >= 3 ? G.playerThinks.reduce((a, b) => a + b, 0) / G.playerThinks.length : store.mirrorAvgThink(G.mirror)
    const rapid = mode === 'rapid'
    let [lo, hi] = bot.delay
    let d = rnd(lo, hi) * (rapid ? 2.8 : 1)
    switch (botId) {
      case 'sumo': d = (ply % 4 === 0 ? rnd(2000, 2800) : 450) * (rapid ? 1.8 : 1); if (rapid && (myMs ?? 1e9) < 120000) d *= 0.6; break
      case 'queen': if (evalBot > 150) d *= 0.4; if (rapid && (myMs ?? 1e9) < 60000) d = 700; break
      case 'mirror': d = Math.max(500, Math.min(6000, avg * rnd(0.85, 1.15))); break
      case 'intern': if (rapid && (myMs ?? 1e9) < 60000) d *= 0.3; break
      case 'gremlin': break
      case 'accountant': d = rapid ? Math.max(900, Math.min(9000, (myMs ?? 600000) / 32)) : 1200; break
      case 'monk': break
    }
    if (mode === 'midnight') d = Math.min(d, (myMs ?? 1e9) / 25) // 5 min: never burn the bot's own clock on show
    d = Math.max(250, d) * (1 + (G.grudge / 100) * 0.8) // a bot with a grudge thinks longer
    const panic = mode !== 'normal' && mode !== 'beginner' && (myMs ?? 1e9) < (rapid ? 60000 : 30000)
    const req = { type: 'move' as const, fen: chess.fen(), botId, history: chess.history(), panic, midnight: mode === 'midnight', bitter: G.grudge > GRUDGE_ON, grudge: GRUDGE_ATTACKS[botId] ? Math.round(G.grudge * GRUDGE_K[botId]) : 0, mirror: botId === 'mirror' ? store.mirrorStyle(G.mirror) : undefined }
    const epoch = G.epoch
    // pace: the player's move and any cut finish first, then a short varied rest; the bot's own answer never arrives faster than a floor.
    // Quick in the opening and for an immediate recapture. The extra waiting is not charged to anybody's clock.
    const lastMv = chess.history({ verbose: true }).at(-1)
    const quick = ply < 10 || !!lastMv?.captured
    const w0 = performance.now()
    while (cutsRef.current.length && performance.now() - w0 < 9000 && !G.dead && epoch === G.epoch) await sleep(100)
    if (G.over || G.dead || epoch !== G.epoch) return
    // the cut froze the clock and turnStart was reset when it closed: bot pacing after that is measured from here
    // after the player's tier 2 cut: the board is visible and the bot's think (delay included) is at least 1000 ms.
    // the whole wait runs on the bot's clock; a longer think adds no extra delay.
    const closedCut = lastCutRef.current
    const afterPlayerCut = !!closedCut && closedCut.mover === G.playerColor && closedCut.tier >= 2
    let extra = 0
    if (afterPlayerCut) {
      d = Math.max(d, minBotDelayAfterPlayerCut(closedCut, G.playerColor, performance.now()))
    } else {
      const w1 = performance.now()
      await sleep(quick ? rnd(250, 450) : rnd(500, 850))
      const floor = quick ? rnd(450, 700) : rnd(850, 1350)
      extra = performance.now() - w1 + Math.max(0, floor - d)
      d = Math.max(d, floor)
    }
    const tl = setTimeout(() => setThinkLong(true), 2000)
    const [res] = await Promise.all([engine(req), sleep(d)])
    clearTimeout(tl); setThinkLong(false)
    G.turnStart += extra
    if (G.over || G.dead || epoch !== G.epoch) return
    // no usable reply (engine error or timeout): play any legal move rather than leave the player waiting
    let mv = res.move
    if (!mv) { const legal = chess.moves({ verbose: true }); const r = legal[Math.floor(Math.random() * legal.length)]; if (!r) return; mv = { from: r.from, to: r.to, promotion: r.promotion, san: r.san } }
    const thinkMs = performance.now() - G.turnStart
    const m = chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion })
    await processMove(m, false, thinkMs)
    G.turnStart = performance.now() // the player's clock starts once the bot's move has landed
  }, [G, bot, botId, engine, mode, processMove])

  // the losing bot asks for a draw: after a few clearly worse moves, never in the opening, at most twice with a gap. The clock waits for the answer.
  const botOffer = useCallback(async () => {
    const ply = G.chess.history().length
    const evalBot = G.eval * (G.botColor === 'w' ? 1 : -1)
    G.lowStreak = evalBot <= OFFER_AT[botId] && evalBot > OFFER_AT[botId] - OFFER_FLOOR ? G.lowStreak + 1 : 0
    if (G.grudge > GRUDGE_ON) return // not while it is sore
    if (G.lowStreak < 2 || ply < OFFER_AFTER_PLY || G.drawOffers >= MAX_OFFERS || ply - G.lastOfferPly < OFFER_GAP) return
    // wait for the cut to close before showing the offer bubble and dialog
    const ow = performance.now()
    while (cutsRef.current.length && performance.now() - ow < 9000 && !G.dead && !G.over) await sleep(100)
    if (G.over || G.dead) return
    G.drawOffers++; G.lastOfferPly = ply
    const t0 = performance.now()
    showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: drawLine(botId, 'offer', mode === 'midnight') })
    const yes = await new Promise<boolean>((resolve) => { G.offering = { at: ply, t0, resolve }; force() })
    G.offering = null
    G.turnStart += performance.now() - t0
    if (G.over || G.dead) return
    if (yes) { await finish('draw', 'agreement'); return }
    G.grudge = Math.min(100, G.grudge + Math.round(75 * GRUDGE_K[botId]))
    G.sore = Math.min(100, G.sore + 75)
    setMood((o) => ({ k: 'hurt', n: o.n + 1 }))
    setBodyTick((t) => t + 1)
    flashBody('special', 1200) // the one-off sore frame for 1.2 s, then the plain grudge face
    if (botId !== 'monk') showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: drawLine(botId, 'sour', mode === 'midnight') })
    force()
  }, [G, botId, mode, finish, showSpoken])

  const afterPlayerMove = useCallback(async (m: Move, thinkMs: number) => {
    G.grudge = Math.max(0, G.grudge - 5) // the sulk eases by the move
    G.sore = Math.max(0, G.sore - 5)
    await processMove(m, true, thinkMs)
    if (!G.over && !G.dead) {
      G.busy = true; force()
      await botOffer()
      if (!G.over && !G.dead) await botTurn()
      G.busy = false; force()
    } else {
      G.busy = false; force()
    }
  }, [G, botTurn, botOffer, processMove])

  const playerMove = useCallback((from: string, to: string, promotion?: string) => {
    if (G.busy || G.over) return
    G.moveSnapshots.push({ stats: structuredClone(G.stats), evalSm: G.evalSm, bodyLv: G.bodyLv, grudge: G.grudge, sore: G.sore, playerThinks: [...G.playerThinks], lastCapturePly: G.lastCapturePly, turningIdx: G.turningIdx, speech: structuredClone(G.speech), eval: G.eval })
    G.busy = true
    const thinkMs = performance.now() - G.turnStart
    let m: Move
    try { m = G.chess.move({ from, to, promotion }) } catch { G.busy = false; return }
    void afterPlayerMove(m, thinkMs)
  }, [G, afterPlayerMove])

  const onSquare = (sq: string) => {
    if (!G.started || G.over || G.busy || G.chess.turn() !== G.playerColor || promo) return
    const tgt = targets.find((t) => t.sq === sq)
    if (selected && tgt) {
      const piece = G.chess.get(selected as Square)
      const rank = sq[1]
      if (piece?.type === 'p' && (rank === '8' || rank === '1')) { setPromo({ from: selected, to: sq }); return }
      playerMove(selected, sq)
      return
    }
    const p = G.chess.get(sq as Square)
    if (p && p.color === G.playerColor) {
      const ms = G.chess.moves({ square: sq as Square, verbose: true })
      setSelected(sq)
      setTargets(ms.map((m) => ({ sq: m.to, capture: !!m.captured })))
    } else { setSelected(null); setTargets([]) }
  }

  // ----- takeback: normal mode only. On the player's turn it takes back the opponent's reply and the player's own move;
  // while the opponent is still thinking (or stuck) it takes back just the player's move and drops the pending reply
  const takeback = () => {
    const ch = G.chess
    if ((mode !== 'normal' && mode !== 'beginner') || !G.started || G.over) return
    const botThinking = ch.turn() === G.botColor
    if (!botThinking && G.busy) return
    const n = botThinking ? 1 : 2
    if (ch.history().length < n + (G.playerColor === 'w' ? 0 : 1)) return
    G.epoch++
    G.busy = false
    for (let i = 0; i < n; i++) ch.undo()
    G.recs.splice(-n); G.ver++
    const snap = G.moveSnapshots.pop()
    if (snap) {
      G.stats = snap.stats
      G.evalSm = snap.evalSm
      G.bodyLv = snap.bodyLv
      G.grudge = snap.grudge
      G.sore = snap.sore
      G.playerThinks = snap.playerThinks
      G.lastCapturePly = snap.lastCapturePly
      G.turningIdx = snap.turningIdx
      G.speech = snap.speech
      G.eval = snap.eval
    }
    if (G.turningIdx >= G.recs.length) G.turningIdx = -1
    setSelected(null); setTargets([]); setLast(null)
    sfx.thock(); force()
    void engine({ type: 'eval', fen: ch.fen() }).then((r) => { G.eval = r.score })
    store.saveGame({ botId, mode, pc: G.playerColor, pgn: ch.pgn(), clock: { ...G.clock }, recs: G.recs, stats: G.stats, turningIdx: G.turningIdx, endgame: G.endgame, lastCapturePly: G.lastCapturePly, playerThinks: G.playerThinks, hp: G.hp, drawOffers: G.drawOffers, lastOfferPly: G.lastOfferPly, lowStreak: G.lowStreak, bitter: G.grudge > GRUDGE_ON, grudge: G.grudge, mirror: null })
  }

  // ----- start after the opening panel
  const begin = () => {
    if (G.started || !bodyReady) return
    const f = store.getFlags(); f[botId].met = true; store.saveFlags(f)
    G.started = true
    G.turnStart = performance.now()
    setIntro(false)
    const l = G.speech.consider({ ply: 0, tier: 0, byPlayer: true, force: 0.85, triggers: ['start'] })
    if (l) showSpoken(l)
    if (G.chess.turn() === G.botColor) { G.busy = true; void botTurn().then(() => { G.busy = false; force() }) }
  }

  // resumed after a reload: if the bot is on move, let it play
  useEffect(() => {
    if (resume && G.started && !G.over && G.chess.turn() === G.botColor) { G.busy = true; void botTurn().then(() => { G.busy = false; force() }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ----- preload the digital flag clock asset for this mode
  useEffect(() => {
    if (mode === 'normal' || mode === 'beginner') return
    const src = `${import.meta.env.BASE_URL}assets/ui/flag_clock_${mode === 'midnight' ? 'midnight' : 'rapid'}.png`
    const im = new Image()
    im.src = src
    void (im.decode ? im.decode().catch(() => undefined) : Promise.resolve())
  }, [mode])

  // ----- clock ticking
  useEffect(() => {
    const iv = setInterval(() => {
      if (!G.started || G.over || G.offering) return
      setNow(Date.now())
      if (mode === 'normal' || mode === 'beginner') return
      if (cutCoverRef.current || cutsRef.current.length) return // the clock is frozen while a cut covers the screen
      if (performance.now() < G.turnStart) return // still frozen for the short view hold after a bot cut
      const side = G.chess.turn()
      const rem = G.clock[side] - (performance.now() - G.turnStart)
      const mine = side === G.playerColor
      const sec = Math.ceil(rem / 1000)
      if (mine && rem <= 10000 && sec !== G.lastTickSec) { G.lastTickSec = sec; sfx.tick() }
      else if (mine && rem <= 60000 && rem > 10000 && sec !== G.lastTickSec && sec % 2 === 0) { G.lastTickSec = sec; sfx.heartbeat() }
      for (const [thr, trig] of [[60000, 'time60'], [10000, 'time10']] as const) {
        const key = `${side}${thr}`
        if (rem <= thr && !G.warned[key]) {
          G.warned[key] = true
          if (rem < thr - 3000) continue // resumed with less than this left: the line would be late
          const l = G.speech.consider({ ply: G.chess.history().length + (mine ? 0 : 0.5), tier: 3, force: 1, byPlayer: mine, triggers: [trig], botTrouble: !mine })
          if (l) showSpoken(l)
        }
      }
      if (rem <= 0) {
        G.clock[side] = 0
        // flag: draw if the other side cannot possibly mate
        const other = side === 'w' ? 'b' : 'w'
        const others = G.chess.board().flat().filter((p) => p && p.color === other && p.type !== 'k')
        const hopeless = others.length === 0 || (others.length === 1 && (others[0]!.type === 'n' || others[0]!.type === 'b'))
        if (hopeless) void finish('draw', 'flag: insufficient material')
        else void finish(side === G.playerColor ? 'loss' : 'win', 'flag')
      }
    }, 100)
    return () => clearInterval(iv)
  }, [G, mode, finish, showSpoken])

  // ----- controls
  const offerDraw = () => {
    if (!G.started || G.over || G.busy) return
    const ply = G.chess.history().length
    if (ply < G.drawBlocked) { showSpoken(G.speech.declineLine()); return }
    const evalBot = G.eval * (G.botColor === 'w' ? 1 : -1)
    if (acceptsDraw(evalBot, ply, G.grudge)) { showSpoken({ voice: botId === 'mirror' ? 'system' : 'opponent', text: drawLine(botId, 'take', mode === 'midnight') }); void finish('draw', 'agreement') }
    else { // turning the player's offer down: the same sore pose and grudge as when the bot's own offer is refused
      G.drawBlocked = ply + 10
      G.grudge = Math.min(100, G.grudge + Math.round(75 * GRUDGE_K[botId]))
      G.sore = Math.min(100, G.sore + 75)
      setMood((o) => ({ k: 'hurt', n: o.n + 1 }))
      setBodyTick((t) => t + 1)
      flashBody('special', 1200)
      if (botId !== 'monk') showSpoken(G.speech.declineLine())
      force()
    }
  }
  const resign = () => { if (G.busy || G.over) return; setPanel(null); void finish('loss', 'resign') }

  // ----- derived render data
  const seated = use25 || use3d
  const baseMood: BodyMood = (botId === 'intern' && G.moodBase === 'smug') ? 'pleased' : G.moodBase
  const overrideActive = G.moodOverride !== null && performance.now() < G.moodOverrideUntil
  const bodyMood: BodyMood | 'special' =
    flash ? flash :
    (overrideActive && G.moodOverride === 'shocked') ? 'shocked' :
    thinkLong ? 'closed' :
    G.sore >= 30 ? 'grudge' :
    (overrideActive && G.moodOverride) ? G.moodOverride :
    (blink && baseMood === 'focused') ? 'closed' :
    baseMood
  const lean: Lean = G.bodyLv === 0 ? 'deep' : G.bodyLv >= 3 ? 'in' : G.bodyLv <= 1 ? 'back' : 'mid'
  const chess = G.chess
  const board = chess.board()
  const flipped = G.playerColor === 'b'
  const checkSq = chess.inCheck() ? chess.board().flat().find((p) => p && p.type === 'k' && p.color === chess.turn())?.square ?? null : null
  const topCut = cuts[0]
  const scope = useMemo(() => (G.over || intro ? [] : scopeTargets(chess)), [G.ver, G.over, intro]) // eslint-disable-line react-hooks/exhaustive-deps
  const stageOn = !!topCut && !fail3d && !topCut.flag && !!topCut.kind
  const cutSpec = useMemo<CutSpec | null>(() => (stageOn && topCut ? { id: topCut.id, kind: topCut.kind!, panels: topCut.panels ?? 2, mover: topCut.mover, from: topCut.from ?? topCut.square, to: topCut.square, word: topCut.kind === 'mate' ? mateWord() : topCut.sfx } : null), [stageOn, topCut])
  useEffect(() => { if (topCut && topCut.tier === 1) popCut(topCut.id) }, [topCut, popCut]) // ordinary captures: the opponent panel reacts, no small popup
  const zoomSq = null as string | null
  const mateColor = null as 'w' | 'b' | null
  const botSide = G.botColor
  const plySans = useMemo(() => chess.history(), [G.ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const oppRem = remaining(botSide)
  const myRem = remaining(G.playerColor)
  const [capByMe, capByBot] = useMemo(() => [capturedBy(G.playerColor), capturedBy(botSide)], [G.ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const STD: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 } // whole points, not engine centipawns
  const ahead = capByMe.reduce((n, c) => n + STD[c], 0) - capByBot.reduce((n, c) => n + STD[c], 0) // + when the player is ahead
  const aheadTxt = (n: number) => String(Math.abs(n))
  void now

  const clockCls = (ms: number | null) => (ms !== null && ms <= 10000 ? ' danger2' : ms !== null && ms <= 60000 ? ' danger' : '')
  const moveRows: [string, string | undefined][] = []
  for (let i = 0; i < plySans.length; i += 2) moveRows.push([plySans[i], plySans[i + 1]])


  return (
    <div className="game-root">
      <aside className="side left">
        <h4>{tr(['MOVE LIST', 'NƯỚC ĐI'])}</h4>
        <div className="ml">{moveRows.map(([a, b], i) => <div key={i}><i>{i + 1}.</i> {a} {b ?? ''}</div>)}</div>
      </aside>
      {!fail3d && (use3d || (topCut && topCut.tier >= 2)) && (
        <div className={'cutstage' + (mode === 'midnight' ? ' night' : '') + (cutSpec ? ' on' : '')} aria-hidden="true">
          <Board3D stage board={board} flipped={flipped} selected={null} targets={[]} last={last} checkSq={null} hit={slash} cut={cutSpec} reduced={reduced}
            onSquare={() => undefined} onFail={() => setFail3d(true)} disabled />
        </div>
      )}
      <main className={'col game' + (mode === 'midnight' ? ' nm' : '') + (zoomSq ? ' zooming' : '') + (fail3d ? ' nostage' : '') + (seated ? ' seated' : '') + (use3d ? ' seated3' : '') + (topCut && topCut.tier >= 2 ? ' cinema' : '')}>
        {seated && (
          <div className={'o-seat' + (G.bodyLv === 0 ? ' deep' : '')} data-bot={botId} data-ev={(G.evalSm ?? 0).toFixed(2)} data-grudge={Math.round(G.grudge)} style={{ backgroundPosition: `${(['intern', 'gremlin', 'accountant', 'monk', 'sumo', 'queen', 'mirror'].indexOf(botId) / 6) * 100}% 40%` }}>
            <OpponentBody id={botId} mood={bodyMood} lean={lean} laugh={flash === 'smug'} />
            <i className="o-vig" />
          </div>
        )}
        <section className={'stage-opp ' + moodOn + clockCls(oppRem)} data-bot={botId}>
          <div className="o-art">{seated ? null : <BotFace id={botId} mood={mood.k} nonce={mood.n} at={tall ? 0.42 : 0.58} />}<i className="sl" />{seated ? null : <i className="shade" />}</div>
          <div className="o-head">
            <b className="nm">{story.name.toUpperCase()}</b>
            <span className="mono">{story.rating} · {story.chapter}</span>
            {mode !== 'normal' && mode !== 'beginner' && <div className={'clock mono' + clockCls(oppRem)}>{fmt(oppRem ?? 0)}</div>}
          </div>
          <div className="o-say">{bubbles.opp && <DialogueBubble key={bubbles.k + 'o'} line={bubbles.opp} side="right" className="seatb" />}</div>
          <div className="caps">{capByBot.map((c, i) => <Piece key={i} t={c} white={G.playerColor === 'w'} className="cap" />)}{ahead < 0 && <b className="adv">+{aheadTxt(ahead)}</b>}</div>
        </section>
        <div className={'board-wrap' + (zoomSq ? ' zoom' : '') + (use3d ? ' b3' : '') + (use25 ? ' b25w' : '')}>
          {use25 ? (
            <Board25 night={mode === 'midnight'} board={board} flipped={flipped} selected={selected} targets={targets} last={last} scope={scope} checkSq={checkSq} slashSq={slash} reduced={reduced}
              projRef={projRef} onSquare={onSquare} disabled={intro || !!topCut && topCut.tier > 1} />
          ) : use3d ? (
            <Board3D board={board} flipped={flipped} selected={selected} targets={targets} last={last} scope={scope} checkSq={checkSq} hit={slash}
              reduced={reduced} projRef={projRef} onSquare={onSquare} onFail={() => setFail3d(true)} disabled={intro || !!topCut && topCut.tier > 1} />
          ) : (
            <Board board={board} flipped={flipped} selected={selected} targets={targets} last={last} scope={scope} checkSq={checkSq} slashSq={slash}
              onSquare={onSquare} disabled={intro || !!topCut && topCut.tier > 1} />
          )}
          {hitWord && (() => {
            const pr = (use3d || use25) ? projRef.current?.(hitWord.sq) : null
            const f = 'abcdefgh'.indexOf(hitWord.sq[0]), r = Number(hitWord.sq[1]) - 1
            const pos = pr ?? { x: ((flipped ? 7 - f : f) + 0.5) * 12.5, y: ((flipped ? r : 7 - r) + 0.5) * 12.5 }
            return <b key={hitWord.key} className="hitword" style={{ left: `${Math.max(16, Math.min(84, pos.x))}%`, top: `${pos.y}%` }}>{hitWord.word}</b>
          })()}
          {promo && (
            <div className="promo panelbox">
              <b>{tr(['PROMOTE', 'PHONG CẤP'])}</b>
              <div>
                {(['q', 'r', 'b', 'n'] as const).map((t) => (
                  <button key={t} onClick={() => { const p = promo; setPromo(null); playerMove(p.from, p.to, t) }}><Piece t={t} white={G.playerColor === 'w'} /></button>
                ))}
              </div>
            </div>
          )}
        </div>
        <section className={'seat me' + clockCls(myRem) + (mode === 'midnight' && G.hp <= 2 ? ' low' : '')}>
          <div className="seat-body me">
            <div className="me-l">
              <div className="seat-head">
                <b className="nm">{tr(['YOU', 'BẠN'])}</b>
                {mode !== 'normal' && mode !== 'beginner' && <div className={'clock mono' + clockCls(myRem)}>{fmt(myRem ?? 0)}</div>}
                {(mode === 'normal' || mode === 'beginner') && <span className="mono">{tr(['NORMAL', 'THƯỜNG'])}</span>}
              </div>
              <div className="caps">{capByMe.map((c, i) => <Piece key={i} t={c} white={botSide === 'w'} className="cap" />)}{ahead > 0 && <b className="adv">+{aheadTxt(ahead)}</b>}</div>
            </div>
            <div className="seat-say you">{bubbles.player && <DialogueBubble key={bubbles.k + 'y'} line={bubbles.player} side="left" className="seatb" />}</div>
            <div className="me-r">
              {mode === 'midnight' && (
                <div className="hearts" aria-label={`health ${G.hp} of ${NM_HEALTH}`}>
                  {Array.from({ length: NM_HEALTH / 2 }, (_, i) => {
                    const v = Math.max(0, Math.min(2, G.hp - i * 2)) // 2 full, 1 half, 0 empty
                    return (
                      <svg key={i} viewBox="0 0 24 24" className={v === 0 && lostHeart ? 'lost' : ''}>
                        <defs><clipPath id={'hc' + i}><rect x="0" y="0" width={v === 2 ? 24 : v === 1 ? 12 : 0} height="24" /></clipPath></defs>
                        <path d="M12 21C4 15 2 11 2 7.5A5 5 0 0 1 12 6a5 5 0 0 1 10 1.5C22 11 20 15 12 21Z" fill="#f4f1ea" stroke="#111" strokeWidth="2" />
                        <path d="M12 21C4 15 2 11 2 7.5A5 5 0 0 1 12 6a5 5 0 0 1 10 1.5C22 11 20 15 12 21Z" fill="#d92323" stroke="#111" strokeWidth="2" clipPath={`url(#hc${i})`} />
                      </svg>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
        {G.offering && (
          <div className="drawoffer" role="alertdialog">
            <span>{tr(['Draw offered', 'Đối thủ xin hoà'])}</span>
            <button onClick={() => G.offering?.resolve(true)}>{tr(['ACCEPT', 'ĐỒNG Ý'])}</button>
            <button className="danger" onClick={() => G.offering?.resolve(false)}>{tr(['DECLINE', 'TỪ CHỐI'])}</button>
          </div>
        )}
        <nav className="dock">
          {(mode === 'normal' || mode === 'beginner') && <button onClick={takeback} disabled={(G.busy && G.chess.turn() === G.playerColor) || G.chess.history().length < (G.chess.turn() === G.botColor ? 1 : 2) + (G.playerColor === 'w' ? 0 : 1)}>{tr(['TAKEBACK', 'ĐI LẠI'])}</button>}
          <button onClick={() => setPanel('moves')}>{tr(['MOVES', 'NƯỚC ĐI'])}</button>
          <button className="menu" onClick={() => setPanel('menu')} aria-label={tr(['Menu', 'Menu'])}><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="3" strokeLinecap="square" /></svg></button>
        </nav>

        {panel === 'menu' && (
          <div className="overlay" onClick={() => setPanel(null)}>
            <div className="panelbox sheet menusheet" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => { setPanel(null); offerDraw() }}>{tr(['OFFER DRAW', 'XIN HOÀ'])}</button>
              <button onClick={() => { const st = store.getSettings(); st.sound = !st.sound; store.saveSettings(st); window.dispatchEvent(new Event('panelmate-settings')) }}>{settings.sound ? tr(['MUTE', 'TẮT TIẾNG']) : tr(['SOUND', 'BẬT TIẾNG'])}</button>
              <button className="danger" onClick={() => setPanel('resign')}>{tr(['RESIGN', 'XIN THUA'])}</button>
              <button onClick={() => setPanel(null)}>{tr(['CLOSE', 'ĐÓNG'])}</button>
            </div>
          </div>
        )}

        {panel === 'moves' && (
          <div className="overlay" onClick={() => setPanel(null)}>
            <div className="panelbox sheet" onClick={(e) => e.stopPropagation()}>
              <b>{tr(['MOVE LIST', 'NƯỚC ĐI'])}</b>
              <div className="ml">{moveRows.length ? moveRows.map(([a, b], i) => <div key={i}><i>{i + 1}.</i> {a} {b ?? ''}</div>) : <em>{tr(['no moves yet', 'chưa có nước đi'])}</em>}</div>
              <button onClick={() => setPanel(null)}>{tr(['CLOSE', 'ĐÓNG'])}</button>
            </div>
          </div>
        )}
        {panel === 'resign' && (
          <div className="overlay">
            <div className="panelbox sheet small">
              <b>RESIGN THIS CHAPTER?</b>
              <div className="row"><button onClick={resign} className="danger">{tr(['RESIGN', 'XIN THUA'])}</button><button onClick={() => setPanel(null)}>{tr(['KEEP PLAYING', 'ĐÁNH TIẾP'])}</button></div>
            </div>
          </div>
        )}
        {lessonStep !== null && (
          <div className="overlay intro">
            <div className="band introband">
              <div className="introeyes"><BotFace id={botId} mood="calm" nonce={0} /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 12px', fontSize: '12px', opacity: 0.7 }}>
                <button onClick={() => setLessonStep((s) => (s && s > 0 ? s - 1 : s))} disabled={lessonStep === 0} style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: lessonStep === 0 ? 0.3 : 1 }}>{tr(['Back', 'Quay lại'])}</button>
                <span>{tr(['Lesson', 'Bài'])} {lessonStep + 1} / {LESSONS.length}</span>
                <span />
              </div>
              <div className="cut-line static"><DialogueBubble line={{ voice: 'opponent', text: tr(LESSONS[lessonStep].dialogue) }} side="right" /></div>
              {LESSONS[lessonStep].body}
              <small className="tap" onClick={() => { if (lessonStep >= LAST_LESSON) setLessonStep(null); else setLessonStep(lessonStep + 1) }}>{lessonStep >= LAST_LESSON ? tr(['tap to start', 'chạm để bắt đầu']) : tr(['tap for next lesson', 'chạm để sang bài sau'])}</small>
            </div>
          </div>
        )}

        {intro && (
          <div className="overlay intro" onClick={begin}>
            <div className="band introband">
              <div className="introeyes"><BotFace id={botId} mood="calm" nonce={0} /></div>
              <div className="cut-line static"><DialogueBubble line={{ voice: botId === 'mirror' ? 'system' : 'opponent', text: mode === 'midnight' && NM_LINES[botId].intro ? viLine(pickOne(NM_LINES[botId].intro!), botId) : viLine(firstEncounter ? story.introLine : story.rematchLine, botId) }} side="right" /></div>
              <small className="tap">{bodyReady ? `${story.chapter} · ${story.subtitle} — ${tr(['tap to start', 'Chạm để bắt đầu'])}` : tr(['entering the room...', 'đang vào phòng...'])}</small>
            </div>
          </div>
        )}
        {topCut && topCut.tier > 1 && <PanelCut cut={topCut} reduced={reduced} onDone={popCut} look="3d" />}
      </main>
      <aside className="side right">
        <h4>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</h4>
        {store.getScorebook().slice(-4).reverse().map((e) => (
          <div key={e.id} className="mini-entry"><b>CH.{e.chapterNo}</b> {storyOf(e.botId).name} <em>{e.result}</em><br /><span>{e.title}</span></div>
        ))}
        <button className="ghost" onClick={onExit}>CH.0</button>
      </aside>
    </div>
  )
}
