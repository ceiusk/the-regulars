import type { BotId } from './story'

// Context lines: they react to what actually happened on the board or earlier in the game, and to how this player has fared
// against this opponent before. Tokens: {p} piece name, {n} a number. Lowercase, dry. Only gremlin uses exclamation marks.
export type Ctx =
  | 'capBy' | 'capOf' | 'takeQ' | 'loseQ' | 'repeat' | 'repeatBot' | 'checks' | 'longThink' | 'quick' | 'comeback' | 'collapse'
  | 'memWon' | 'memLost' | 'memDraw' | 'lateGame'
export const CTX_KEYS: Ctx[] = ['capBy', 'capOf', 'takeQ', 'loseQ', 'repeat', 'repeatBot', 'checks', 'longThink', 'quick', 'comeback', 'collapse', 'memWon', 'memLost', 'memDraw', 'lateGame']

export const CTX_LINES: Record<BotId, Record<Ctx, string[]>> = {
  intern: {
    capBy: ['i took your {p}. sorry. i think.', 'that {p} looked friendly. it was not.', 'your {p} is on my side of the counter now.'],
    capOf: ['not my {p}. i liked that {p}.', 'you took my {p}. it is fine. it is fine.', 'the {p} was holding the register.'],
    takeQ: ['i took your queen. who let me take your queen.', 'is the queen supposed to be that easy?'],
    loseQ: ['my queen. my whole queen.', 'ok. the queen is gone. breathe.'],
    repeat: ['that {p} again? i am getting dizzy.', 'your {p} has done a lot of laps.'],
    repeatBot: ['my {p} keeps running. it is nervous.', 'sorry. that {p} cannot sit still.'],
    checks: ['third check. i am counting on my fingers.', 'another check? the bell would help right now.'],
    longThink: ['you ok? take your time. i have a break coming.', 'i can wait. the customers cannot.'],
    quick: ['you move fast. i am reading the board with my lips.', 'slow down? i just got here.'],
    comeback: ['wait. am i doing ok? i am doing ok.', 'i might actually be fine.'],
    collapse: ['it was going so well. i should not have said so.', 'oh no. the lead. where did the lead go.'],
    memWon: ['you beat me last time. i practiced. a little.', 'last time you won. i brought a notebook.'],
    memLost: ['i won last time. do not tell my manager.', 'i beat you once. i think about it a lot.'],
    memDraw: ['we drew last time. that was kind of you.', 'last time was a draw. i kept the score sheet.'],
    lateGame: ['so few pieces. so quiet.', 'the board is empty. i can hear the fridge.'],
  },
  gremlin: {
    capBy: ['your {p} is pudding now!', 'nom. {p}. delicious!', 'one {p}! add it to the tab!'],
    capOf: ['rude! that {p} was mine!', 'my {p}! put it back!', 'you ate my {p}. you owe me!'],
    takeQ: ['queen! i got the queen! tell everyone!', 'the queen is a snack now!'],
    loseQ: ['not the queen! that was the good one!', 'who ate my queen! confess!'],
    repeat: ['that {p} again?! pick a new toy!', 'your {p} has no friends or what!'],
    repeatBot: ['my {p} is on a mission! do not ask!', 'the {p} cannot stop. it is cursed!'],
    checks: ['check check check! i am a woodpecker!', 'again?! how many kings do you have!'],
    longThink: ['hello?! is anyone home!', 'you are thinking so loud!'],
    quick: ['slow down! i have two hands!', 'whoa! the table is shaking!'],
    comeback: ['plot twist! it is me! i am back!', 'told you! chaos always comes back!'],
    collapse: ['hey! my winning went missing!', 'no no no! who moved my plan!'],
    memWon: ['you beat me before! pudding debt is yours to forgive!', 'last time you won! i want the rematch pudding!'],
    memLost: ['i won last time! pay up! pudding!', 'you owe me pudding! i have the receipt!'],
    memDraw: ['we drew! half a pudding! i kept it!', 'last time was a draw! boring! fix it!'],
    lateGame: ['the board is so empty! echo! echo!', 'few pieces! more room for chaos!'],
  },
  accountant: {
    capBy: ['{p} acquired. a clean line item.', 'your {p}, credited to my account.', 'one {p}. initialled.'],
    capOf: ['one {p} written off. noted.', 'the {p} was on the books. now it is not.', 'debit: one {p}.'],
    takeQ: ['the queen. a significant asset.', 'queen collected. a very good quarter.'],
    loseQ: ['the queen. a major write-off.', 'i will have to restate the books.'],
    repeat: ['your {p} again. that is a pattern.', 'the same {p}, {n} times. i keep a tally.'],
    repeatBot: ['my {p} is overworked. i will compensate it.', 'that {p} is putting in overtime.'],
    checks: ['checks are accumulating. i am keeping receipts.', 'repeated checks. i can itemise that.'],
    longThink: ['thinking is billable.', 'a long pause. i have used it to reconcile.'],
    quick: ['rapid moves. i cannot verify them that fast.', 'you are making entries without checking them.'],
    comeback: ['my position is recovering. as projected.', 'a correction. in my favour.'],
    collapse: ['the lead has been revised downward.', 'there was a surplus. there is not now.'],
    memWon: ['you won last time. i have prepared a reconciliation.', 'last result: your win. i have corrected my assumptions.'],
    memLost: ['last result: mine. it is in the ledger.', 'i won last time. the ledger remembers.'],
    memDraw: ['last time balanced. net zero. let us improve.', 'a drawn account. unsatisfying.'],
    lateGame: ['fewer assets. easier audit.', 'the ledger is almost empty.'],
  },
  monk: {
    capBy: ['{p}.', 'hm. a {p}.'],
    capOf: ['the {p} is gone.', 'yes. the {p}.'],
    takeQ: ['the queen. so.', '...queen.'],
    loseQ: ['the queen goes.', 'hm. quiet now.'],
    repeat: ['again the {p}.', 'the {p} is restless.'],
    repeatBot: ['the {p} has walked far.'],
    checks: ['many checks.', 'a knocking.'],
    longThink: ['good. take time.', '...'],
    quick: ['slower.', 'the table is wobbling.'],
    comeback: ['hm. returning.', 'the tide.'],
    collapse: ['ah. it slips.', 'so it goes.'],
    memWon: ['you won before.', 'again. the table is steadier.'],
    memLost: ['i won before. luck.', 'hm. once more.'],
    memDraw: ['even, last time.', 'balance. again.'],
    lateGame: ['empty is good.', 'fewer. clearer.'],
  },
  sumo: {
    capBy: ['your {p}. i will keep it safe.', 'excuse me. taking the {p}.', 'a good {p}. thank you.'],
    capOf: ['you took my {p}. well pushed.', 'the {p} is gone. i bow to it.', 'a firm hand on that {p}.'],
    takeQ: ['the queen. i am sorry. i am glad.', 'i took the queen. may i sit down.'],
    loseQ: ['the queen. that was a big loss. the chair agrees.', 'she was a great push. goodbye.'],
    repeat: ['that {p} is working very hard.', 'you keep moving that {p}. i admire it.'],
    repeatBot: ['my {p} is going round again. forgive it.', 'the {p} has not rested.'],
    checks: ['so many checks. polite, but firm.', 'another check. you are tireless.'],
    longThink: ['no rush. i will stretch.', 'take your time. the chair and i are patient.'],
    quick: ['you are fast. i am heavy.', 'a quick hand. i need a moment to turn.'],
    comeback: ['i am finding my feet.', 'a good recovery. i will take it.'],
    collapse: ['i leaned too far. the lead is gone.', 'the ground moved. my fault.'],
    memWon: ['you beat me last time. i have been training.', 'last time you won. the gym is still closed.'],
    memLost: ['i won last time. please do not be discouraged.', 'last time was mine. sorry. it will not happen twice.'],
    memDraw: ['we drew last time. an honest bout.', 'a draw before. we are well matched.'],
    lateGame: ['few of us left. lighter on the board.', 'it is quiet. even the chair is quiet.'],
  },
  queen: {
    capBy: ['your {p}. struck from the draft.', 'cut the {p}. tighter now.', 'the {p} was a weak paragraph.'],
    capOf: ['you cut my {p}. fine. it was filler.', 'my {p}, deleted. noted.', 'a clean edit on that {p}.'],
    takeQ: ['your queen. an excellent cut.', 'the queen is gone. the page improves.'],
    loseQ: ['you took my queen. that was a good line.', 'my queen. rewrite required.'],
    repeat: ['that {p} again. say something new.', 'same {p}, {n}th time. repetitive.'],
    repeatBot: ['my {p} keeps revising itself. ignore it.', 'that {p} is on its third draft.'],
    checks: ['checks again. you are fond of the same sentence.', 'another check. a recurring theme.'],
    longThink: ['a long think. i hope it is good.', 'take your time. i have a deadline. you do not know that.'],
    quick: ['you are fast. i hope you are also right.', 'speed is not a style.'],
    comeback: ['good. now it is a game.', 'i was behind. i read the room.'],
    collapse: ['i had that page. i lost it. annoying.', 'the lead has gone. i am revising.'],
    memWon: ['you beat me last time. i read the notes.', 'last time you won. i did not enjoy it.'],
    memLost: ['i won last time. do try harder.', 'last time was mine. surprise me.'],
    memDraw: ['last time was a draw. unacceptable.', 'we drew. i have marked it as unfinished.'],
    lateGame: ['the endgame. my favourite chapter.', 'few pieces. no more filler.'],
  },
  mirror: {
    capBy: ['capture logged: your {p}.', 'pattern match: {p} taken.', 'material delta: +{p}.'],
    capOf: ['loss logged: my {p}.', 'copied: you take the {p}.', 'pattern stored: {p} exchange.'],
    takeQ: ['queen captured. weight updated.', 'queen logged. model improving.'],
    loseQ: ['queen lost. recomputing.', 'queen loss: unexpected.'],
    repeat: ['{p} moves: {n}. pattern recorded.', 'repeat detected: {p}.'],
    repeatBot: ['own {p} reuse: high. adjusting.', '{p} loop detected.'],
    checks: ['check count: rising.', 'checks logged. sequence repeated.'],
    longThink: ['latency: high. profile updated.', 'think time recorded.'],
    quick: ['response time: low. matching.', 'pace logged. adapting.'],
    comeback: ['deficit reduced. recalculating.', 'convergence. position stabilising.'],
    collapse: ['advantage lost. cause logged.', 'lead collapse recorded.'],
    memWon: ['previous result: your win. weights adjusted.', 'last game: loss. retraining.'],
    memLost: ['previous result: win. repeating.', 'last game: win. model kept.'],
    memDraw: ['previous result: equal. variance noted.', 'last game: draw. insufficient data.'],
    lateGame: ['piece count low. horizon extended.', 'endgame table loaded.'],
  },
}

