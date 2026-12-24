import { chooseMove, analyze, grade } from './engine'
import type { EngineRequest } from './engine'

self.onmessage = (e: MessageEvent<EngineRequest>) => {
  const r = e.data
  try {
    ;(self as unknown as Worker).postMessage(r.type === 'move' ? chooseMove(r) : r.type === 'grade' ? grade(r) : analyze(r))
  } catch {
    ;(self as unknown as Worker).postMessage({ id: r.id, score: 0 })
  }
}
