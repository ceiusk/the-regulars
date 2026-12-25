const RED = '#d92323'
/** Scope reticle drawn in a -1..1 box: red ring and ticks inside paper and ink outlines, so it reads on any piece. */
export function Reticle({ r = 1 }: { r?: number }) {
  const ticks = [0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); return `M${(c * 0.32).toFixed(2)} ${(s * 0.32).toFixed(2)}L${(c * 0.92).toFixed(2)} ${(s * 0.92).toFixed(2)}` }).join('')
  return (
    <g className="reticle" transform={`scale(${r})`} pointerEvents="none">
      <g fill="none">
        <g stroke="#111" strokeWidth="0.27"><circle r="0.55" /><path d={ticks} /></g>
        <g stroke="#f4f1ea" strokeWidth="0.17"><circle r="0.55" /><path d={ticks} /></g>
        <g stroke={RED} strokeWidth="0.09"><circle r="0.55" /><path d={ticks} /></g>
      </g>
      <circle r="0.1" fill="#111" /><circle r="0.055" fill={RED} />
    </g>
  )
}
