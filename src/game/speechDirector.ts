import { NM_LINES } from '../data/nightmare'
import { viLine } from '../data/vi'
import { getLang } from '../i18n'
import { BOT_LINES, BOT_DECLINE, PLAYER_LINES, PIECE_LINES, DUO_LINES, QUEEN_DUO } from '../data/dialogue'
import type { BotCat, Trigger, PieceTrig } from '../data/dialogue'
import { CTX_LINES, BITS, REPLIES_TO_PLAYER, REPLIES_TO_BOT, RIVALS } from '../data/banter'
import type { Ctx } from '../data/banter'
import type { BotId } from '../data/story'
import type { PK, Spoken } from './types'
import type { MoveFacts } from './moveFacts'

const TIER_P = [0.05, 0.22, 0.65, 1]
const TARGET = { player: 0.4, opponent: 0.3, piece: 0.3 }
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]

export interface SpeechEvent {
  ply: number
  tier: 0 | 1 | 2 | 3
  facts?: MoveFacts
  /** true if the player made the move */
  byPlayer: boolean
  triggers: Trigger[] // priority order
  /** extra: when the event is forced (start, timer, flag) bypass the tier gate */
  force?: number
  evalForPlayer?: number
  toSquare?: string
  openingName?: string
  mateByPiece?: PK
  botTrouble?: boolean // for time trouble: the bot is the one in trouble
  from?: string // origin square of the move, used to follow how often one piece has moved
  thinkMs?: number
}

export interface BotMemory { lastResult?: 'win' | 'loss' | 'draw'; losses: number }
const NAME_EN: Record<PK, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const NAME_VI: Record<PK, string> = { p: 'tốt', n: 'mã', b: 'tượng', r: 'xe', q: 'hậu', k: 'vua' }
const NAME = new Proxy(NAME_EN, { get: (t, k: PK) => (getLang() === 'vi' ? NAME_VI[k] : t[k]) })

const BOT_MAP: Partial<Record<Trigger, BotCat>> = {
  captureByPlayer: 'captured', captureByBot: 'capture', checkByPlayer: 'receiveCheck', checkByBot: 'giveCheck',
  playerBlunder: 'punish', botBlunder: 'blunder', mateWin: 'losing', mateLoss: 'winning', draw: 'draw', resign: 'winning',
  sacrifice: 'captured', queenTrade: 'capture',
}

export class SpeechDirector {
  counts = { player: 0, opponent: 0, piece: 0 }
  lastPieceLine = -99
  lastLine = -99
  used = new Set<string>()
  playerLines: string[] = []
  lastEcho = -99
  // running context, updated on every move (even silent ones)
  private moved = new Map<string, number>() // square -> how many times the piece standing there has moved
  private checkStreak = { w: 0, b: 0 }
  private quick = 0
  private evalHist: number[] = []
  private lastSpecial = -99
  private bitCount = 0 // set in the constructor: a rematch starts one stage in
  private lastBit = -99
  private memUsed = false
  private cd: Partial<Record<Ctx, number>> = {}
  private pending: { ply: number; text: string; by: 'player' | 'opponent' } | null = null
  constructor(private botId: BotId, public enabled: boolean, private nightmare: boolean, private memory: BotMemory = { losses: 0 }) { this.bitCount = memory.lastResult ? 1 : 0 }

  private observe(ev: SpeechEvent) {
    const f = ev.facts
    if (!f || !ev.from || !ev.toSquare) return
    const n = (this.moved.get(ev.from) ?? 0) + 1
    this.moved.delete(ev.from)
    if (f.capture) this.moved.delete(ev.toSquare)
    this.moved.set(ev.toSquare, n)
    const side = ev.byPlayer ? 'w' : 'b'
    this.checkStreak[side] = f.check ? this.checkStreak[side] + 1 : 0
    if (ev.byPlayer) this.quick = (ev.thinkMs ?? 9999) < 1500 ? this.quick + 1 : 0
    if (ev.evalForPlayer !== undefined) { this.evalHist.push(ev.evalForPlayer); if (this.evalHist.length > 10) this.evalHist.shift() }
  }

