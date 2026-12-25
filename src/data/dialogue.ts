import type { BotId } from './story'
import { LINES } from './lines'

export type BotCat = 'intro' | 'rematch' | 'capture' | 'captured' | 'giveCheck' | 'receiveCheck' | 'blunder' | 'punish' | 'timeTrouble' | 'winning' | 'losing' | 'draw'
export const BOT_CATS: BotCat[] = ['intro', 'rematch', 'capture', 'captured', 'giveCheck', 'receiveCheck', 'blunder', 'punish', 'timeTrouble', 'winning', 'losing', 'draw']

type L = Record<BotCat, string[]>

export const BOT_LINES: Record<BotId, L> = Object.fromEntries(Object.entries(LINES).map(([id, l]) => [id, Object.fromEntries(Object.entries(l).map(([c, ps]) => [c, ps.map((p) => p[0])]))])) as Record<BotId, L>

export const BOT_DECLINE: Record<BotId, string[]> = {
  intern: ['i can still win this. maybe.', 'no draw. my break is later.'],
  gremlin: ['no way!', 'draw?! pudding first!'],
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

export type PieceKey = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type PieceTrig = 'capture' | 'lost' | 'check' | 'sacrifice' | 'promotion' | 'castle' | 'fork' | 'pin' | 'endgame' | 'mate' | 'queenFace' | 'queenTrade' | 'queenSac' | 'inCheck' | 'enPassant' | 'bishopPair' | 'openFile'

export const PIECE_LINES: Record<PieceKey, Partial<Record<PieceTrig, string[]>>> = {
  p: {
    promotion: ['i am not small anymore.', 'we made it.', 'queen me.'],
    sacrifice: ['expendable. fine.', 'go. i will hold.', 'i was always going to.'],
    enPassant: ['the long way. in passing.', 'small, but legal.'],
    lost: ['i held the line.', 'tell the others.'],
    capture: ['small. brave. mine.', 'a pawn bites too.'],
  },
  n: {
    fork: ['fork. two for one.', 'jumped. both of you.', 'look at me. look.'],
    capture: ['hup. mine.', 'over the wall.', 'i jumped. i won.'],
    sacrifice: ['i jump. i fall. worth it.', 'proud to go.'],
    check: ['surprise.', 'from nowhere.'],
  },
  b: {
    pin: ['pinned. do not move.', 'one diagonal. enough.', 'i do not hurry.'],
    capture: ['from afar.', 'precise.', 'sniped.'],
    check: ['diagonal. no cover.', 'long range.'],
    bishopPair: ['two of us. you have none.', 'the pair stays.'],
    sacrifice: ['a calm exchange.', 'i accept.'],
  },
  r: {
    capture: ['my file.', 'mine. the file is mine.', 'territory.'],
    check: ['file is open. check.', 'no. mine.'],
    openFile: ['open file. finally.', 'give me the file.'],
    castle: ['home. wall up.', 'in position.'],
    sacrifice: ['a rook is a rook. go.', 'fine. take me.'],
  },
  q: {
    capture: ['mine.', 'i want more.', 'ambition.'],
    check: ['check. kneel.', 'look at me.'],
    queenFace: ['face to face. at last.', 'one of us goes.', 'i am the better queen.'],
    queenTrade: ['see you on the other side.', 'we trade. we both go.'],
    queenSac: ['for the crown. go.', 'they will remember it.'],
    mate: ['it is done. mine.'],
  },
  k: {
    inCheck: ['no no no.', 'who is that.', 'move me. move me.'],
    endgame: ['it is quiet. i hate quiet.', 'walk me out. carefully.', 'i have to fight now?'],
    mate: ['it was bound to end.', 'i am not ready.', 'i knew it.'],
    check: ['do not leave me alone.', 'this is dangerous.'],
    castle: ['tuck me in.', 'finally. a wall.'],
  },
}

// duo lines count as ONE line from ONE speaker, referencing the other
export const DUO_LINES: Record<'fork' | 'pin' | 'pair', { piece: PieceKey; text: string }[]> = {
  fork: [
    { piece: 'n', text: 'fork. try jumping, bishop.' },
    { piece: 'b', text: 'knight jumped again. i will aim.' },
    { piece: 'n', text: 'two at once. bishop, take notes.' },
  ],
  pin: [
    { piece: 'b', text: 'pinned. knight, stay still.' },
    { piece: 'n', text: 'pinned? i would have jumped it.' },
    { piece: 'b', text: 'no jumping out of this, knight.' },
  ],
  pair: [
    { piece: 'b', text: 'the pair. knight, hold the door.' },
    { piece: 'n', text: 'two bishops. fine. i have tricks.' },
  ],
}
export const QUEEN_DUO = {
  face: ['you again. only one crown tonight.', 'easy. i was here first.'],
  trade: ['trade. no mercy. no hard feelings.', 'see you in the afterimage.'],
  sac: ['for the page. go.', 'the crown is not worth the page.'],
}
