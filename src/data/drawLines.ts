import type { BotId } from './story'
import { tr } from '../i18n'

// [english, vietnamese]. offer: the bot asks for a draw. take: the bot says yes to the player's offer.
// sour: the player said no to the bot's offer. nm: harsher Nightmare versions. mirror speaks as a system; monk says little.
type L = [string, string]
interface Set { offer: L[]; take: L[]; sour: L[]; nmOffer: L[]; nmSour: L[] }

export const DRAW_LINES: Record<BotId, Set> = {
  intern: {
    offer: [['hey, draw? i have a break soon.', 'Hoà không? Mình sắp nghỉ rồi.'], ['can we call it a draw? please?', 'Hoà đi được không? Làm ơn.']],
    take: [['oh. okay. draw. thank you.', 'Ờ. Hoà. Cảm ơn bạn.'], ['yes! draw! quick, before you change your mind.', 'Ừ! Hoà! Lẹ lên kẻo bạn đổi ý.']],
    sour: [['wow. okay. so we are doing this.', 'Vậy hả. Ok. Vậy đánh luôn.'], ['you said no? fine. no more nice.', 'Bạn từ chối hả? Ok. Hết dễ thương.']],
    nmOffer: [['draw. before this gets worse for me.', 'Hoà đi. Trước khi mình tệ hơn.']],
    nmSour: [['no? okay. i am not sorry anymore.', 'Không hả? Ok. Mình hết xin lỗi rồi.']],
  },
  gremlin: {
    offer: [['draw! right now! deal?', 'Hoà! Giờ luôn! Chịu không?'], ['ok ok, draw. pudding stays mine.', 'Ừ ừ, hoà. Pudding vẫn của tui.']],
    take: [['fine! draw! you got lucky!', 'Rồi! Hoà! Cậu may đó!'], ['draw. next time i bite.', 'Hoà. Lần sau tui cắn.']],
    sour: [['you said no?! you will regret that!', 'Cậu từ chối hả?! Rồi cậu hối hận!'], ['wrong answer. now i bite.', 'Trả lời sai rồi. Giờ tui cắn.']],
    nmOffer: [['draw, you. say yes. now.', 'Hoà. Mày. Nói ok đi. Giờ.']],
    nmSour: [['no?! then i am not stopping!', 'Không hả?! Vậy tao không dừng nữa!']],
  },
  accountant: {
    offer: [['i propose a draw. it is the efficient result.', 'Tôi đề nghị hoà. Hiệu quả nhất.'], ['a draw. i am conceding nothing.', 'Hoà. Tôi không nhường gì cả.']],
    take: [['accepted. a draw is fair now.', 'Đồng ý. Hoà lúc này là hợp lý.']],
    sour: [['declined. noted. i will collect.', 'Bị từ chối. Ghi nhận. Tôi sẽ đòi lại.'], ['you refused. the price just went up.', 'Bạn từ chối. Giá vừa tăng.']],
    nmOffer: [['offering a draw. last time i ask.', 'Tôi đề nghị hoà. Lần cuối tôi hỏi.']],
    nmSour: [['refused. every move costs you now.', 'Bị từ chối. Giờ mỗi nước đều tính tiền bạn.']],
  },
  monk: {
    offer: [['a draw?', 'Hoà chứ?'], ['enough. a draw.', 'Đủ rồi. Hoà.']],
    take: [['yes. enough.', 'Được. Đủ rồi.']],
    sour: [['then we go on.', 'Vậy đánh tiếp.'], ['...', '...']],
    nmOffer: [['a draw. ask me again and i will not.', 'Hoà. Lần sau ta không hỏi nữa.']],
    nmSour: [['so be it.', 'Vậy thì tuỳ con.']],
  },
  sumo: {
    offer: [['hey, draw? i am hungry.', 'Ê, hoà không? Tôi đói rồi.'], ['draw? i am tired.', 'Hoà nha? Tôi mệt rồi.']],
    take: [['ok! draw! lunch!', 'Ok! Hoà! Đi ăn!'], ['fine, draw. you got me.', 'Thôi, hoà. Cậu được.']],
    sour: [['ah! you said no! now i push!', 'Á! Cậu từ chối! Giờ tôi đẩy nè!'], ['no? okay. i hit harder now.', 'Không hả? Ok. Giờ tôi đánh mạnh hơn.']],
    nmOffer: [['draw. say yes or i push.', 'Hoà. Đồng ý đi hoặc tao đẩy.']],
    nmSour: [['no? then you are flat.', 'Không hả? Vậy mày bẹp.']],
  },
  queen: {
    offer: [['a draw? i will allow it.', 'Hoà không? Chị cho phép.'], ['call it a draw, dear. it is kind of me.', 'Hoà đi em. Chị tử tế lắm rồi đó.']],
    take: [['fine. a draw. do not get used to it.', 'Được. Hoà. Đừng quen.'], ['accepted. once.', 'Đồng ý. Một lần thôi.']],
    sour: [['you said no? how brave. how silly.', 'Em từ chối hả? Gan ghê. Dại ghê.'], ['you refused me. now i play for real.', 'Em từ chối chị. Giờ chị đánh thật.']],
    nmOffer: [['take the draw, little one. it is a gift.', 'Nhận hoà đi cưng. Chị cho đó.']],
    nmSour: [['refused? then you lose slowly.', 'Từ chối hả? Vậy em thua từ từ.']],
  },
  mirror: {
    offer: [['draw proposed. probability of your win: low.', 'Đề nghị hoà. Khả năng bạn thắng: thấp.'], ['proposal: draw. optimal for both.', 'Đề xuất: hoà. Tối ưu cho cả hai.']],
    take: [['request accepted. draw.', 'Chấp nhận yêu cầu. Hoà.']],
    sour: [['proposal rejected. switching to attack.', 'Đề xuất bị bác. Chuyển sang tấn công.'], ['declined. aggression increased.', 'Bị từ chối. Mức tấn công tăng.']],
    nmOffer: [['final proposal: draw.', 'Đề xuất cuối: hoà.']],
    nmSour: [['rejected. no more mercy parameters.', 'Bị bác. Hết tham số nhân nhượng.']],
  },
}

const pickOne = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]
export function drawLine(bot: BotId, kind: 'offer' | 'take' | 'sour', nightmare: boolean): string {
  const s = DRAW_LINES[bot]
  const pool = nightmare && kind !== 'take' ? (kind === 'offer' ? s.nmOffer : s.nmSour) : s[kind]
  return tr(pickOne(pool))
}
