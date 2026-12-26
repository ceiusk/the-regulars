import { NM_LINES } from '../data/midnight'
import { viLine } from '../data/vi'
import { getLang } from '../i18n'
import { BOT_LINES, BOT_DECLINE, PLAYER_LINES } from '../data/dialogue'
import type { BotCat, Trigger } from '../data/dialogue'
import { CTX_LINES, BITS, REPLIES_TO_PLAYER, REPLIES_TO_BOT } from '../data/banter'
import type { Ctx } from '../data/banter'
import type { BotId } from '../data/story'
import type { PK, Spoken } from './types'
import type { MoveFacts } from './moveFacts'
import { isThirdInWindow } from './countedRepeat'

const TIER_P = [0.05, 0.22, 0.65, 1]
const TARGET = { player: 0.4, opponent: 0.6 }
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
  counts = { player: 0, opponent: 0 }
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
  // counted-repeat tracking (Queen 64 / Accountant 64 / Mirror 63)
  private pieceIds = new Map<string, number>()
  private nextPieceId = 1
  private pieceTotalMoves = new Map<number, number>()
  private playerMovePieceIds: string[] = []
  private firedCounted = new Set<number>()
  private lastCountedPly = -99
  private lastCountedCandidate: { id: number; total: number; piece: PK } | null = null
  constructor(private botId: BotId, public enabled: boolean, private midnight: boolean, private memory: BotMemory = { losses: 0 }) { this.bitCount = memory.lastResult ? 1 : 0 }

  private observe(ev: SpeechEvent) {
    const f = ev.facts
    if (!f || !ev.from || !ev.toSquare) return
    const n = (this.moved.get(ev.from) ?? 0) + 1
    this.moved.delete(ev.from)
    if (f.capture) this.moved.delete(ev.toSquare)
    this.moved.set(ev.toSquare, n)
    // counted-repeat identity tracking (player moves only)
    if (ev.byPlayer && ev.from && ev.toSquare && f.piece) {
      let id = this.pieceIds.get(ev.from)
      if (id === undefined) id = this.nextPieceId++
      this.pieceIds.delete(ev.from)
      if (f.capture) this.pieceIds.delete(ev.toSquare)
      this.pieceIds.set(ev.toSquare, id)
      const total = (this.pieceTotalMoves.get(id) ?? 0) + 1
      this.pieceTotalMoves.set(id, total)
      this.playerMovePieceIds.push(String(id))
      if (this.playerMovePieceIds.length > 10) this.playerMovePieceIds.shift()
      this.lastCountedCandidate = { id, total, piece: f.piece }
    } else if (ev.byPlayer) {
      this.lastCountedCandidate = null
    }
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
    for (const [k, v] of Object.entries(vars)) {
      if (k === 'p') {
        const name = String(v)
        text = text.replace(/\{p\}/g, (_m, off) => {
          const atStart = off === 0 || (text[off - 1] === ' ' && (off < 2 || '.?!'.includes(text[off - 2])))
          return atStart ? name.charAt(0).toUpperCase() + name.slice(1) : name
        })
      } else {
        text = text.split(`{${k}}`).join(String(v))
      }
    }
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
    // counted repeat (Queen 64 / Accountant 64 / Mirror 63): same individual piece 3rd time in rolling 10 player moves
    if (ev.byPlayer && (this.botId === 'queen' || this.botId === 'accountant' || this.botId === 'mirror') && this.lastCountedCandidate) {
      const cand = this.lastCountedCandidate
      const idx = this.playerMovePieceIds.length - 1
      if (isThirdInWindow(this.playerMovePieceIds, idx, 10) && !this.firedCounted.has(cand.id) && ev.ply - this.lastCountedPly >= 8 && this.ok('repeat', ev, 8)) {
        const pool = CTX_LINES[this.botId].repeat
        const countedLine = pool?.find((l) => l.includes('{n}')) ?? pool?.[0]
        if (countedLine) {
          const piece = cand.piece
          const name = NAME[piece]
          let text = viLine(countedLine, this.botId)
          if (text) {
            const atStart = countedLine.startsWith('{p}')
            const pname = atStart ? name.charAt(0).toUpperCase() + name.slice(1) : name
            text = text.split('{p}').join(pname).split('{n}').join(String(cand.total))
            this.firedCounted.add(cand.id)
            this.lastCountedPly = ev.ply
            this.cd.repeat = ev.ply
            return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text }
          }
        }
      }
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
      const nm = this.midnight ? NM_LINES[this.botId][cat] : undefined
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
    const options: { v: 'player' | 'opponent'; s: Spoken }[] = []
    const p = this.playerLine(ev); if (p) options.push({ v: 'player', s: p })
    const o = this.opponentLine(ev)
    if (o) {
      // monk is sparse by design
      if (!(this.botId === 'monk' && Math.random() < 0.55)) options.push({ v: 'opponent', s: o })
    }
    if (!options.length) return null
    // mirror echoes an earlier inner line as system text
    if (this.botId === 'mirror' && this.playerLines.length && ev.tier >= 1 && ev.ply - this.lastEcho > 8 && Math.random() < 0.3) {
      const text = pick(this.playerLines)
      this.lastEcho = ev.ply
      return this.commit({ voice: 'system', text: `> "${viLine(text, 'player')}"` }, 'opponent', ev)
    }
    const total = this.counts.player + this.counts.opponent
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

  private commit(s: Spoken, v: 'player' | 'opponent', ev: SpeechEvent): Spoken | null {
    const text = viLine(s.text, s.voice === 'player' ? 'player' : this.botId)
    if (!text) return null // a Vietnamese line of '' means this speaker says nothing here
    this.counts[v]++
    this.used.add(s.text)
    this.lastLine = ev.ply
    if (s.voice === 'player') this.playerLines.push(s.text)
    this.pending = { ply: ev.ply, text: s.text, by: s.voice === 'player' ? 'player' : 'opponent' }
    return { ...s, text }
  }

  declineLine(): Spoken { return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: viLine(pick(BOT_DECLINE[this.botId]), this.botId) } }
  botLine(cat: BotCat): Spoken { return { voice: this.botId === 'mirror' ? 'system' : 'opponent', text: viLine(pick(BOT_LINES[this.botId][cat]), this.botId) } }
}
