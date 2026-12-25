import { Chess } from 'chess.js'
import type { Move, Color } from 'chess.js'
import { evaluate, VAL, DEFAULT_WEIGHTS } from './evaluate'
import type { Weights } from './evaluate'
import { BOTS } from '../data/bots'
import type { Bias } from '../data/bots'
import type { BotId } from '../data/story'

export interface MirrorStyle {
  // player's first plies as {white,black}; each entry is the SAN list of the first 12 plies of a game
  openings: { w: string[][]; b: string[][] }
  captureFreq: number
  sacFreq: number
  pieceMoves: Record<string, number>
  queenTrade: number
}

export interface MoveRequest {
  id: number
  type: 'move'
  fen: string
  botId: BotId
  history: string[] // SANs so far
  panic?: boolean
  nightmare?: boolean
  /** the player turned down this bot's draw offer: attack harder, trade less */
  bitter?: boolean
  /** 0-100: how much of the bitter attack bias applies (the bot's temperament times how sore it is); undefined means all of it */
  grudge?: number
  mirror?: MirrorStyle
}
export interface EvalRequest { id: number; type: 'eval'; fen: string }
export interface GradeRequest { id: number; type: 'grade'; fen: string; move: { from: string; to: string; promotion?: string }; timeMs: number }
export type EngineRequest = MoveRequest | EvalRequest | GradeRequest
export interface EngineResponse {
  id: number
  move?: { from: string; to: string; promotion?: string; san: string }
  score: number // white pov cp
  source?: 'search' | 'book' | 'blunder'
  /** grade replies: centipawns lost against the best move (mover's pov); undefined when the search ran out of time */
  loss?: number
  best?: number // mover's pov, cp
  played?: number
}

const INF = 1_000_000
const MATE = 100_000

interface Ctx { deadline: number; stopped: boolean; nodes: number; weights: Weights }

function orderScore(m: Move): number {
  let s = 0
  if (m.captured) s += 10 * VAL[m.captured] - VAL[m.piece] + 1000
  if (m.promotion) s += 8000 + VAL[m.promotion]
  if (m.san.endsWith('+') || m.san.endsWith('#')) s += 60
  return s
}
const ordered = (c: Chess): Move[] => c.moves({ verbose: true }).sort((a, b) => orderScore(b) - orderScore(a))