// Running jokes. Stage 0 comes first, then 1, then 2; the last stage can repeat. {n} counts how many times this player has lost to
// this bot (or 1 on a first game), so the gag moves on between rematches.
export const BITS: Record<BotId, string[][]> = {
  intern: [
    ['i said one more game. that was a lie.', 'the counter is probably on fire. fine.'],
    ['my break was an hour ago. it left without me.', 'the bell is ringing. i choose to believe it is not.'],
    ['i have been here since morning. i live here now.', 'if i get fired it is your fault. politely.'],
  ],
  gremlin: [
    ['pudding tab: {n}. i am writing it on the wall!', 'winner gets pudding! loser gets sad!'],
    ['pudding tab: {n} and a half! interest!', 'the accountant is going to hear about this tab!'],
    ['pudding tab: too big to count! i am rich!', 'pay me in pudding or in respect! either!'],
  ],
  accountant: [
    ['the snack fund is three puddings short. i mention it only once.', 'this game has been logged under miscellaneous.'],
    ['the snack fund is still three puddings short. i am mentioning it again.', 'i have opened a second page for this game.'],
    ['the ledger is now a book. the gremlin is a liability.', 'if the fund stays short i will invoice the cafe.'],
  ],
  monk: [
    ['the table wobbles. i do not mind.', '...'],
    ['the table wobbles more. the pieces lean.', 'steady. steady.'],
    ['the table is fixed. i fixed it. it is wobbling.', 'hm. a folded napkin. a good one.'],
  ],
  sumo: [
    ['the chair creaks. it is only warming up.', 'the gym is closed. the board is open. thank you.'],
    ['the chair creaks again. it is telling me something.', 'the chair has seen worse. so have i.'],
    ['the chair creaked loudly. we both held our breath.', 'if the chair gives way, please finish the game.'],
  ],
  queen: [
    ['the deadline is tomorrow. i am here. you see my priorities.', 'ten more minutes. then the proofs.'],
    ['the deadline is tomorrow. it has not changed. i have.', 'my editor is writing me emails. i am not reading them.'],
    ['the deadline is now. i am winning the game. that is the plan.', 'if the chapter is late, it is your fault. thank you.'],
  ],
  mirror: [
    ['fan noise: rising.', 'cooling: adequate. for now.'],
    ['fan noise: loud. no action taken.', 'thermal log: warm. you are the cause.'],
    ['fan speed: maximum. performance: unchanged.', 'the fan is a metaphor. it is also a fan.'],
  ],
}

