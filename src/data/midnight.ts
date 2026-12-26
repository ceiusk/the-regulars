import type { BotId } from './story'
import type { BotCat } from './dialogue'

// after-closing lines: same regulars, no patience left. lowercase, dry; exclamations only gremlin; monk sparse; mirror speaks as system.
type NM = Partial<Record<BotCat, string[]>>
export const NM_LINES: Record<BotId, NM> = {
  intern: {
    intro: ["We're closed.", "Door's locked."],
    capture: ['Counter keeps that one.', 'One less to watch.'],
    captured: ['Keep it. For now.', 'Mm. Saw that.'],
    giveCheck: ['Check.', 'Check. Clock\'s yours.'],
    punish: ['That was hanging.', 'Free one?'],
    winning: ['Almost break time.', 'Almost home. Not you.'],
    losing: ['Yeah. Yeah.', 'Hm. Not yet.'],
  },
  gremlin: {
    intro: ['No pudding bet tonight.', 'Different bet tonight.'],
    capture: ['Snatched.', 'Next one.'],
    captured: ['You took mine.', 'Keep it.'],
    giveCheck: ['Check. See it?', 'Check. Your move.'],
    punish: ['Hanging.', 'Free one. Yeah.'],
    winning: ['Behind already.', 'Winning.'],
    losing: ['No. No. No.', 'Not funny anymore.'],
  },
  accountant: {
    intro: ['It\'s late. Price just went up.', 'Sit. Let\'s see how long you last.'],
    capture: ['Took it. Where were you looking?', 'Mine now. Can you get it back?'],
    captured: ['Sure, take it. Celebrating already?', 'I owe you one.'],
    giveCheck: ['Check. Now what?', 'Check. Pick a square.'],
    punish: ['Hanging. Taken.', 'Unguarded. Your loss.'],
    winning: ['Count it. I\'m ahead.', "You're behind. Stay calm."],
    losing: ['Yeah, you\'re ahead. Can you hold it?', 'Hold on. Let me count again. Don\'t celebrate yet.'],
  },
  monk: {
    intro: ['Sit. You first.', 'Go on. I can wait.'],
    capture: ['Hanging.', 'Gone.'],
    captured: ['Take it.', 'Not enough.'],
    giveCheck: ['Check. More coming.', 'Check. Take your time.'],
    punish: ['Careless.', 'Careless again.'],
    winning: ['Enough.', 'Soon.'],
    losing: ['Not done.', 'Keep the lead, then.'],
  },
  sumo: {
    intro: ['You sat down. Good.', 'No warm-up.'],
    capture: ['Got it. Heavy one.', 'Taking this one.'],
    captured: ['You took it. Now hold it.', 'Fine. Gone.'],
    giveCheck: ['Check. Tight now.', 'That\'s check.'],
    punish: ['That\'s open.', 'Left that open.'],
    winning: ['Almost over.', 'Any moves left?'],
    losing: ["You're ahead. For now.", 'Not over yet.'],
  },
  queen: {
    intro: ['Sit. Don\'t waste my time.', 'Ten minutes. That\'s it.'],
    capture: ['Took it. Why leave that hanging?', 'Mine now.'],
    captured: ['Yeah. You got one.', 'Take another. See what happens.'],
    giveCheck: ['Check. Hurry up a bit.', 'Check. Go on, think.'],
    punish: ['That loses a piece.', 'That was bad.'],
    winning: ['Almost done.', 'How do you get out of this?'],
    losing: ['Yeah, you\'re ahead. Don\'t get sloppy.', 'Nice. I\'m awake now.'],
  },
  mirror: {
    intro: ['You again. Profile kept.', 'Your move. Weak spots loaded.'],
    capture: ['Took it. That was hanging for a while.', 'Another one. You\'re slipping.'],
    captured: ['Capture predicted.', 'You always take like that. I remember.'],
    giveCheck: ['Check. You always go this way.', 'Check. I know where you\'re running.'],
    punish: ['Took it. Same old mistake.', 'Again. Predictable.'],
    winning: ['Almost done. You\'re out of surprises.', 'Nearly there. You\'re easy to read.'],
    losing: ["That wasn't predicted. You changed your game.", 'Recalculating. Don\'t celebrate yet.'],
  },
}

// remarks when the player loses hearts
export const NM_REMARKS: Record<BotId, Record<'inaccuracy' | 'mistake' | 'blunder' | 'great', string[]>> = {
  intern: {
    inaccuracy: ['Hm. Off a bit.', 'Saw that.'],
    mistake: ['Hm. That helps.', 'Not that one.'],
    blunder: ['Yeah.', 'Another free one.'],
    great: ['...Yeah. Good.'],
  },
  gremlin: {
    inaccuracy: ['Sloppy.', 'Gap there.'],
    mistake: ['Shaky hand?', 'Wrong.'],
    blunder: ['That hurt?', 'Took it. Thanks.'],
    great: ['Hm. Nice.'],
  },
  accountant: {
    inaccuracy: ['Off a bit. I saw that.', 'Noted. Shaky hand?'],
    mistake: ['That helps. A lot.', 'That loses a piece. I\'ll take it.'],
    blunder: ["That's it. You really played that?", "Can't undo that."],
    great: ['Hm. Nice. Can you do it again?'],
  },
  monk: {
    inaccuracy: ['Off.'],
    mistake: ['Wrong.'],
    blunder: ['See it now?'],
    great: ['Good. Once more.'],
  },
  sumo: {
    inaccuracy: ['Off a bit.', 'Small gap.'],
    mistake: ['Then that goes too.', 'Taking it.'],
    blunder: ['Wide open.', 'Piece gone.'],
    great: ['Nice.'],
  },
  queen: {
    inaccuracy: ['That one\'s weak.', 'Sloppy.'],
    mistake: ['Wrong. I\'m taking that.', 'That doesn\'t work.'],
    blunder: ['Wait, what was that?', 'You really played that?'],
    great: ['Good. Do it again.'],
  },
  mirror: {
    inaccuracy: ['Slightly off.', 'Off. Same habit.'],
    mistake: ['Wrong. You always slip here.', 'Here again. Still not fixed.'],
    blunder: ['That was big. You opened it up yourself.', 'Predicted. This is where you slip.'],
    great: ["That's new. I'll remember it."],
  },
}