function quiesce(c: Chess, alpha: number, beta: number, ctx: Ctx, qd: number): number {
  if ((++ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) ctx.stopped = true
  if (ctx.stopped) return 0
  const stand = evaluate(c, ctx.weights)
  if (qd <= 0 || stand >= beta) return stand
  if (stand > alpha) alpha = stand
  const caps = c.moves({ verbose: true }).filter((m) => m.captured || m.promotion).sort((a, b) => orderScore(b) - orderScore(a))
  for (const m of caps) {
    c.move({ from: m.from, to: m.to, promotion: m.promotion })
    const s = -quiesce(c, -beta, -alpha, ctx, qd - 1)
    c.undo()
    if (s >= beta) return s
    if (s > alpha) alpha = s
  }
  return alpha
}

function negamax(c: Chess, depth: number, alpha: number, beta: number, ply: number, ctx: Ctx): number {
  if ((++ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) ctx.stopped = true
  if (ctx.stopped) return 0
  if (c.isInsufficientMaterial()) return 0
  if (depth <= 0) return quiesce(c, alpha, beta, ctx, 5)
  const moves = ordered(c)
  if (!moves.length) return c.inCheck() ? -MATE + ply : 0
  let best = -INF
  for (const m of moves) {
    c.move({ from: m.from, to: m.to, promotion: m.promotion })
    const s = -negamax(c, depth - 1, -beta, -alpha, ply + 1, ctx)
    c.undo()
    if (ctx.stopped) return 0
    if (s > best) best = s
    if (s > alpha) alpha = s
    if (alpha >= beta) break
  }
  return best
}

interface RootScore { m: Move; score: number; exact: boolean }

function searchRoot(c: Chess, maxDepth: number, timeMs: number, weights: Weights, margin: number): RootScore[] {
  // depth 1 may overrun the budget (it always finishes, so there is always a real move to play); deeper depths stop at the deadline
  const t0 = Date.now()
  const ctx: Ctx = { deadline: Infinity, stopped: false, nodes: 0, weights }
  let moves = ordered(c)
  let last: RootScore[] = moves.map((m) => ({ m, score: 0, exact: false }))
  for (let d = 1; d <= maxDepth; d++) {
    if (d === 2) { if (Date.now() > t0 + timeMs) break; ctx.deadline = t0 + timeMs }
    const res: RootScore[] = []
    let best = -INF
    for (const m of moves) {
      c.move({ from: m.from, to: m.to, promotion: m.promotion })
      let s: number
      let exact = true
      if (!res.length) s = -negamax(c, d - 1, -INF, INF, 1, ctx)
      else {
        const a = best - margin - 1
        s = -negamax(c, d - 1, -INF, -a, 1, ctx)
        exact = s > a
      }
      c.undo()
      if (ctx.stopped) break
      res.push({ m, score: s, exact })
      if (s > best) best = s
    }
    if (ctx.stopped) break
    last = res
    res.sort((a, b) => b.score - a.score)
    moves = res.map((r) => r.m)
    if (best > MATE - 100) break
  }
  return last
}

const isSac = (c: Chess, m: Move): boolean => {
  // moving piece lands where the enemy can take it and is worth well more than what it took
  if (m.piece === 'k' || m.piece === 'p') return false
  const gain = m.captured ? VAL[m.captured] : 0
  if (VAL[m.piece] - gain < 200) return false
  return c.isAttacked(m.to, c.turn())
}

/** Bitter bots favour checks, sacrifices and pawn storms, whatever their own taste. */
const bitterBias = (b: Bias, k = 1): Bias => ({ ...b, check: Math.max(b.check, 0) + 90 * k, sac: b.sac, pawnPush: b.pawnPush + 40 * k, capture: b.capture + 30 * k })

function styleBonus(c: Chess, m: Move, botId: BotId, mirror?: MirrorStyle, bitter?: boolean, k = 1): number {
  const b = bitter ? bitterBias(BOTS[botId].bias, k) : BOTS[botId].bias
  const us = c.turn()
  let s = 0
  if (m.san.endsWith('+') || m.san.endsWith('#')) s += b.check
  if (m.captured) s += b.capture
  if (m.piece === 'q') s += b.queenMove
  if (b.pawnPush && m.piece === 'p') {
    const ek = c.board().flat().find((p) => p && p.type === 'k' && p.color !== us)
    const kFile = ek ? 'abcdefgh'.indexOf(ek.square[0]) : 4
    const f = 'abcdefgh'.indexOf(m.to[0])
    if (Math.abs(f - kFile) <= 3) {
      const rank = Number(m.to[1])
      const adv = us === 'w' ? rank - 2 : 7 - rank
      s += b.pawnPush * (0.5 + adv * 0.25)
    } else s += b.pawnPush * 0.15
  }
  if (b.sac !== 0) {
    c.move({ from: m.from, to: m.to, promotion: m.promotion })
    const hung = m.piece !== 'k' && m.piece !== 'p' && VAL[m.piece] - (m.captured ? VAL[m.captured] : 0) >= 200 && c.isAttacked(m.to, us === 'w' ? 'b' : 'w')
    c.undo()
    if (hung) s += b.sac
  }
  if (bitter && m.piece !== 'k') { // pieces and captures that land beside the enemy king
    const ek = c.board().flat().find((p) => p && p.type === 'k' && p.color !== us)
    if (ek && Math.max(Math.abs(m.to.charCodeAt(0) - ek.square.charCodeAt(0)), Math.abs(Number(m.to[1]) - Number(ek.square[1]))) <= 2) s += (m.captured ? 70 : 40) * k
  }
  // fewer trades: an even swap of equal pieces is worth less to a bot that wants to win now
  if (bitter && m.captured && VAL[m.captured] >= VAL[m.piece] - 20 && m.captured !== 'p') s -= 40
  if (mirror) {
    if (m.captured) s += mirror.captureFreq * 35
    if (isSac(c, m)) s += mirror.sacFreq * 80
    const total = Object.values(mirror.pieceMoves).reduce((a, n) => a + n, 0) || 1
    s += ((mirror.pieceMoves[m.piece] ?? 0) / total) * 40
    if (m.captured === 'q' || (m.piece === 'q' && m.captured)) s += mirror.queenTrade * 40
  }
  return s
}

/** Return the player's own next move from a remembered opening, if the game still follows it. */
export function mirrorBookMove(history: string[], botColor: Color, style: MirrorStyle): string | undefined {
  if (history.length >= 12) return undefined
  // Mirror plays the opposite color of the one the player used in those games
  const lines = botColor === 'w' ? style.openings.w : style.openings.b
  const matches = lines.filter((l) => l.length > history.length && history.every((h, i) => l[i] === h))
  if (!matches.length) return undefined
  return matches[Math.floor(Math.random() * matches.length)][history.length]
}

export function chooseMove(req: MoveRequest): EngineResponse {
  const base = BOTS[req.botId]
  // nightmare: one ply deeper, no deliberate blunders, less noise; time cap stays so a move never takes long on a phone
  const cfg: typeof base = req.nightmare ? { ...base, depth: base.depth + 1, timeMs: Math.min(3200, Math.round(base.timeMs * 1.3)), blunder: 0, noise: Math.round(base.noise / 3), margin: Math.round(base.margin / 2) } : { ...base }
  // bitter: it thinks a little deeper and, among moves close to the best, prefers checks, captures and attacks near the king. The pool of acceptable moves is never widened, so it plays harder, not looser.
  const gk = req.grudge == null ? 1 : Math.max(0, Math.min(1, req.grudge / 100)) // how much of the attack bias applies
  if (req.bitter && gk > 0) {
    if (gk >= 0.4) { cfg.depth += 1; cfg.timeMs = Math.min(3200, Math.round(cfg.timeMs * 1.25)) }
    cfg.blunder *= 1 - 0.4 * gk
    cfg.noise = Math.round(cfg.noise * (1 - 0.4 * gk)) // less jitter, so the taste for checks and captures actually decides the pick
  }
  const c = new Chess(req.fen)
  const legal = c.moves({ verbose: true })
  if (!legal.length) return { id: req.id, score: 0 }
  const sign = c.turn() === 'w' ? 1 : -1
  const mirror = req.botId === 'mirror' ? req.mirror : undefined

  if (mirror) {
    const san = mirrorBookMove(req.history, c.turn(), mirror)
    const m = san && legal.find((l) => l.san === san)
    if (m && Math.random() < 0.85) return { id: req.id, move: { from: m.from, to: m.to, promotion: m.promotion, san: m.san }, score: 0, source: 'book' }
  }

  const roots = searchRoot(c, cfg.depth, cfg.timeMs, cfg.weights, Math.max(cfg.margin, cfg.sacWindow ?? 0))
  const exactRoots = roots.some((r) => r.exact) ? roots : roots.map((r) => ({ ...r, exact: true }))
  const topScore = Math.max(...exactRoots.filter((r) => r.exact).map((r) => r.score))
  const pool = exactRoots.filter((r) => r.exact && (r.score >= topScore - cfg.margin || (cfg.sacWindow && r.score >= topScore - cfg.sacWindow && isSac(c, r.m))))
  let pick = pool[0] ?? exactRoots[0]
  let bestVal = -INF
  for (const r of pool) {
    const v = r.score + styleBonus(c, r.m, req.botId, mirror, req.bitter, Math.min(1, gk * 1.6)) + (Math.random() - 0.5) * 2 * cfg.noise
    if (v > bestVal) { bestVal = v; pick = r }
  }
  let source: EngineResponse['source'] = 'search'
  const rate = cfg.blunder * (req.panic ? (req.botId === 'intern' ? 2.2 : req.botId === 'queen' ? 0 : 1) : 1)
  if (rate > 0 && Math.random() < rate && legal.length > 2) {
    // blunder injection: a random move that is not the top choice
    const others = legal.filter((m) => m.san !== pick.m.san)
    const m = others[Math.floor(Math.random() * others.length)]
    pick = { m, score: pick.score, exact: false }
    source = 'blunder'
  }
  return {
    id: req.id,
    move: { from: pick.m.from, to: pick.m.to, promotion: pick.m.promotion, san: pick.m.san },
    score: pick.score * sign,
    source,
  }
}

/** Neutral shallow evaluation, white point of view, used for swing detection. */
export function analyze(req: EvalRequest): EngineResponse {
  const c = new Chess(req.fen)
  const sign = c.turn() === 'w' ? 1 : -1
  const ctx: Ctx = { deadline: Date.now() + 500, stopped: false, nodes: 0, weights: DEFAULT_WEIGHTS }
  let s = negamax(c, 2, -INF, INF, 0, ctx)
  if (ctx.stopped) s = evaluate(c, DEFAULT_WEIGHTS)
  return { id: req.id, score: Math.max(-MATE, Math.min(MATE, s * sign)) }
}

/** How much worse the played move is than the best one, from one shared search per depth (so a sound move can never score a loss). Deeper pass is kept only if it finishes in time. */
export function grade(req: GradeRequest): EngineResponse {
  const c = new Chess(req.fen)
  const t0 = Date.now()
  let out: EngineResponse = { id: req.id, score: 0 }
  for (const childDepth of [1, 2]) {
    const ctx: Ctx = { deadline: t0 + (childDepth === 1 ? req.timeMs * 0.5 : req.timeMs), stopped: false, nodes: 0, weights: DEFAULT_WEIGHTS }
    let best = -INF
    for (const m of ordered(c)) {
      c.move({ from: m.from, to: m.to, promotion: m.promotion })
      const s = -negamax(c, childDepth, -INF, -(best - 1), 1, ctx)
      c.undo()
      if (ctx.stopped) break
      if (s > best) best = s
    }
    if (ctx.stopped) break
    c.move(req.move)
    const played = -negamax(c, childDepth, -INF, INF, 1, ctx)
    c.undo()
    if (ctx.stopped) break
    out = { id: req.id, score: 0, best, played, loss: Math.max(0, best - played) }
  }
  return out
}
