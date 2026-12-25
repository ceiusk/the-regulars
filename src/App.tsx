import { useEffect, useState } from 'react'
import { OpponentSelect } from './screens/OpponentSelect'
import { Game } from './screens/Game'
import { Result } from './screens/Result'
import { Scorebook } from './screens/Scorebook'
import { Title, ModePick } from './screens/Menu'
import OpponentPicker from './regulars/OpponentPicker'
import { REGULARS } from './regulars/data'
import { tr } from './i18n'
const QUOTE_EN: Record<string, string> = { intern: '...Seriously? Ok, one game.', gremlin: "Heh. Don't cry when you lose.", accountant: "Sit. Don't waste my time.", monk: 'Sit.', sumo: "Sit down! I'll wear you out!", queen: 'Me? ...Fine.' }
import './regulars/regulars.css'
import { Settings } from './screens/Settings'
import * as store from './game/storage'
import { configureFeedback, unlockAudio } from './game/audio'
import type { BotId } from './data/story'
import type { ColorPref, Mode } from './game/types'

type Screen = 'title' | 'mode' | 'picker' | 'select' | 'game' | 'result' | 'scorebook' | 'settings'

export default function App() {
  const saved0 = useState(() => store.getGame())[0]
  const [resume, setResume] = useState<store.SavedGame | null>(saved0)
  const [ghost, setGhost] = useState(false) // the cafe stays under the mode cards while they fade in
  const [screen, setScreen] = useState<Screen>(saved0 ? 'game' : 'title')
  const [settings, setSettings] = useState(store.getSettings())
  const prefs0 = store.getPrefs()
  const [mode, setMode] = useState<Mode>((saved0?.mode as Mode) ?? prefs0.mode)
  const [color, setColor] = useState<ColorPref>(prefs0.color)
  const [bot, setBot] = useState<BotId>((saved0?.botId as BotId) ?? 'intern')
  const [gameKey, setGameKey] = useState(0)
  const [resultId, setResultId] = useState('')
  const [, bump] = useState(0)
  useEffect(() => { const h = () => bump((n) => n + 1); window.addEventListener('panelmate-lang', h); return () => window.removeEventListener('panelmate-lang', h) }, [])
  const [epoch, setEpoch] = useState(0) // re-read storage after reset

  useEffect(() => {
    configureFeedback(settings.sound, settings.haptics)
    document.body.classList.toggle('reduced', settings.intensity === 'reduced')
  }, [settings])
  useEffect(() => {
    const h = () => setSettings(store.getSettings())
    window.addEventListener('panelmate-settings', h)
    const u = () => unlockAudio()
    window.addEventListener('pointerdown', u, { once: true })
    return () => window.removeEventListener('panelmate-settings', h)
  }, [])

  const change = (s: store.Settings) => { store.saveSettings(s); setSettings(s) }
  const [touched, setTouched] = useState(false)
  const play = (id: BotId) => { setResume(null); store.clearGame(); setBot(id); setGameKey((k) => k + 1); setScreen('game') }
  const setMode2 = (m: Mode) => { setMode(m); store.savePrefs({ mode: m, color }) }
  const setColor2 = (c: ColorPref) => { setTouched(true); setColor(c); store.savePrefs({ mode, color: c }) }

  const entry = screen === 'result' ? store.getScorebook().find((e) => e.id === resultId) : undefined

  return (
    <div className="app" key={epoch}>
      {(screen === 'title' || ghost) && <Title onPlay={() => { setGhost(true); setScreen('mode'); setTimeout(() => setGhost(false), 900) }} onScorebook={() => setScreen('scorebook')} onSettings={() => setScreen('settings')} />}
      {screen === 'mode' && <ModePick mode={mode} onBack={() => setScreen('title')} color={color} onColor={setColor2} onPick={(m) => { setMode2(m); setScreen('picker') }} />}
      {screen === 'picker' && <OpponentPicker onSitDown={(o) => play(o.id)} opponents={REGULARS.map((o) => ({ ...o, quote: tr([QUOTE_EN[o.id] ?? o.quote, o.quote]), locked: o.id === 'mirror' && !store.getFlags().queen.beaten }))} />}
      {screen === 'select' && (
        <OpponentSelect mode={mode} color={color} onMode={setMode2} onColor={setColor2}
          onPlay={play}
          onScorebook={() => { setScreen('scorebook') }} onSettings={() => setScreen('settings')} />
      )}
      {screen === 'game' && (
        <Game key={gameKey} resume={resume} botId={bot} mode={mode} colorPref={!store.getFlags()[bot].met && !touched ? 'w' : color} settings={settings}
          onExit={() => { store.clearGame(); setResume(null); setScreen('picker') }} onResult={(id) => { setResultId(id); setScreen('result') }} />
      )}
      {screen === 'result' && entry && (
        <Result entry={entry} onRematch={() => play(entry.botId)} onScorebook={() => setScreen('scorebook')} onSelect={() => setScreen('select')} />
      )}
      {screen === 'scorebook' && <Scorebook openId={resultId} onBack={() => { setResultId(''); setScreen('select') }} />}
      {screen === 'settings' && <Settings settings={settings} onChange={change} onBack={() => setScreen('select')} onReset={() => { setSettings(store.getSettings()); setEpoch((e) => e + 1); setScreen('select') }} />}
      {screen === 'result' && !entry && <div className="screen"><button onClick={() => setScreen('select')}>CH.0</button></div>}
    </div>
  )
}
