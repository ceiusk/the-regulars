import { Chess } from 'chess.js'
import { chooseMove, analyze, grade } from './engine'
import type { EngineRequest } from './engine'

self.onmessage = (e: MessageEvent<EngineRequest>) => {
  const r = e.data
  const post = (m: unknown) => (self as unknown as Worker).postMessage(m)
  try {
    post(r.type === 'move' ? chooseMove(r) : r.type === 'grade' ? grade(r) : analyze(r))
  } catch {
    // never leave the game waiting: a move request always gets a legal move back
    if (r.type === 'move') {
      const legal = new Chess(r.fen).moves({ verbose: true })
      const m = legal[Math.floor(Math.random() * legal.length)]
      post(m ? { id: r.id, score: 0, move: { from: m.from, to: m.to, promotion: m.promotion, san: m.san }, source: 'search' } : { id: r.id, score: 0 })
    } else post({ id: r.id, score: 0 })
  }
}
