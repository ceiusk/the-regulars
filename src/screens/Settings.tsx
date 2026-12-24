import { tr, getLang, setLang } from '../i18n'
import { useState } from 'react'
import { resetAll } from '../game/storage'
import type { Settings as S } from '../game/storage'

export function Settings({ settings, onChange, onBack, onReset }: { settings: S; onChange: (s: S) => void; onBack: () => void; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const t = (k: 'sound' | 'haptics' | 'dialogue', label: string) => (
    <div className="setrow"><span>{label}</span><div className="seg"><button className={settings[k] ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: true })}>ON</button><button className={!settings[k] ? 'on' : ''} onClick={() => onChange({ ...settings, [k]: false })}>OFF</button></div></div>
  )
  return (
    <div className="screen settings">
      <header className="bar"><button onClick={onBack}>‹ CH.0</button><b>SETTINGS</b></header>
      {t('sound', 'sound')}
      {t('haptics', 'haptics')}
      <div className="setrow"><span>{tr(['language', 'ngôn ngữ'])}</span><div className="seg"><button className={getLang() === 'vi' ? 'on' : ''} onClick={() => setLang('vi')}>VI</button><button className={getLang() === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button></div></div>
      <div className="setrow"><span>panel intensity</span><div className="seg"><button className={settings.intensity === 'full' ? 'on' : ''} onClick={() => onChange({ ...settings, intensity: 'full' })}>FULL</button><button className={settings.intensity === 'reduced' ? 'on' : ''} onClick={() => onChange({ ...settings, intensity: 'reduced' })}>REDUCED</button></div></div>
      {t('dialogue', 'dialogue')}
      <div className="setrow"><span>board style</span><div className="seg">{([['25', '2.5D'], ['3d', '3D'], ['2d', 'FLAT']] as const).map(([k, l]) => <button key={k} className={settings.boardStyle === k ? 'on' : ''} onClick={() => onChange({ ...settings, boardStyle: k })}>{l}</button>)}</div></div>
      <div className="setrow col">
        {!confirm ? <button className="danger" onClick={() => setConfirm(true)}>RESET SAVE DATA</button> : (
          <div className="panelbox"><b>erase every chapter, stamp and record?</b>
            <div className="row"><button className="danger" onClick={() => { resetAll(); setConfirm(false); onReset() }}>ERASE</button><button onClick={() => setConfirm(false)}>CANCEL</button></div></div>
        )}
      </div>
      <p className="fine">THE REGULARS · pure chess. no accounts, no ads. everything stays on this device.</p>
    </div>
  )
}
