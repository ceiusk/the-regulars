import type { BotId } from './story'
import type { BotCat } from './dialogue'

// after-closing lines: same regulars, no patience left. lowercase, dry; exclamations only gremlin; monk sparse; mirror speaks as system.
type NM = Partial<Record<BotCat, string[]>>
export const NM_LINES: Record<BotId, NM> = {
  intern: {
    intro: ["we're closed. you stayed anyway.", "i locked the door. nobody is coming."],
    capture: ['that was yours. now it is mine.', 'sorry. not sorry.'],
    captured: ['fine. take it. enjoy it.', 'you will want that back.'],
    giveCheck: ['check. i practised this.', 'check. nobody is on the counter.'],
    punish: ['you hung that. i saw.', 'free piece. thanks.'],
    winning: ['break time. you are not on it.', 'i get to go home. you do not.'],
    losing: ['okay. okay. okay.', 'the lights are off for a reason.'],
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

// remarks when the player loses hearts: [english, vietnamese]
export type Pair2 = readonly [string, string]
export const NM_REMARKS: Record<BotId, Record<'inaccuracy' | 'mistake' | 'blunder' | 'great', Pair2[]>> = {
  intern: {
    inaccuracy: [['hm. that was a little off.', 'hm. nước đó hơi lệch.'], ['i noticed that. i notice things.', 'em thấy rồi đó. em để ý mà.']],
    mistake: [['oh no. oh, that is bad for you.', 'ôi. cái này tệ cho anh rồi.'], ['i would not have played that.', 'em sẽ không đi nước đó.']],
    blunder: [['wow. i did not even have to try.', 'trời. em còn chưa cần cố.'], ['that was free. sorry. not sorry.', 'cho không luôn. xin lỗi. mà không xin lỗi.']],
    great: [['...okay. that was good.', '...ừ. nước đó hay đấy.']],
  },
  gremlin: {
    inaccuracy: [['sloppy!', 'ẩu quá!'], ['ooh, a little crack!', 'ối, nứt một chút rồi!']],
    mistake: [['you flinched! i saw it!', 'anh run tay! tôi thấy rồi!'], ['mistake! mistake! mistake!', 'sai rồi! sai rồi! sai rồi!']],
    blunder: [['hahaha! that hurt, did it not!', 'ha ha ha! đau không nào!'], ['gift received! thank you!', 'nhận quà! cảm ơn nha!']],
    great: [['hey! no fair!', 'ê! chơi gian!']],
  },
  accountant: {
    inaccuracy: [['a rounding error. they add up.', 'sai số nhỏ. cộng dồn lại sẽ lớn.'], ['noted.', 'đã ghi nhận.']],
    mistake: [['that goes in the loss column.', 'khoản đó vào cột lỗ.'], ['costly. i will invoice you.', 'đắt đấy. tôi sẽ gửi hoá đơn.']],
    blunder: [['bankrupt. in one move.', 'phá sản. chỉ trong một nước.'], ['unrecoverable. i have the numbers.', 'không cứu được. số liệu đây rồi.']],
    great: [['hm. an unexpected return.', 'hm. một khoản lời bất ngờ.']],
  },
  monk: {
    inaccuracy: [['hm.', 'hm.']],
    mistake: [['careless.', 'cẩu thả.']],
    blunder: [['the board saw that.', 'bàn cờ đã thấy.']],
    great: [['...so.', '...vậy sao.']],
  },
  sumo: {
    inaccuracy: [['your stance is slipping.', 'thế đứng của bạn đang trượt.'], ['a small gap. i will use it.', 'một khe hở nhỏ. tôi sẽ dùng nó.']],
    mistake: [['you left the ring open.', 'bạn bỏ ngỏ võ đài rồi.'], ['now i push.', 'giờ tôi đẩy.']],
    blunder: [['that is the end of the bout.', 'hết trận rồi.'], ['out. clean out.', 'ra ngoài. ra sạch.']],
    great: [['strong. i respect that.', 'mạnh đấy. tôi nể.']],
  },
  queen: {
    inaccuracy: [['a weak sentence. rewrite it.', 'một câu yếu. viết lại đi.'], ['sloppy margin.', 'lề cẩu thả.']],
    mistake: [['cut. that does not make the page.', 'cắt. cái đó không lên trang.'], ['i would red-line that whole move.', 'tôi sẽ gạch đỏ cả nước đó.']],
    blunder: [['unprintable.', 'không thể in nổi.'], ['you just lost the chapter.', 'bạn vừa mất cả chương.']],
    great: [['...fine. that one stays in.', '...được. cái đó được giữ lại.']],
  },
  mirror: {
    inaccuracy: [['deviation logged.', 'đã ghi nhận sai lệch.'], ['suboptimal. as modelled.', 'dưới tối ưu. đúng như mô hình.']],
    mistake: [['error confirmed. weakness profile updated.', 'xác nhận lỗi. hồ sơ điểm yếu đã cập nhật.'], ['you always do this here.', 'bạn luôn làm vậy ở chỗ này.']],
    blunder: [['critical failure on your side.', 'lỗi nghiêm trọng từ phía bạn.'], ['this is the pattern i predicted.', 'đây là mẫu tôi đã dự đoán.']],
    great: [['unexpected input. recalculating.', 'dữ liệu ngoài dự đoán. đang tính lại.']],
  },
}
