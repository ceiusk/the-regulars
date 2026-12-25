import { getLang } from '../i18n'

// Chapter titles, playstyles and mate names are stored in English on each score entry; these map them to Vietnamese at display time.
const TITLE: Record<string, string> = {
  'thirty seconds left': 'ba mươi giây cuối', 'the clock won': 'đồng hồ thắng', 'a quiet exit': 'lặng lẽ rời bàn', 'the long walk out': 'chặng đường ra cửa',
  'the page left blank': 'trang giấy bỏ trống', 'nobody turned the page': 'không ai lật trang', 'even ink': 'mực ngang nhau',
  'the queen she gave away': 'quân hậu cho đi', 'mate in the corner': 'chiếu bí ở góc bàn', 'pawn storm weather': 'trời bão tốt', 'a quiet file': 'một cột yên lặng',
  'the pudding game': 'ván bánh pudding', 'the audit': 'buổi kiểm toán', 'data updated': 'dữ liệu đã cập nhật', 'deadline moved': 'dời hạn chót',
  'a short chapter': 'chương ngắn', 'before the coffee cooled': 'trước khi cà phê nguội', 'worth the pudding': 'đáng một cái pudding', 'the ink ran out': 'hết mực',
  'one move too late': 'chậm một nước', 'last panel': 'khung cuối',
}
const STYLE: Record<string, string> = {
  "The Accountant's Nightmare": 'Cơn ác mộng của Kế toán', 'Pudding Gambler': 'Con bạc pudding', 'Clock Criminal': 'Tội phạm đồng hồ', 'Queen Trader': 'Thương nhân quân hậu',
  'Endgame Janitor': 'Lao công tàn cuộc', 'Quiet Pusher': 'Kẻ đẩy lặng lẽ', 'Counter Brawler': 'Võ sĩ phản công', 'Gambit Regular': 'Khách quen thí quân',
  'Slow Reader': 'Người đọc chậm', 'Air-Con Regular': 'Khách quen máy lạnh', 'Back Room Walk-In': 'Khách phòng trong',
}
const MATE: Record<string, string> = {
  "ANASTASIA'S MATE": 'Chiếu bí Anastasia', "BLACKBURNE'S MATE": 'Chiếu bí Blackburne', "BODEN'S MATE": 'Chiếu bí Boden', "FOOL'S MATE": 'Chiếu bí 2 nước',
  "LEGAL'S MATE": 'Chiếu bí Legal', "SCHOLAR'S MATE": 'Chiếu bí 4 nước', 'ARABIAN MATE': 'Chiếu bí Ả Rập', 'BACK RANK MATE': 'Chiếu bí hàng cuối',
  'EPAULETTE MATE': 'Chiếu bí cầu vai', 'LADDER MATE': 'Chiếu bí bậc thang', 'OPERA MATE': 'Chiếu bí Opera', 'SMOTHERED MATE': 'Chiếu bí ngạt', MATE: 'Chiếu bí',
  'QUEEN MATE': 'Chiếu bí bằng Hậu', 'ROOK MATE': 'Chiếu bí bằng Xe', 'BISHOP MATE': 'Chiếu bí bằng Tượng', 'KNIGHT MATE': 'Chiếu bí bằng Mã', 'PAWN MATE': 'Chiếu bí bằng Tốt', 'KING MATE': 'Chiếu bí bằng Vua',
}
const STAMP: Record<string, string> = {
  intern: 'thắng bằng chiếu bí', gremlin: 'thắng khi còn dưới 30 giây (cờ chớp)', accountant: 'thắng khi còn trên 2 phút (cờ chớp)',
  monk: 'thắng ở tàn cuộc: hết hậu, còn 12 quân trở xuống', sumo: 'thắng mà không mất hậu', queen: 'chiếu bí Queen', mirror: 'đánh bại Mirror',
}
const vi = () => getLang() === 'vi'
export const viTitle = (s: string) => (vi() ? TITLE[s] ?? s : s)
export const viStyle = (s: string) => (vi() ? STYLE[s] ?? s : s)
export const viMate = (s: string) => (vi() ? MATE[s] ?? s : s)
export const viStamp = (id: string, en: string) => (vi() ? STAMP[id] ?? en : en)
