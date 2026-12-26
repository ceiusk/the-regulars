import { getItem, setItem, removeItem, keysWithPrefix } from '../platform/storage'
import type { BotId } from '../data/story'
import type { ScoreEntry, ColorPref, Mode } from './types'
import type { MirrorStyle } from '../engine/engine'

const NS = 'panelmate'
const key = (k: string) => `${NS}.${k}`

function read<T>(k: string, def: T): T {
  try {
    const raw = getItem(key(k))
    return raw ? ({ ...(typeof def === 'object' && !Array.isArray(def) ? def : {}), ...JSON.parse(raw) } as T) : def
  } catch { return def }
}
function readRaw<T>(k: string, def: T): T {
  try { const raw = getItem(key(k)); return raw ? (JSON.parse(raw) as T) : def } catch { return def }
}
function write(k: string, v: unknown) {
  setItem(key(k), JSON.stringify(v))
}

export type BoardStyle = '25' | '3d' | '2d'
export interface Settings { sound: boolean; haptics: boolean; intensity: 'full' | 'reduced'; dialogue: boolean; board3d: boolean; boardStyle: BoardStyle }
const prefersReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const DEFAULT_SETTINGS: Settings = { sound: true, haptics: true, intensity: prefersReduced ? 'reduced' : 'full', dialogue: true, board3d: true, boardStyle: '25' }

export const getSettings = (): Settings => {
  const raw = read<Partial<Settings>>('settings', {})
  // saves from before board styles only knew the 3D on/off switch: keep an explicit OFF as the flat board
  const rawStyle = raw.boardStyle
  const boardStyle = rawStyle === '3d' ? '3d' : '25'
  return { ...DEFAULT_SETTINGS, ...raw, boardStyle }
}
export const saveSettings = (s: Settings) => write('settings', s)

export type BotFlags = Record<BotId, { met: boolean; beaten: boolean }>
const emptyFlags = (): BotFlags => ({
  intern: { met: false, beaten: false }, gremlin: { met: false, beaten: false }, accountant: { met: false, beaten: false },
  monk: { met: false, beaten: false }, sumo: { met: false, beaten: false }, queen: { met: false, beaten: false }, mirror: { met: false, beaten: false },
})
export const getFlags = (): BotFlags => ({ ...emptyFlags(), ...readRaw<Partial<BotFlags>>('bots', {}) })
export const saveFlags = (f: BotFlags) => write('bots', f)

export type Stamps = Partial<Record<BotId, boolean>>
export const getStamps = (): Stamps => readRaw<Stamps>('stamps', {})
export const saveStamps = (s: Stamps) => write('stamps', s)

export const getScorebook = (): ScoreEntry[] => readRaw<ScoreEntry[]>('scorebook', []).map((e) => ({ ...e, mode: (e.mode as string) === 'nightmare' ? 'midnight' : e.mode }))
export const addEntry = (e: ScoreEntry) => write('scorebook', [...getScorebook(), e])

export const getChapterCounter = (): number => readRaw<number>('chapter', 0)
export const nextChapter = (): number => { const n = getChapterCounter() + 1; write('chapter', n); return n }

export const getMirrorEndingSeen = (): boolean => readRaw<boolean>('mirrorEndingSeen', false)
export const setMirrorEndingSeen = () => write('mirrorEndingSeen', true)
export const getInternNoteOverride = (): string => readRaw<string>('internNoteOverride', '')
export const setInternNoteOverride = (s: string) => write('internNoteOverride', s)

export interface Prefs { mode: Mode; color: ColorPref }
export const getPrefs = (): Prefs => { const p = read<Prefs>('prefs', { mode: 'normal', color: 'w' }); if ((p.mode as string) === 'nightmare') p.mode = 'midnight'; return p }
export const savePrefs = (p: Prefs) => write('prefs', p)

export interface MirrorData {
  games: number
  openings: { w: string[][]; b: string[][] } // player's games by the color the player had
  captures: number
  moves: number
  sacs: number
  pieceMoves: Record<string, number>
  queenTradeGames: number
  thinkTotalMs: number
  thinkCount: number
}
export const emptyMirror = (): MirrorData => ({ games: 0, openings: { w: [], b: [] }, captures: 0, moves: 0, sacs: 0, pieceMoves: {}, queenTradeGames: 0, thinkTotalMs: 0, thinkCount: 0 })
export const getMirror = (): MirrorData => ({ ...emptyMirror(), ...readRaw<Partial<MirrorData>>('mirror', {}) })
export const saveMirror = (m: MirrorData) => write('mirror', m)

export function mirrorStyle(m: MirrorData): MirrorStyle {
  const g = Math.max(1, m.moves)
  return {
    openings: m.openings,
    captureFreq: Math.min(1, (m.captures / g) * 3),
    sacFreq: Math.min(1, (m.sacs / g) * 12),
    pieceMoves: m.pieceMoves,
    queenTrade: m.games ? m.queenTradeGames / m.games : 0,
  }
}
export const mirrorAvgThink = (m: MirrorData): number => (m.thinkCount ? m.thinkTotalMs / m.thinkCount : 2200)

export function resetAll() {
  keysWithPrefix(NS + '.').forEach(removeItem)
}

/** In-progress game, written after every move so a reload or a page kill resumes it. */
export interface SavedGame { botId: string; mode: string; pc: 'w' | 'b'; pgn: string; clock: { w: number; b: number }; recs: unknown[]; stats: unknown; turningIdx: number; endgame: boolean; lastCapturePly: number; playerThinks: number[]; hp?: number; drawOffers?: number; lastOfferPly?: number; lowStreak?: number; bitter?: boolean; grudge?: number; mirror: unknown }
export const getGame = (): SavedGame | null => { const g = read<SavedGame | null>('game', null); if (g && (g.mode as string) === 'nightmare') g.mode = 'midnight'; return g }
export const saveGame = (g: SavedGame) => write('game', g)
export const clearGame = () => removeItem(key('game'))