// A line from the player can be answered by the opponent a move or two later; and the other way round.
export const REPLIES_TO_PLAYER: Partial<Record<BotId, Record<string, string>>> = {
  intern: { 'take her.': 'which her? the queen? sorry.', 'breathe.': 'i am breathing. loudly.', 'that hurt.': 'did i do that? sorry.', 'not yet.': 'not yet what?' },
  gremlin: { 'take her.': 'take who?! me?!', 'breathe.': 'no! i hold my breath for chaos!', 'that hurt.': 'good!', 'mine.': 'it was never yours! it was lent!' },
  accountant: { 'take her.': 'a cost has been identified.', 'that hurt.': 'that is a cost. it will be recorded.', 'breathe.': 'is that a line item?', 'fine. take it.': 'taken. thank you.' },
  sumo: { 'take her.': 'she is gone. thank you.', 'that hurt.': 'i am sorry. truly.', 'breathe.': 'yes. we breathe together.', 'mine.': 'it is yours. for now.' },
  queen: { 'take her.': 'that line is lazy. but correct.', 'that hurt.': 'good. editing hurts.', 'breathe.': 'i breathe. i also revise.', 'mine.': 'mine is a first draft.' },
  monk: { 'breathe.': 'yes.', 'that hurt.': 'hm.' },
  mirror: { 'take her.': '> "take her."', 'that hurt.': 'pain keyword logged.' },
}
export const REPLIES_TO_BOT: Partial<Record<BotId, Record<string, string>>> = {
  gremlin: { 'pudding on it.': 'no pudding.', 'nom.': 'ok. fine.' },
  accountant: { 'debited.': 'debited. fine.', 'credited.': 'noted.' },
  queen: { 'editing.': 'edit mine.', 'cut.': 'cut me back.' },
  intern: { 'oh no. oh no.': 'sorry. sorry.', 'i see it. i see it.': 'you see it. good.' },
}

// Piece rivalries: key = attacker piece + victim piece. The attacker speaks.
export const RIVALS: Record<string, string[]> = {
  nb: ['bishop. you walk straight. i do not.', 'bishop. i tripped you.', 'knight takes bishop. try the diagonal now.'],
  bn: ['knight. even your jump did not help.', 'knight. you hop. i aim.', 'bishop takes knight. no more horse.'],
  rq: ['queen. you talk too much.', 'a rook takes a queen. we do not talk about this.'],
  qr: ['rook. do not stand in my way.', 'a rook. a straight line. i prefer curves.'],
  pn: ['knight. i am small. you are not.', 'pawn takes knight. tell the others.'],
  pb: ['bishop. i was in your way.', 'pawn takes bishop. a small revenge.'],
  pq: ['queen. a pawn took you. think about that.', 'queen. do not look so surprised.'],
  pr: ['rook. i stepped. you fell.', 'a pawn got the rook.'],
  kp: ['a pawn. i can still walk.'],
  nr: ['rook. i came from the side.', 'knight takes rook. nobody saw it.'],
  bq: ['queen. i did not hurry.', 'a bishop takes a queen. calmly.'],
  nq: ['queen. you did not see me hop.', 'knight takes queen. i hope it was worth it.'],
}
