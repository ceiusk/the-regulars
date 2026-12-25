import { useRef, useState } from 'react'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import { getFlags } from '../game/storage'
import { CafeScene } from '../components/CafeScene'
import { tr, getLang, setLang } from '../i18n'
import type { ColorPref, Mode } from '../game/types'

const BASE = import.meta.env.BASE_URL

export function Title({ onPlay, onScorebook, onSettings }: { onPlay: () => void; onScorebook: () => void; onSettings: () => void }) {
  const enter = useRef<(() => Promise<void>) | null>(null)
  const [going, setGoing] = useState(false)
  const go = () => { if (going) return; setGoing(true); void (enter.current?.() ?? Promise.resolve()).then(onPlay) }
  return (
    <div className={'screen title' + (getLang() === 'vi' ? ' vn' : '') + (going ? ' going' : '')}>
      <CafeScene enterRef={enter} />
      <div className="t-lang seg" role="group" aria-label="language"><button className={getLang() === 'vi' ? 'on' : ''} onClick={() => setLang('vi')}>VI</button><button className={getLang() === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button></div>
      <div className="t-box">
        <button className="t-play" onClick={go}><img src={`${BASE}logo.png`} alt="" width="26" height="26" />{tr(['STEP INSIDE', 'VÀO QUÁN'])}</button>
        <div className="t-row"><button onClick={onScorebook}>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</button><i aria-hidden>·</i><button onClick={onSettings}>{tr(['SETTINGS', 'CÀI ĐẶT'])}</button></div>
      </div>
      <div className="t-wipe" />
    </div>
  )
}

export function ModePick({ mode, color, onColor, onPick, onBack }: { mode: Mode; color: ColorPref; onColor: (c: ColorPref) => void; onPick: (m: Mode) => void; onBack: () => void }) {
  const unlocked = getFlags().monk.beaten
  const [shake, setShake] = useState(false)
  const cards: { id: Mode | 'nightmare'; name: string; line: string }[] = [
    { id: 'normal', name: tr(['NORMAL', 'THƯỜNG']), line: tr(['no clock. take your time. takebacks allowed.', 'không đồng hồ. cứ thong thả. được đi lại nước.']) },
    { id: 'rapid', name: tr(['RAPID', 'NHANH']), line: tr(['10 minutes each. no increment.', 'mỗi bên 10 phút. không cộng giờ.']) },
    { id: 'nightmare', name: 'NIGHTMARE', line: unlocked ? tr(['stronger regulars. five hearts. meaner lines.', 'đối thủ mạnh hơn. năm trái tim. thoại ác hơn.']) : tr(['the lights are off. not yet.', 'đèn đã tắt. chưa phải lúc.']) },
  ]
  return (
    <div className={'screen modepick' + (getLang() === 'vi' ? ' vn' : '')}>
      <header><button className="ghost" onClick={onBack}>{tr(['BACK', 'QUAY LẠI'])}</button><img src={`${BASE}logo.png`} alt="" width="44" height="44" /><h2>{tr(['CHOOSE MODE', 'CHỌN CHẾ ĐỘ'])}</h2></header>
      <div className="m-cards">
        {cards.map((c) => {
          const night = c.id === 'nightmare'
          const locked = night && !unlocked
          return (
            <button key={c.id} className={'m-card ' + (night ? 'night' : 'day') + (locked ? ' locked' : '') + (c.id === mode ? ' on' : '') + (night && shake ? ' shake' : '')}
              onAnimationEnd={() => setShake(false)}
              onClick={() => { if (locked) { setShake(true); return } onPick(c.id as Mode) }}>
              <i style={{ backgroundImage: `url(${BASE}assets/menu/cafe_front.webp)`, backgroundPosition: c.id === 'normal' ? '12% 63%' : c.id === 'rapid' ? '78% 66%' : '78% 58%' }} />
              <b>{c.name}</b><span>{c.line}</span>{locked && <em>{tr(['LOCKED', 'ĐÃ KHOÁ'])}</em>}
            </button>
          )
        })}
      </div>
      <div className="seg m-color" role="group" aria-label="color">
        {([['w', tr(['WHITE', 'TRẮNG'])], ['b', tr(['BLACK', 'ĐEN'])], ['random', tr(['RANDOM', 'NGẪU NHIÊN'])]] as const).map(([c, l]) => <button key={c} className={color === c ? 'on' : ''} onClick={() => onColor(c)}>{l}</button>)}
      </div>
    </div>
  )
}
