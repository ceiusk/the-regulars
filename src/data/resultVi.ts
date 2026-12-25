import { getLang } from '../i18n'

// Chapter titles, playstyles and mate names are stored in English on each score entry; these map them to Vietnamese at display time.
const TITLE: Record<string, string> = {
  'thirty seconds left': 'Còn ba mươi giây', 'the clock won': 'Đồng hồ thắng', 'a quiet exit': 'Bỏ cuộc', 'the long walk out': 'Bước ra cửa',
  'the page left blank': 'Trang trắng', 'nobody turned the page': 'Không ai nhường', 'even ink': 'Hoà nhau',
  'the queen she gave away': 'Thí hậu', 'mate in the corner': 'Chiếu bí ở góc', 'pawn storm weather': 'Bão tốt', 'a quiet file': 'Xe xuống đáy',
  'the pudding game': 'Ván pudding', 'the audit': 'Kiểm toán', 'data updated': 'Đã cập nhật', 'deadline moved': 'Dời hạn',
  'a short chapter': 'Xong sớm', 'before the coffee cooled': 'Cà phê chưa nguội', 'worth the pudding': 'Đáng một cái pudding', 'the ink ran out': 'Hết đường',
  'one move too late': 'Chậm một nước', 'last panel': 'Khung cuối',
}
const STYLE: Record<string, string> = {
  "The Accountant's Nightmare": 'Ác mộng của Kế toán', 'Pudding Gambler': 'Con bạc pudding', 'Clock Criminal': 'Dân chơi sát giờ', 'Queen Trader': 'Đổi hậu sớm',
  'Endgame Janitor': 'Dọn tàn cuộc', 'Quiet Pusher': 'Đẩy tốt âm thầm', 'Counter Brawler': 'Phản công liên tục', 'Gambit Regular': 'Mê thí quân',
  'Slow Reader': 'Nghĩ chậm', 'Air-Con Regular': 'Khách quen', 'Back Room Walk-In': 'Khách phòng sau',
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
