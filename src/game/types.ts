import type { BotId } from '../data/story'
import type { Color } from 'chess.js'

export type Mode = 'normal' | 'rapid' | 'nightmare'
export type ColorPref = 'w' | 'b' | 'random'
export type PK = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Result = 'win' | 'loss' | 'draw'

export interface PieceComp { t: PK; atk: boolean; x: number; y: number; s: number; r: number }

export interface Spoken {
  voice: 'player' | 'opponent' | 'piece' | 'system'
  text: string
  piece?: { t: PK; square: string }
}

export interface Cut {
  id: number
  tier: 1 | 2 | 3
  sfx: string
  square: string
  mover: Color
  attacker: PK
  victim?: PK
  line?: Spoken
  title?: string // tier 3: chapter title
  sub?: string // tier 3: mate name / result text
  comp?: PieceComp[]
  flag?: boolean
  flagSide?: 'player' | 'bot'
  otherClockMs?: number
  nightmare?: boolean
  oppName?: string
  quiet?: boolean
  kind?: 'capture' | 'solo' | 'check' | 'promo' | 'mate' // how the 3D stage stages it
  panels?: 1 | 2 | 3
  from?: string
}

export interface GameStats {
  captures: number
  sacrifices: number
  longestThinkMs: number
  totalThinkMs: number
  playerMoves: number
  pawnMoves: number
  queenTradePly: number | null
  endgamePly: number | null
  lostQueen: boolean
  queenSacByPlayer: boolean
  evalLoss: number // total centipawn loss for the player
  evalLossMoves: number
  timeLeftMs: number | null
  pieceMoves: Record<string, number>
  playerCaptures: number
  playerSacs: number
}

export interface ScoreEntry {
  id: string
  chapterNo: number
  botId: BotId
  result: Result
  reason: string
  title: string
  playstyle: string
  date: number
  color: Color
  mode: Mode
  moves: string[]
  finalFen: string
  openingFen: string
  turningFen: string
  turningSq: string
  openingName: string
  mateName?: string
  sfx: string
  stats: { captures: number; sacrifices: number; longestThinkMs: number; accuracy: number; plies: number }
  newStamp?: boolean
  mirrorEnding?: boolean
  comp?: PieceComp[]
  flag?: boolean
  matingPiece?: PK
  hp?: number // nightmare only: health left at the end (0-10, half-hearts)
}
