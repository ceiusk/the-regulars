import type { BotId } from './story'

export type BotCat = 'intro' | 'rematch' | 'capture' | 'captured' | 'giveCheck' | 'receiveCheck' | 'blunder' | 'punish' | 'timeTrouble' | 'winning' | 'losing' | 'draw'
export const BOT_CATS: BotCat[] = ['intro', 'rematch', 'capture', 'captured', 'giveCheck', 'receiveCheck', 'blunder', 'punish', 'timeTrouble', 'winning', 'losing', 'draw']

type L = Record<BotCat, string[]>

export const BOT_LINES: Record<BotId, L> = {
  intern: {
    intro: ["counter's mine till midnight. make it quick.", 'if the bell rings i have to go.', 'ok. ok. sit anywhere.'],
    rematch: ["counter's quiet. one more.", 'again? fine. my break can wait.', 'one more. then i really go.'],
    capture: ['oh. i took something.', 'is that allowed? it is.', 'sorry. i mean, good.'],
    captured: ['hey. that was mine.', 'um. ok.', 'i needed that one.'],
    giveCheck: ['check. i think. yes.', 'that is check, right?', 'check. sorry.'],
    receiveCheck: ['oh no. oh no.', 'i see it. i see it.', 'ok. moving the king.'],
    blunder: ['wait. wait wait.', 'i did not mean that.', 'that was a bad one.'],
    punish: ['you gave me a piece?', 'did you slip?', 'i will take that. carefully.'],
    timeTrouble: ['clock. the clock.', 'i am not fast. i am not.', 'too many seconds gone.'],
    winning: ['am i winning? i am winning.', 'break soon. break soon.', 'this is going too well.'],
    losing: ['this is my last game. probably.', 'it is fine. i am fine.', 'someone ring the bell.'],
    draw: ['a draw. i can take a break.', 'draw. that works.', 'draw. ok. fine.'],
  },
  gremlin: {
    intro: ['pudding on it.', 'i win, you buy. deal!', 'chaos time. sit!'],
    rematch: ['pudding. double.', 'again! the pudding fears me.', 'same bet. bigger noise!'],
    capture: ['mine now!', 'snack acquired!', 'nom.'],
    captured: ['rude!', 'that was bait!', 'ha! worth it!'],
    giveCheck: ['boop. check!', 'surprise king!', 'knock knock. check!'],
    receiveCheck: ['ow. fine!', 'ok that was sneaky!', 'check?! cute.'],
    blunder: ['oops. on purpose!', 'that was a plan. shut up!', 'hm. no. yes. whatever!'],
    punish: ['you slipped! i saw!', 'free piece! thank you!', 'ha! gift!'],
    timeTrouble: ['faster! faster!', 'clock is my friend!', 'ticking is fun!'],
    winning: ['pudding secured! almost!', 'i am so good!', 'accountant owes me now!'],
    losing: ['no no no. pudding!', 'this is fine. this is chaos!', 'who moved my piece!'],
    draw: ['a draw?! boring!', 'half a pudding then!', 'draw. fine. rematch!'],
  },
  accountant: {
    intro: ['snack fund is short three puddings.', 'sit. this will be itemised.', 'every move is on the record.'],
    rematch: ["ledger's open.", 'new page. same ink.', "let's balance this."],
    capture: ['credited.', 'a clean exchange.', 'entry recorded.'],
    captured: ['debited.', 'a loss. noted.', 'one unit down.'],
    giveCheck: ['check. as scheduled.', 'a forced entry.', 'check. file it.'],
    receiveCheck: ['unplanned. addressing it.', 'check. i can absorb that.', 'a small expense.'],
    blunder: ['an error in my books.', 'that was not budgeted.', 'unaccounted loss.'],
    punish: ['your piece is loose. i can see it.', 'an unpaid piece. collected.', 'sloppy. noted.'],
    timeTrouble: ['i budgeted for this.', 'time is also a ledger.', 'remaining time: adequate.'],
    winning: ['numbers favor me.', 'the sheet balances.', 'surplus accumulating.'],
    losing: ['the numbers are wrong. check again.', 'deficit. unfortunate.', 'i need an audit.'],
    draw: ['even. i can live with even.', 'balanced.', 'a draw. net zero.'],
  },
  monk: {
    intro: ["table's fixed.", '...', 'sit.'],
    rematch: ['...', 'again.', 'hm.'],
    capture: ['hm.', 'so.', '...'],
    captured: ['yes.', 'fine.', '...'],
    giveCheck: ['check.', 'there.', 'quiet check.'],
    receiveCheck: ['hm.', 'ah.', 'ok.'],
    blunder: ['...', 'oh.', 'hm. no.'],
    punish: ['thank you.', 'a gift.', 'noted.'],
    timeTrouble: ['...', 'no hurry.', 'hm.'],
    winning: ['good.', 'yes.', 'steady.'],
    losing: ['good move.', 'ah.', 'the table is steady.'],
    draw: ['peace.', 'fair.', '...'],
  },
  sumo: {
    intro: ["gym's closed. one game.", 'thank you for the game. i will push.', 'please. i will be gentle. mostly.'],
    rematch: ["gym's still closed.", 'again. thank you.', 'one more. bowing first.'],
    capture: ['excuse me. taking that.', 'sorry. pushing through.', 'thank you.'],
    captured: ['good push.', 'well taken.', 'i will recover.'],
    giveCheck: ['pardon the check.', 'check. politely.', 'sorry. check.'],
    receiveCheck: ['good check.', 'i will step aside.', 'ah. a firm move.'],
    blunder: ['that was careless of me.', 'i leaned too far.', 'my mistake.'],
    punish: ['you left a door open.', 'thank you. i will use it.', 'a gap. i apologize.'],
    timeTrouble: ['faster. i can push faster.', 'the clock leans on me.', 'time to move.'],
    winning: ['pushing forward. sorry.', 'the pawns are in motion.', 'the chair creaks. a good sign.'],
    losing: ['you are strong. i am impressed.', 'i am being outpushed.', 'good. very good.'],
    draw: ['an even bout. thank you.', 'a draw. i bow.', 'neither moved the other.'],
  },
  queen: {
    intro: ["chapter's due tomorrow. sit.", 'i have proofs open. you have ten minutes.', 'try to be interesting.'],
    rematch: ['proofs can wait ten minutes.', 'again. fine.', 'sit. deadline can wait.'],
    capture: ['mine.', 'cut.', 'editing.'],
    captured: ['a fair cut.', 'noted.', 'you deleted that cleanly.'],
    giveCheck: ['check. keep up.', 'check. annotated.', 'revision: check.'],
    receiveCheck: ['bold.', 'check. mildly interesting.', 'you found that.'],
    blunder: ['that was a typo.', 'a bad draft.', 'i am tired. that was bad.'],
    punish: ['that was sloppy. thank you.', 'rewrite that move.', 'you left a typo. i fixed it.'],
    timeTrouble: ['precise now.', 'seconds are cheap. i will not waste them.', 'good. a deadline.'],
    winning: ['this page is finished.', 'do not hurry. it is over.', 'i can see the last panel.'],
    losing: ['hm. you are not bad.', 'this page needs a rewrite.', 'ok. now i am awake.'],
    draw: ['a draw. my editor would hate it.', 'draw. no page turn.', 'fine. split the page.'],
  },
  mirror: {
    intro: ['MIRROR.EXE / data loaded.', 'MIRROR.EXE / profile read.', 'MIRROR.EXE / fan spinning.'],
    rematch: ['data loaded.', 'data loaded. updating.', 'profile reloaded.'],
    capture: ['capture logged.', 'pattern match: capture.', 'trade register updated.'],
    captured: ['loss logged.', 'pattern match: you.', 'copied.'],
    giveCheck: ['check issued.', 'check. pattern found.', 'forcing line applied.'],
    receiveCheck: ['check received.', 'check. response computed.', 'threat logged.'],
    blunder: ['error. logged.', 'unexpected output.', 'deviation detected.'],
    punish: ['your error. logged.', 'deviation exploited.', 'free material detected.'],
    timeTrouble: ['clock warning.', 'time low. adapting.', 'pace matched.'],
    winning: ['advantage logged.', 'projected result: win.', 'model converging.'],
    losing: ['model failing.', 'projected result: unclear.', 'rebuilding profile.'],
    draw: ['draw recorded.', 'result: equal.', 'draw. data kept.'],
  },
}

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
