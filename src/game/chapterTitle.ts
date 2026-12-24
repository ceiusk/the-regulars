import type { BotId } from '../data/story'
import type { GameStats, Result } from './types'

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]

export interface TitleInput {
  result: Result
  reason: string // checkmate | flag | resign | stalemate | draw
  botId: BotId
  mateName?: string
  matingPiece?: string
  mateInCorner?: boolean
  stats: GameStats
  plies: number
  mode: 'normal' | 'rapid' | 'nightmare'
}

/** Chapter title from the decisive moment of the game. */
export function chapterTitle(i: TitleInput): string {
  const s = i.stats
  if (i.reason === 'flag') return i.result === 'win' ? 'thirty seconds left' : 'the clock won'
  if (i.reason === 'resign') return i.result === 'loss' ? 'a quiet exit' : 'the long walk out'
  if (i.result === 'draw') return pick(['the page left blank', 'nobody turned the page', 'even ink'])
  if (i.reason === 'checkmate') {
    if (i.result === 'win' && s.queenSacByPlayer) return 'the queen she gave away'
    if (i.mateInCorner) return 'mate in the corner'
    if (i.matingPiece === 'p') return 'pawn storm weather'
    if (i.matingPiece === 'r' && i.mateName?.includes('BACK')) return 'a quiet file'
    if (i.botId === 'gremlin') return 'the pudding game'
    if (i.botId === 'accountant') return 'the audit'
    if (i.botId === 'sumo') return 'pawn storm weather'
    if (i.botId === 'mirror') return 'data updated'
    if (i.botId === 'queen' && i.result === 'win') return 'deadline moved'
    if (i.plies < 30) return pick(['a short chapter', 'before the coffee cooled'])
    if (s.sacrifices >= 2) return 'worth the pudding'
    if (i.result === 'loss') return pick(['the ink ran out', 'one move too late'])
    return pick(['mate in the corner', 'a quiet file', 'last panel'])
  }
  return pick(['the page left blank', 'even ink'])
}

/** Playstyle title from the stats of the game. */
export function playstyleTitle(i: TitleInput, openingName: string): string {
  const s = i.stats
  if (i.result === 'win' && i.botId === 'accountant' && s.sacrifices === 0) return "The Accountant's Nightmare"
  if (s.sacrifices >= 2) return 'Pudding Gambler'
  if (i.mode === 'rapid' && (i.reason === 'flag' || (s.timeLeftMs !== null && s.timeLeftMs < 30000))) return 'Clock Criminal'
  if (s.queenTradePly !== null && s.queenTradePly < 24) return 'Queen Trader'
  if (s.endgamePly !== null && i.plies - s.endgamePly > 40) return 'Endgame Janitor'
  if (s.pawnMoves > s.playerMoves * 0.45 && s.playerCaptures <= 3) return 'Quiet Pusher'
  if (s.playerCaptures >= 8) return 'Counter Brawler'
  if (openingName.includes('gambit')) return 'Gambit Regular'
  if (s.longestThinkMs > 45000) return 'Slow Reader'
  return pick(['Air-Con Regular', 'Quiet Pusher', 'Back Room Walk-In'])
}
