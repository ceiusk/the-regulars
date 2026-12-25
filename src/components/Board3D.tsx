import { useEffect, useRef } from 'react'
import type { Chess } from 'chess.js'
import { Scene3D } from './scene3d'

export interface Board3DProps {
  board: ReturnType<Chess['board']>
  flipped: boolean
  selected?: string | null
  targets: { sq: string; capture: boolean }[]
  last?: { from: string; to: string; key: number } | null
  checkSq?: string | null
  scope?: string[] // squares the latest move is aimed at
  hit?: { sq: string; key: number } | null
  zoomSq?: string | null
  reduced: boolean
  projRef?: React.MutableRefObject<((sq: string) => { x: number; y: number } | null) | null>
  onSquare: (sq: string) => void
  onFail: () => void
  disabled?: boolean
  mate?: 'w' | 'b' | null // checkmate close-up on the king of this colour
  stage?: boolean // hidden full-screen copy used only for big cuts when another board style is shown
}

export function Board3D({ board, flipped, selected, targets, last, checkSq, hit, zoomSq, reduced, projRef, onSquare, onFail, disabled, stage, mate, scope }: Board3DProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sc = useRef<Scene3D | null>(null)
  const pick = useRef(onSquare)
  pick.current = disabled ? () => undefined : onSquare

  useEffect(() => {
    try { sc.current = new Scene3D(ref.current!, (sq) => pick.current(sq), onFail); if (projRef && !stage) projRef.current = (sq) => sc.current?.project(sq) ?? null; if (stage) sc.current.holdMs = 3000; (window as any)[stage ? '__pmStage' : '__pmScene'] = sc.current; if (!stage) (window as any).__pmProj = (sq: string, h?: number) => sc.current?.project(sq, h) ?? null } catch { onFail(); return }
    return () => { sc.current?.dispose(); sc.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { sc.current?.setReduced(reduced) }, [reduced])
  useEffect(() => { sc.current?.setFlipped(flipped) }, [flipped])
  useEffect(() => { sc.current?.sync(board as never, last ?? null) }, [board, last])
  useEffect(() => { sc.current?.setHighlights({ selected, targets, last, checkSq, scope }) }, [selected, targets, last, checkSq, scope])
  useEffect(() => { sc.current?.zoom(zoomSq ?? null) }, [zoomSq])
  useEffect(() => { sc.current?.mate(mate ?? null) }, [mate])
  useEffect(() => {
    const el = ref.current
    if (!el || !hit || reduced) return
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit')
  }, [hit?.key, reduced]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="board3d" aria-label="chess board" />
}
