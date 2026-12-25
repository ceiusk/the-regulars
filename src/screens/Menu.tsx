import { useState } from 'react'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import { getFlags } from '../game/storage'
import { CafeScene } from '../components/CafeScene'
import { tr, getLang, setLang } from '../i18n'
import type { ColorPref, Mode } from '../game/types'

const BASE = import.meta.env.BASE_URL

export function Title({ onPlay, onScorebook, onSettings }: { onPlay: () => void; onScorebook: () => void; onSettings: () => void }) {
  return (
    <div className={'screen title' + (getLang() === 'vi' ? ' vn' : '')}>
      <CafeScene />
      <div className="t-lang seg" role="group" aria-label="language"><button className={getLang() === 'vi' ? 'on' : ''} onClick={() => setLang('vi')}>VI</button><button className={getLang() === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button></div>
      <div className="t-box">
        <button className="t-play" onClick={onPlay}><img src={`${BASE}logo.png`} alt="" width="30" height="30" />{tr(['STEP INSIDE', 'VÀO QUÁN'])}</button>
        <div className="t-row"><button onClick={onScorebook}>{tr(['SCOREBOOK', 'SỔ ĐIỂM'])}</button><button onClick={onSettings}>{tr(['SETTINGS', 'CÀI ĐẶT'])}</button></div>
      </div>
    </div>
  )
}

export function ModePick({ mode, color, onColor, onPick, onBack }: { mode: Mode; color: ColorPref; onColor: (c: ColorPref) => void; onPick: (m: Mode) => void; onBack: () => void }) {
  const unlocked = getFlags().monk.beaten
  const [shake, setShake] = useState(false)
  const cards: { id: Mode | 'nightmare'; name: string; line: string; sub: string }[] = [
    { id: 'normal', name: tr(['NORMAL', 'THƯỜNG']), line: tr(['no clock. take your time. takebacks allowed.', 'không đồng hồ. cứ thong thả. được đi lại nước.']), sub: tr(['daytime', 'ban ngày']) },
    { id: 'rapid', name: tr(['RAPID', 'NHANH']), line: tr(['10 minutes each. no increment.', 'mỗi bên 10 phút. không cộng giờ.']), sub: tr(['daytime', 'ban ngày']) },
    { id: 'nightmare', name: 'NIGHTMARE', line: unlocked ? tr(['stronger regulars. five hearts. meaner lines.', 'đối thủ mạnh hơn. năm trái tim. thoại ác hơn.']) : tr(['beat monk to unlock.', 'thắng monk để mở khoá.']), sub: tr(['after closing', 'sau giờ đóng cửa']) },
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
              <b>{c.name}</b><span>{c.line}</span><em>{locked ? tr(['LOCKED', 'ĐÃ KHOÁ']) : c.sub}</em>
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
