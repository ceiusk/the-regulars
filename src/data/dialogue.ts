import type { BotId } from './story'
import { LINES } from './lines'

export type BotCat = 'intro' | 'rematch' | 'capture' | 'captured' | 'giveCheck' | 'receiveCheck' | 'blunder' | 'punish' | 'timeTrouble' | 'winning' | 'losing' | 'draw'
export const BOT_CATS: BotCat[] = ['intro', 'rematch', 'capture', 'captured', 'giveCheck', 'receiveCheck', 'blunder', 'punish', 'timeTrouble', 'winning', 'losing', 'draw']

type L = Record<BotCat, string[]>

export const BOT_LINES: Record<BotId, L> = LINES

export const BOT_DECLINE: Record<BotId, string[]> = {
  intern: ['I can still win this. Maybe.', 'No draw. Not yet.'],
  gremlin: ['Not yet.', 'Draw? I want the whole pudding.'],
  accountant: ['declined. the books say otherwise.', 'not at this balance.'],
  monk: ['no.', '...'],
  sumo: ['no, thank you. i push on.', 'again. no.'],
  queen: ['no. i have time.', 'decline. play.'],
  mirror: ['draw declined.', 'request denied.'],
}

export type Trigger =
  | 'start' | 'opening' | 'captureByPlayer' | 'captureByBot' | 'checkByPlayer' | 'checkByBot'
  | 'playerBlunder' | 'botBlunder' | 'sacrifice' | 'queenTrade' | 'promotion' | 'castling'
  | 'enPassant' | 'endgame' | 'time60' | 'time10' | 'flag' | 'mateWin' | 'mateLoss' | 'draw' | 'resign'

export const PLAYER_LINES: Record<Trigger, string[]> = {
  start: ['breathe.', 'air-con is nice.', 'fine. one game.', 'sit. move.'],
  opening: ['book enough.', 'familiar.', 'nothing strange yet.'],
  captureByPlayer: ['take her.', 'that was free.', 'mine.', 'one less.', 'ok. that works.'],
  captureByBot: ['not yet.', 'fine. take it.', 'that hurt.', 'noted.', 'trade accepted.'],
  checkByPlayer: ['there.', 'move the king.', 'check. keep going.', 'now run.'],
  checkByBot: ['careful.', 'ok. calm.', 'block. breathe.', 'not dead yet.'],
  playerBlunder: ['no.', 'that was wrong.', 'idiot move.', 'i saw it too late.'],
  botBlunder: ['that was free.', 'did they just...', 'take it. quietly.', 'ok. thanks.'],
  sacrifice: ['worth it.', 'it was a gift. sort of.', 'not yet. wait.', 'trust it.'],
  queenTrade: ['queens off. quieter.', 'trade. fine.', 'goodbye, queen.'],
  promotion: ['made it.', 'one step from nothing.', 'queen. again.'],
  castling: ['king tucked in.', 'safe. for now.', 'breathe.'],
  enPassant: ['that is a real rule.', 'quietly. in passing.', 'small trick.'],
  endgame: ['thin board. think.', 'few pieces. clear head.', 'endgame. clock.'],
  time60: ['clock.', 'a minute. move.', 'less thinking.'],
  time10: ['clock!', 'ten seconds. just move.', 'breathe. move.'],
  flag: ['too slow.', 'clock won.', 'time. gone.'],
  mateWin: ['that is it.', 'done.', 'mate. quiet.'],
  mateLoss: ['missed it.', 'i saw it too late.', 'ok. again.'],
  draw: ['close enough. no, not that.', 'even.', 'fair.'],
  resign: ['enough.', 'not this one.', 'ok. out.'],
}
// "close enough." is reserved for the Mirror ending; keep it out of in-game pools.
PLAYER_LINES.draw = ['even.', 'fair.', 'split it.']
