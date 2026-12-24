// All story content lives here.
export type BotId = 'intern' | 'gremlin' | 'accountant' | 'monk' | 'sumo' | 'queen' | 'mirror'

export interface StoryEntry {
  id: BotId
  name: string
  chapter: string
  subtitle: string
  rating: number
  stickyNoteBefore: string
  stickyNoteAfter: string
  introLine: string
  playerWinLine: string
  playerLoseLine: string
  rematchLine: string
}

export const STORY: StoryEntry[] = [
  { id: 'intern', name: 'Intern', chapter: 'CH.1', subtitle: 'counter duty', rating: 400,
    stickyNoteBefore: 'on shift till midnight.', stickyNoteAfter: 'lost to the new guy. again.',
    introLine: "counter's mine till midnight. make it quick.", playerWinLine: 'my break starts now. perfect.',
    playerLoseLine: 'counter duty is not that bad.', rematchLine: "counter's quiet. one more." },
  { id: 'gremlin', name: 'Gremlin', chapter: 'CH.2', subtitle: 'double pudding', rating: 800,
    stickyNoteBefore: 'owes 3 puddings.', stickyNoteAfter: 'rematch. double pudding.',
    introLine: 'pudding on it.', playerWinLine: 'double pudding. rematch.',
    playerLoseLine: 'pudding secured.', rematchLine: 'pudding. double.' },
  { id: 'accountant', name: 'Accountant', chapter: 'CH.3', subtitle: 'snack fund', rating: 1200,
    stickyNoteBefore: 'auditing snack fund.', stickyNoteAfter: 'new regular. watch the snack fund.',
    introLine: 'snack fund is short three puddings.', playerWinLine: 'noted. new regular, dangerous.',
    playerLoseLine: 'balanced.', rematchLine: "ledger's open." },
  { id: 'monk', name: 'Monk', chapter: 'CH.4', subtitle: 'the wobbly table', rating: 1600,
    stickyNoteBefore: '', stickyNoteAfter: '',
    introLine: "table's fixed.", playerWinLine: 'good game.',
    playerLoseLine: 'again sometime.', rematchLine: '...' },
  { id: 'sumo', name: 'Sumo', chapter: 'CH.5', subtitle: 'good push', rating: 1800,
    stickyNoteBefore: 'gym closed today.', stickyNoteAfter: 'good push.',
    introLine: "gym's closed. one game.", playerWinLine: 'good push.',
    playerLoseLine: 'again. heavier.', rematchLine: "gym's still closed." },
  { id: 'queen', name: 'Queen', chapter: 'CH.6', subtitle: 'deadline', rating: 2000,
    stickyNoteBefore: 'deadline tomorrow.', stickyNoteAfter: 'deadline moved. rematch friday.',
    introLine: "chapter's due tomorrow. sit.", playerWinLine: "deadline can wait. mirror's yours.",
    playerLoseLine: 'back to proofs.', rematchLine: 'proofs can wait ten minutes.' },
  { id: 'mirror', name: 'Mirror', chapter: 'CH.7', subtitle: 'data updated', rating: 2400,
    stickyNoteBefore: 'do not turn on. electricity.', stickyNoteAfter: 'data updated.',
    introLine: 'MIRROR.EXE / data loaded.', playerWinLine: 'result saved.',
    playerLoseLine: 'data updated.', rematchLine: 'data loaded.' },
]

export const storyOf = (id: BotId): StoryEntry => STORY.find((s) => s.id === id)!

export const MIRROR_LOCKED_TEXT = 'beat queen first. it eats electricity.'
export const SIGN_TEXT = ['CHESS', 'MANGA', 'AIR-CON']
// Monk's "after" note is only a small plant doodle (rendered by the card, no text).
export const MONK_PLANT_NOTE = true

// First Mirror win only, shown on the result page in this order.
export const MIRROR_ENDING = {
  system: 'result saved.',
  panelCaption: 'the old printer prints the score sheet. intern pins it to the whiteboard.',
  rankingName: 'YUO',
  inner: 'close enough.',
  internNoteAfter: 'same time tomorrow.',
}

export function stickyNote(id: BotId, beaten: boolean, mirrorEndingSeen: boolean): string {
  if (id === 'intern' && mirrorEndingSeen) return MIRROR_ENDING.internNoteAfter
  const s = storyOf(id)
  return beaten ? s.stickyNoteAfter : s.stickyNoteBefore
}

export const STAMP_TEXT: Record<BotId, string> = {
  intern: 'win by checkmate',
  gremlin: 'win with under 30s on your clock (rapid)',
  accountant: 'win with over 2 min on your clock (rapid)',
  monk: 'win in an endgame: queens off, 12 pieces or fewer',
  sumo: 'win without losing your queen',
  queen: 'checkmate queen',
  mirror: 'beat mirror',
}
