import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Chess } from 'chess.js'
import { Scene3D } from './scene3d'
import type { CutSpec } from './cutDirector'

export interface Board3DProps {
  board: ReturnType<Chess['board']>
  flipped: boolean
  selected?: string | null
  targets: { sq: string; capture: boolean }[]
  last?: { from: string; to: string; key: number } | null
  checkSq?: string | null
  scope?: string[]
  hit?: { sq: string; key: number } | null
  cut?: CutSpec | null
  reduced: boolean
  projRef?: React.MutableRefObject<((sq: string) => { x: number; y: number } | null) | null>
  onSquare: (sq: string) => void
  onFail: () => void
  disabled?: boolean
  stage?: boolean // hidden full-screen copy used only for big cuts when another board style is shown
}

export function Board3D({ board, flipped, selected, targets, last, checkSq, hit, cut, reduced, projRef, onSquare, onFail, disabled, stage, scope }: Board3DProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sc = useRef<Scene3D | null>(null)
  const pick = useRef(onSquare)
  pick.current = disabled ? () => undefined : onSquare
  const cutRef = useRef(cut ?? null)
  cutRef.current = cut ?? null

  useEffect(() => {
    try {
      sc.current = new Scene3D(ref.current!, (sq) => pick.current(sq), onFail)
      if (projRef && !stage) projRef.current = (sq) => sc.current?.project(sq) ?? null
      if (stage) { sc.current.upright = true; sc.current.holdMs = 3000; sc.current.cutDir.warm(); sc.current.cutDir.rehearse() }
      ;(window as any)[stage ? '__pmStage' : '__pmScene'] = sc.current
      if (!stage) (window as any).__pmProj = (sq: string, h?: number) => sc.current?.project(sq, h) ?? null
      // the cut effect cannot start a cut on mount (Scene3D did not exist yet): start it here, once
      sc.current.cut(cutRef.current)
    } catch { onFail(); return }
    return () => { sc.current?.cut(null); sc.current?.dispose(); sc.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { sc.current?.setReduced(reduced) }, [reduced])
  useEffect(() => { sc.current?.setFlipped(flipped) }, [flipped])
  useLayoutEffect(() => { sc.current?.sync(board as never, last ?? null) }, [board, last])
  useEffect(() => { sc.current?.setHighlights({ selected, targets, last, checkSq, scope }) }, [selected, targets, last, checkSq, scope])
  useLayoutEffect(() => { sc.current?.cut(cut ?? null) }, [cut])
  useEffect(() => {
    const el = ref.current
    if (!el || !hit || reduced) return
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit')
  }, [hit?.key, reduced]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="board3d" aria-label="chess board" />
}
