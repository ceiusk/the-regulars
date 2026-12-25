import { tr, getLang, setLang } from '../i18n'
import { useState } from 'react'
import { resetAll } from '../game/storage'
import type { Settings as S } from '../game/storage'

export function Settings({ settings, onChange, onBack, onReset }: { settings: S; onChange: (s: S) => void; onBack: () => void; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const t = (k: 'sound' | 'haptics' | 'dialogue', label: string) => (
    <div className="setrow"><span>{label}</span><div className="seg"><button className={settings[k] ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: true })}>{tr(['ON', 'BẬT'])}</button><button className={!settings[k] ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: false })}>{tr(['OFF', 'TẮT'])}</button></div></div>
  )
  return (
    <div className="screen settings">
      <header className="bar"><button onClick={onBack}>‹ CH.0</button><b>{tr(['SETTINGS', 'CÀI ĐẶT'])}</b></header>
      {t('sound', tr(['sound', 'âm thanh']))}
      {t('haptics', tr(['haptics', 'rung']))}
      <div className="setrow"><span>{tr(['language', 'ngôn ngữ'])}</span><div className="seg"><button className={getLang() === 'vi' ? 'on' : ''} onClick={() => setLang('vi')}>VI</button><button className={getLang() === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button></div></div>
      <div className="setrow"><span>{tr(['panel intensity', 'hiệu ứng khung'])}</span><div className="seg"><button className={settings.intensity === 'full' ? 'on' : ''} onClick={() => onChange({ ...settings, intensity: 'full' })}>{tr(['FULL', 'ĐẦY ĐỦ'])}</button><button className={settings.intensity === 'reduced' ? 'on' : ''} onClick={() => onChange({ ...settings, intensity: 'reduced' })}>{tr(['REDUCED', 'GIẢM'])}</button></div></div>
      {t('dialogue', tr(['dialogue', 'thoại nhân vật']))}
      <div className="setrow"><span>{tr(['board style', 'kiểu bàn cờ'])}</span><div className="seg">{([['25', '2.5D'], ['3d', '3D'], ['2d', tr(['FLAT', 'PHẲNG'])]] as const).map(([k, l]) => <button key={k} className={settings.boardStyle === k ? 'on' : ''} onClick={() => onChange({ ...settings, boardStyle: k })}>{l}</button>)}</div></div>
      <div className="setrow col">
        {!confirm ? <button className="danger" onClick={() => setConfirm(true)}>{tr(['RESET SAVE DATA', 'XOÁ DỮ LIỆU'])}</button> : (
          <div className="panelbox"><b>{tr(['erase every chapter, stamp and record?', 'Xoá hết chương, dấu và kỷ lục?'])}</b>
            <div className="row"><button className="danger" onClick={() => { resetAll(); setConfirm(false); onReset() }}>{tr(['ERASE', 'XOÁ'])}</button><button onClick={() => setConfirm(false)}>{tr(['CANCEL', 'HUỶ'])}</button></div></div>
        )}
      </div>
      <p className="fine">THE REGULARS · {tr(['pure chess. no accounts, no ads. everything stays on this device.', 'Cờ vua thuần. Không tài khoản, không quảng cáo. Mọi thứ nằm trong máy bạn.'])}</p>
    </div>
  )
}