  private ctx(c: Ctx, ev: SpeechEvent, vars: Record<string, string | number> = {}): Spoken | null {
    const pool = CTX_LINES[this.botId][c]
    if (!pool?.length) return null
    let text = viLine(this.fresh(pool)!, this.botId)
    if (!text) return null
    for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v))
    this.cd[c] = ev.ply
    return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text }
  }
  private ok(c: Ctx, ev: SpeechEvent, gap: number) { return ev.ply - (this.cd[c] ?? -99) >= gap }

  /** Lines tied to specifics of this game. They run on their own small gates, so a long think or a fifth move by one piece gets noticed. */
  private special(ev: SpeechEvent): Spoken | null {
    if (ev.ply - this.lastSpecial < 3 || ev.tier >= 3 || ev.ply < 1) return null
    const f = ev.facts
    const r = Math.random()
    const hist = this.evalHist
    // answer to an earlier line
    const pd = this.pending
    if (pd && ev.ply > pd.ply && ev.ply - pd.ply <= 4) {
      if (pd.by === 'player') { const t = REPLIES_TO_PLAYER[this.botId]?.[pd.text]; if (t && r < 0.7) { this.pending = null; return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: t } } }
      else { const t = REPLIES_TO_BOT[this.botId]?.[pd.text]; if (t && r < 0.6) { this.pending = null; return { voice: 'player', text: t } } }
    }
    if (!this.memUsed && ev.ply >= 3 && ev.ply <= 9 && this.memory.lastResult && r < 0.5) {
      this.memUsed = true
      return this.ctx(this.memory.lastResult === 'win' ? 'memWon' : this.memory.lastResult === 'loss' ? 'memLost' : 'memDraw', ev)
    }
    if (ev.byPlayer && (ev.thinkMs ?? 0) > 20000 && this.ok('longThink', ev, 14) && r < 0.75) return this.ctx('longThink', ev)
    if (ev.byPlayer && this.quick >= 3 && this.ok('quick', ev, 16) && r < 0.6) { this.quick = 0; return this.ctx('quick', ev) }
    if (f && ev.toSquare) {
      const n = this.moved.get(ev.toSquare) ?? 0
      if (ev.byPlayer && n >= 4 && this.ok('repeat', ev, 12) && r < 0.6) return this.ctx('repeat', ev, { p: NAME[f.piece], n })
      if (!ev.byPlayer && n >= 5 && this.ok('repeatBot', ev, 14) && r < 0.4) return this.ctx('repeatBot', ev, { p: NAME[f.piece], n })
      if (f.check && this.checkStreak[ev.byPlayer ? 'w' : 'b'] >= 3 && this.ok('checks', ev, 10) && r < 0.8) return this.ctx('checks', ev)
      if (f.endgameNow && this.ok('lateGame', ev, 99) && r < 0.7) return this.ctx('lateGame', ev)
    }
    if (hist.length >= 6 && ev.evalForPlayer !== undefined) {
      const now = ev.evalForPlayer, mx = Math.max(...hist.slice(0, -1)), mn = Math.min(...hist.slice(0, -1))
      if (mx > 300 && now < 40 && this.ok('comeback', ev, 20) && r < 0.8) return this.ctx('comeback', ev)
      if (mn < -300 && now > -40 && this.ok('collapse', ev, 20) && r < 0.8) return this.ctx('collapse', ev)
    }
    if (ev.ply >= 6 && ev.ply - this.lastBit >= 14 && r < 0.4) {
      const stages = BITS[this.botId]
      const pool = stages[Math.min(this.bitCount, stages.length - 1)].map((l) => viLine(l, this.botId).split('{n}').join(String(Math.max(1, this.memory.losses + 1)))).filter((l) => !this.used.has(l))
      this.bitCount++; this.lastBit = ev.ply
      if (pool.length) return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: pick(pool) }
    }
    return null
  }

  private fresh(lines: string[]): string | undefined {
    const pool = lines.filter((l) => !this.used.has(l))
    return pool.length ? pick(pool) : pick(lines)
  }

  private opponentLine(ev: SpeechEvent): Spoken | null {
    for (const t of ev.triggers) {
      let cat = BOT_MAP[t]
      if (t === 'time60' || t === 'time10') cat = ev.botTrouble ? 'timeTrouble' : undefined
      if (t === 'flag') cat = ev.botTrouble ? 'losing' : 'winning'
      if (!cat) continue
      // late-game momentum can override: bot is clearly winning or losing
      if (ev.evalForPlayer !== undefined && ev.tier >= 2 && Math.abs(ev.evalForPlayer) > 500 && Math.random() < 0.35) cat = ev.evalForPlayer < 0 ? 'winning' : 'losing'
      if ((cat === 'capture' || cat === 'captured') && ev.facts?.captured && !ev.triggers.includes('queenTrade')) {
        const q = ev.facts.captured === 'q'
        if (q || Math.random() < 0.5) { const c = this.ctx(q ? (cat === 'capture' ? 'takeQ' : 'loseQ') : (cat === 'capture' ? 'capBy' : 'capOf'), ev, { p: NAME[ev.facts.captured] }); if (c) return c }
      }
      const nm = this.nightmare ? NM_LINES[this.botId][cat] : undefined
      const text = nm && Math.random() < 0.7 ? this.fresh(nm) : this.fresh(BOT_LINES[this.botId][cat])
      if (text) return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text }
    }
    return null
  }

  private playerLine(ev: SpeechEvent): Spoken | null {
    for (const t of ev.triggers) {
      const lines = PLAYER_LINES[t]
      if (!lines) continue
      let text = this.fresh(lines)!
      if (t === 'opening' && ev.openingName) text = [ev.openingName, viLine(text, 'player')].filter(Boolean).join('. ')
      return { voice: 'player', text }
    }
    return null
  }

  private pieceLine(ev: SpeechEvent): Spoken | null {
    if (ev.ply - this.lastPieceLine < 14) return null
    const f = ev.facts
    const cand: { piece: PK; trig: PieceTrig; sq?: string; duo?: 'fork' | 'pin' | 'pair' | 'qface' | 'qtrade' | 'qsac' }[] = []
    const sq = ev.toSquare
    if (f && ev.byPlayer) {
      if (f.fork) cand.push({ piece: 'n', trig: 'fork', sq, duo: 'fork' })
      if (f.pin && f.piece === 'b') cand.push({ piece: 'b', trig: 'pin', sq, duo: 'pin' })
      if (f.bishopPair) cand.push({ piece: 'b', trig: 'bishopPair', sq, duo: 'pair' })
      if (f.queenTrade) cand.push({ piece: 'q', trig: 'queenTrade', sq, duo: 'qtrade' })
      if (f.queensFace) cand.push({ piece: 'q', trig: 'queenFace', sq, duo: 'qface' })
      if (f.captured === 'q' && !f.queenTrade) cand.push({ piece: 'q', trig: 'queenSac', sq, duo: 'qsac' })
      if (f.promotion) cand.push({ piece: 'p', trig: 'promotion', sq })
      if (f.enPassant) cand.push({ piece: 'p', trig: 'enPassant', sq })
      if (f.sacrifice) cand.push({ piece: f.piece, trig: 'sacrifice', sq })
      if (f.castle) cand.push({ piece: f.piece === 'k' ? 'r' : f.piece, trig: 'castle', sq })
      if (f.check) cand.push({ piece: f.piece, trig: 'check', sq })
      if (f.openFile) cand.push({ piece: 'r', trig: 'openFile', sq })
      if (f.capture && f.piece !== 'p') cand.push({ piece: f.piece, trig: 'capture', sq })
      if (f.endgameNow) cand.push({ piece: 'k', trig: 'endgame', sq })
    } else if (f && !ev.byPlayer) {
      if (f.check) cand.push({ piece: 'k', trig: 'inCheck' })
      if (f.captured === 'p' && ev.tier >= 2) cand.push({ piece: 'p', trig: 'lost', sq })
      if (f.queenTrade) cand.push({ piece: 'q', trig: 'queenTrade', sq, duo: 'qtrade' })
      if (f.endgameNow) cand.push({ piece: 'k', trig: 'endgame' })
    }
    if (ev.triggers.includes('mateLoss')) cand.unshift({ piece: 'k', trig: 'mate' })
    if (ev.triggers.includes('mateWin') && ev.mateByPiece === 'q') cand.unshift({ piece: 'q', trig: 'mate' })
    if (f && f.capture && f.captured && !(f.piece === 'p' && ev.tier < 2)) {
      const key = f.piece + f.captured
      const pool = RIVALS[key]
      if (pool && Math.random() < 0.8) return { voice: 'piece', text: this.fresh(pool)!, piece: { t: f.piece, square: ev.toSquare ?? '' } }
    }
    for (const c of cand) {
      if (c.piece === 'p' && ev.tier < 2) continue // pawns speak only at big pawn moments
      let text: string | undefined
      if (c.duo === 'fork' || c.duo === 'pin' || c.duo === 'pair') text = pick(DUO_LINES[c.duo]).text
      else if (c.duo === 'qface') text = pick(QUEEN_DUO.face)
      else if (c.duo === 'qtrade') text = pick(QUEEN_DUO.trade)
      else if (c.duo === 'qsac') text = pick(QUEEN_DUO.sac)
      if (!text || Math.random() < 0.35) {
        const pool = PIECE_LINES[c.piece][c.trig]
        if (pool?.length) text = this.fresh(pool)
      }
      if (text) {
        const pc = c.duo === 'fork' ? 'n' : c.duo === 'pin' || c.duo === 'pair' ? 'b' : c.piece
        return { voice: 'piece', text, piece: { t: pc as PK, square: c.sq ?? '' } }
      }
    }
    return null
  }

  /** At most one line for this event; null if the gates, cooldowns or budget say silence. */
  consider(ev: SpeechEvent): Spoken | null {
    this.observe(ev)
    if (!this.enabled) return null
    if (!ev.force && ev.ply !== this.lastLine) {
      const sp = this.botId === 'monk' && Math.random() < 0.6 ? null : this.special(ev) // monk is sparse by design
      if (sp) { this.lastSpecial = ev.ply; return this.commit(sp, sp.voice === 'player' ? 'player' : 'opponent', ev) }
    }
    const gate = ev.force ?? TIER_P[ev.tier]
    if (Math.random() > gate) return null
    if (ev.ply === this.lastLine) return null
    const options: { v: 'player' | 'opponent' | 'piece'; s: Spoken }[] = []
    const p = this.playerLine(ev); if (p) options.push({ v: 'player', s: p })
    const o = this.opponentLine(ev)
    if (o) {
      // monk is sparse by design
      if (!(this.botId === 'monk' && Math.random() < 0.55)) options.push({ v: 'opponent', s: o })
    }
    const pc = this.pieceLine(ev); if (pc) options.push({ v: 'piece', s: pc })
    if (!options.length) return null
    // mirror echoes an earlier inner line as system text
    if (this.botId === 'mirror' && this.playerLines.length && ev.tier >= 1 && ev.ply - this.lastEcho > 8 && Math.random() < 0.3) {
      const text = pick(this.playerLines)
      this.lastEcho = ev.ply
      return this.commit({ voice: 'system', text: `> "${viLine(text, 'player')}"` }, 'opponent', ev)
    }
    const total = this.counts.player + this.counts.opponent + this.counts.piece
    let best = options[0]
    let bestW = -1
    for (const op of options) {
      const share = total ? this.counts[op.v] / total : 0
      const deficit = TARGET[op.v] - share
      const w = Math.max(0.05, deficit + 0.35) * (op.v === 'player' ? 1.25 : 1) * Math.random()
      if (w > bestW) { bestW = w; best = op }
    }
    return this.commit(best.s, best.v, ev)
  }

  private commit(s: Spoken, v: 'player' | 'opponent' | 'piece', ev: SpeechEvent): Spoken | null {
    const text = viLine(s.text, s.voice === 'player' ? 'player' : s.voice === 'piece' ? s.piece?.t ?? '' : this.botId)
    if (!text) return null // a Vietnamese line of '' means this speaker says nothing here
    this.counts[v]++
    this.used.add(s.text)
    this.lastLine = ev.ply
    if (v === 'piece') this.lastPieceLine = ev.ply
    if (s.voice === 'player') this.playerLines.push(s.text)
    this.pending = s.voice === 'piece' ? this.pending : { ply: ev.ply, text: s.text, by: s.voice === 'player' ? 'player' : 'opponent' }
    return { ...s, text }
  }

  declineLine(): Spoken { return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: viLine(pick(BOT_DECLINE[this.botId]), this.botId) } }
  botLine(cat: BotCat): Spoken { return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: viLine(pick(BOT_LINES[this.botId][cat]), this.botId) } }
}
