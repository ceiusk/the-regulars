// All story content lives here.
export type BotId = 'intern' | 'gremlin' | 'accountant' | 'monk' | 'sumo' | 'queen' | 'mirror'

export interface StoryEntry {
  id: BotId
  name: string
  chapter: string
  subtitle: string
  rating: number
  introLine: string
  playerWinLine: string
  playerLoseLine: string
  rematchLine: string
}

export const STORY: StoryEntry[] = [
  { id: 'intern', name: 'Intern', chapter: 'CH.1', subtitle: 'Counter duty', rating: 400,
    introLine: 'Midnight shift. Again.', playerWinLine: 'My break starts now. Perfect.',
    playerLoseLine: 'Counter duty is not that bad.', rematchLine: "Counter's quiet. One more." },
  { id: 'gremlin', name: 'Gremlin', chapter: 'CH.2', subtitle: 'Double pudding', rating: 800,
    introLine: 'Loser pays for pudding.', playerWinLine: 'Rematch. Double pudding.',
    playerLoseLine: "Yes. Pudding's mine.", rematchLine: 'Rematch. No excuses.' },
  { id: 'accountant', name: 'Accountant', chapter: 'CH.3', subtitle: 'Snack fund', rating: 1200,
    introLine: 'Snack fund is short again.', playerWinLine: 'Noted. New regular, dangerous.',
    playerLoseLine: 'Settled. Mine.', rematchLine: "Ledger's open." },
  { id: 'monk', name: 'Monk', chapter: 'CH.4', subtitle: 'The wobbly table', rating: 1600,
    introLine: "Table's fixed.", playerWinLine: 'Good game.',
    playerLoseLine: 'Again sometime.', rematchLine: '...' },
  { id: 'sumo', name: 'Sumo', chapter: 'CH.5', subtitle: 'Good push', rating: 1800,
    introLine: "Gym's closed. One game.", playerWinLine: 'Good push.',
    playerLoseLine: 'Again. Heavier.', rematchLine: "Gym's still closed." },
  { id: 'queen', name: 'Queen', chapter: 'CH.6', subtitle: 'Deadline', rating: 2000,
    introLine: "Chapter's due tomorrow. Sit.", playerWinLine: "Deadline can wait. Mirror's yours.",
    playerLoseLine: 'Back to proofs.', rematchLine: 'Proofs can wait ten minutes.' },
  { id: 'mirror', name: 'Mirror', chapter: 'CH.7', subtitle: 'Data updated', rating: 2400,
    introLine: 'MIRROR.EXE / data loaded.', playerWinLine: 'Result saved.',
    playerLoseLine: 'Data updated.', rematchLine: 'Data loaded.' },
]

export const storyOf = (id: BotId): StoryEntry => STORY.find((s) => s.id === id)!

export const MIRROR_LOCKED_TEXT = 'beat queen first. it eats electricity.'
export const SIGN_TEXT = ['CHESS', 'MANGA', 'AIR-CON']

// First Mirror win only, shown on the result page in this order.
export const MIRROR_ENDING = {
  system: 'result saved.',
  panelCaption: 'the old printer prints the score sheet. intern pins it to the whiteboard.',
  rankingName: 'YUO',
  inner: 'close enough.',
}


export const STAMP_TEXT: Record<BotId, string> = {
  intern: 'Win by checkmate',
  gremlin: 'Rapid win with under 30s left',
  accountant: 'Win with over 2 min on your clock (rapid)',
  monk: 'Win in an endgame: queens off, 12 pieces or fewer',
  sumo: 'Win without losing your queen',
  queen: 'Checkmate with queen',
  mirror: 'Win with the mirror',
}
