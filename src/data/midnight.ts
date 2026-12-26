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
    intro: ['pudding is gone. so are the rules.', 'the bet is bigger tonight!'],
    capture: ['mine! mine now!', 'nom. next.'],
    captured: ['you will pay for that one!', 'cute. i have knives for that.'],
    giveCheck: ['check! run, run!', 'check! no crying!'],
    punish: ['you dropped it! ha!', 'thanks for the gift!'],
    winning: ['you owe me. everything.', 'i win. you lose. say it!'],
    losing: ['no no no no no.', 'that is not funny anymore!'],
  },
  accountant: {
    intro: ['the books are closed. you are overdue.', 'sit. the audit is personal now.'],
    capture: ['balanced. in my favour.', 'entered. no refunds.'],
    captured: ['i will itemise that loss.', 'noted. interest applies.'],
    giveCheck: ['check. payment due.', 'check. read the fine print.'],
    punish: ['loose piece. i warned you in the ledger.', 'unsecured. collected.'],
    winning: ['paid in full. by you.', 'the total is you losing.'],
    losing: ['this does not reconcile.', 'recount. recount.'],
  },
  monk: {
    intro: ['night.', 'the tea is cold.'],
    capture: ['yes.', 'gone.'],
    captured: ['so.', 'noted.'],
    giveCheck: ['check.', 'breathe out.'],
    punish: ['careless.', 'again.'],
    winning: ['enough.', 'the table does not wobble tonight.'],
    losing: ['hm.', 'the board remembers.'],
  },
  sumo: {
    intro: ['no more good push. just push.', 'nobody is watching. i do not hold back.'],
    capture: ['out of the ring.', 'move. or be moved.'],
    captured: ['one piece. i have many.', 'you made me angry. polite fails.'],
    giveCheck: ['check. there is nowhere to stand.', 'check. i am still coming.'],
    punish: ['that gap was an invitation.', 'you left the door open.'],
    winning: ['you are against the rope.', 'good match. for me.'],
    losing: ['the chair creaks. i am angry.', 'i will not fall twice.'],
  },
  queen: {
    intro: ['deadline passed. we are doing it my way.', 'closing time. i do not lose at closing time.'],
    capture: ['cut. next page.', 'rewritten. you are not the lead.'],
    captured: ['that goes in the margin. in red.', 'sloppy of me. it will not repeat.'],
    giveCheck: ['check. the edit is final.', 'check. no extensions.'],
    punish: ['a blunder is just a bad draft. i burn those.', 'unpublishable.'],
    winning: ['rejected. all of it.', 'the chapter ends. you are not in it.'],
    losing: ['no. not on my watch.', 'who edited this?'],
  },
  mirror: {
    intro: ['night mode on. your tolerance: low.', 'profile loaded. weaknesses flagged.'],
    capture: ['piece removed. as predicted.', 'material delta: you, negative.'],
    captured: ['loss recorded. adapting.', 'sample added to your style.'],
    giveCheck: ['check. you play this exact way.', 'check. 91% likely.'],
    punish: ['error logged. exploited.', 'you repeated yourself.'],
    winning: ['result expected. data updated.', 'you are now a dataset.'],
    losing: ['model error.', 'recalculating. recalculating.'],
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
    inaccuracy: ['sloppy!', 'ooh, a little crack!'],
    mistake: ['you flinched! i saw it!', 'mistake! mistake! mistake!'],
    blunder: ['hahaha! that hurt, did it not!', 'gift received! thank you!'],
    great: ['hey! no fair!'],
  },
  accountant: {
    inaccuracy: ['a rounding error. they add up.', 'noted.'],
    mistake: ['that goes in the loss column.', 'costly. i will invoice you.'],
    blunder: ['bankrupt. in one move.', 'unrecoverable. i have the numbers.'],
    great: ['hm. an unexpected return.'],
  },
  monk: {
    inaccuracy: ['hm.'],
    mistake: ['careless.'],
    blunder: ['the board saw that.'],
    great: ['...so.'],
  },
  sumo: {
    inaccuracy: ['your stance is slipping.', 'a small gap. i will use it.'],
    mistake: ['you left the ring open.', 'now i push.'],
    blunder: ['that is the end of the bout.', 'out. clean out.'],
    great: ['strong. i respect that.'],
  },
  queen: {
    inaccuracy: ['a weak sentence. rewrite it.', 'sloppy margin.'],
    mistake: ['cut. that does not make the page.', 'i would red-line that whole move.'],
    blunder: ['unprintable.', 'you just lost the chapter.'],
    great: ['...fine. that one stays in.'],
  },
  mirror: {
    inaccuracy: ['deviation logged.', 'suboptimal. as modelled.'],
    mistake: ['error confirmed. weakness profile updated.', 'you always do this here.'],
    blunder: ['critical failure on your side.', 'this is the pattern i predicted.'],
    great: ['unexpected input. recalculating.'],
  },
}
