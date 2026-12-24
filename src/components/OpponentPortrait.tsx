import type { ReactElement } from 'react'
import type { BotId } from '../data/story'
import { INK, PAPER } from './Piece'

const I = INK
const P = '#f7f4ec' // select-screen paper
void PAPER

// Cropped close-ups: each is drawn for its own panel size and scaled with "slice" so the panel edge cuts the face.
const SIZE: Record<BotId, [number, number]> = {
  intern: [212, 118], gremlin: [150, 118], accountant: [150, 118], monk: [212, 118], sumo: [370, 132], queen: [370, 172], mirror: [370, 96],
}

const Tone = ({ id, c = I, o = 0.55 }: { id: string; c?: string; o?: number }) => (
  <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.05" fill={c} opacity={o} /></pattern>
)

const ART: Record<BotId, (locked: boolean) => ReactElement> = {
  intern: () => (
    <>
      <defs><Tone id="t-in" /></defs>
      <rect width="212" height="118" fill={P} />
      <path d="M-10 -6H230V30Q150 50 70 40Q20 36 -10 44Z" fill={I} />
      <path d="M-10 44Q20 36 70 40Q150 50 230 30L230 40Q150 62 70 52Q20 48 -10 56Z" fill="url(#t-in)" />
      <ellipse cx="62" cy="66" rx="24" ry="10" fill={P} stroke={I} strokeWidth="3" /><circle cx="74" cy="66" r="7" fill={I} />
      <ellipse cx="140" cy="64" rx="24" ry="10" fill={P} stroke={I} strokeWidth="3" /><circle cx="152" cy="64" r="7" fill={I} />
      <path d="M36 52L84 56M116 50L168 54" stroke={I} strokeWidth="4" />
      <path d="M100 74L96 92L106 94" fill="none" stroke={I} strokeWidth="2.5" />
      <path d="M-4 118V100Q30 88 78 104L96 118Z" fill={I} />
      <path d="M150 118L222 40V76L192 118Z" fill={I} />
      <path d="M160 116L216 54" stroke={P} strokeWidth="2" strokeDasharray="6 5" />
    </>
  ),
  gremlin: () => (
    <>
      <defs><Tone id="t-gr" c={P} o={0.35} /></defs>
      <rect width="150" height="118" fill={I} />
      <path d="M-6 0Q10 60 60 70" fill="none" stroke={P} strokeWidth="1.5" opacity="0.6" />
      <rect x="0" y="86" width="150" height="32" fill="url(#t-gr)" />
      <path d="M36 46Q50 38 66 50Q52 58 36 46Z" fill={P} /><circle cx="54" cy="48" r="3.4" fill={I} />
      <path d="M88 50Q102 38 118 46Q104 58 88 50Z" fill={P} /><circle cx="104" cy="48" r="3.4" fill={I} />
      <path d="M24 76Q76 118 128 72Q76 92 24 76Z" fill={P} />
      <path d="M44 84L46 92M58 88L59 97M72 90L72 99M86 89L86 97M100 86L99 94M114 80L112 87" stroke={I} strokeWidth="1.8" />
    </>
  ),
  accountant: () => (
    <>
      <defs><Tone id="t-ac" /></defs>
      <rect width="150" height="118" fill={P} />
      <path d="M-4 -4H154V16Q80 8 -4 20Z" fill={I} />
      <rect x="44" y="22" width="50" height="34" fill={I} stroke={I} strokeWidth="5" />
      <path d="M62 25L80 25L64 53L52 53Z" fill={P} /><path d="M84 25L89 25L84 34Z" fill={P} /><circle cx="86" cy="47" r="2.5" fill={P} />
      <rect x="100" y="22" width="56" height="34" fill={P} stroke={I} strokeWidth="5" />
      <ellipse cx="128" cy="39" rx="16" ry="10" fill={P} stroke={I} strokeWidth="2.5" /><circle cx="132" cy="39" r="6" fill={I} />
      <path d="M94 36H100" stroke={I} strokeWidth="5" /><path d="M44 34L-4 28" stroke={I} strokeWidth="4" />
      <path d="M-4 66Q30 60 60 70" fill="none" stroke={I} strokeWidth="2" />
      <path d="M126 58L146 58L144 68L128 68Z" fill={I} />
      <path d="M128 68L144 68L150 118L122 118Z" fill={I} />
      <path d="M118 62L136 76L128 58Z M154 62L136 76L146 58Z" fill={P} stroke={I} strokeWidth="2" />
      <path d="M136 78L136 116" stroke={P} strokeWidth="1.5" />
      <rect x="-6" y="100" width="40" height="22" fill="url(#t-ac)" />
    </>
  ),
  monk: () => (
    <>
      <defs><Tone id="t-mo" o={0.4} /></defs>
      <rect width="212" height="118" fill={P} />
      <path d="M128 8Q184 6 186 52L194 68L184 72L186 82Q184 98 168 100L150 100" fill="none" stroke={I} strokeWidth="4" strokeLinejoin="round" />
      <path d="M156 52Q166 59 176 52" fill="none" stroke={I} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M130 52Q122 62 132 76" fill="none" stroke={I} strokeWidth="3" />
      <path d="M152 74Q166 80 178 72" fill="none" stroke={I} strokeWidth="2" />
      <path d="M96 118Q112 98 150 100L222 100V118Z" fill={I} />
      <path d="M150 100L180 118" stroke={P} strokeWidth="2" />
      <path d="M20 106Q40 98 60 106" fill="none" stroke={I} strokeWidth="1.5" />
      <path d="M118 20Q112 40 128 60" fill="none" stroke={I} strokeWidth="1.5" opacity="0.5" />
      <rect x="118" y="26" width="14" height="34" fill="url(#t-mo)" />
    </>
  ),
  sumo: () => (
    <>
      <defs><Tone id="t-su" c={P} o={0.4} /></defs>
      <rect width="370" height="132" fill={P} />
      <circle cx="58" cy="8" r="16" fill={I} /><rect x="52" y="14" width="12" height="22" fill={I} />
      <ellipse cx="36" cy="72" rx="64" ry="58" fill={I} />
      <path d="M40 62L74 70M46 84Q62 92 80 86" fill="none" stroke={P} strokeWidth="3" />
      <path d="M30 50L70 58" stroke={P} strokeWidth="5" />
      <path d="M96 132Q116 62 218 52Q330 48 380 86V132Z" fill={I} />
      <path d="M230 66Q290 84 320 132M250 56Q270 70 300 76" fill="none" stroke={P} strokeWidth="2" />
      <path d="M160 132Q190 92 250 84L300 132Z" fill="url(#t-su)" />
    </>
  ),
  queen: () => (
    <>
      <defs><Tone id="t-qu" /></defs>
      <rect width="370" height="172" fill={P} />
      <rect x="150" y="0" width="230" height="172" fill="url(#t-qu)" opacity="0.18" />
      <rect x="168" y="46" width="196" height="92" fill={P} stroke={I} strokeWidth="6" />
      <path d="M176 92Q262 38 356 92Q262 136 176 92Z" fill={P} stroke={I} strokeWidth="4" />
      <circle cx="268" cy="90" r="34" fill={I} />
      <circle cx="268" cy="90" r="14" fill="#000" stroke={P} strokeWidth="1.5" />
      <circle cx="254" cy="76" r="9" fill={P} /><circle cx="284" cy="104" r="4" fill={P} />
      <path d="M176 92L160 80M190 74L180 58M212 62L206 44M236 54L232 38M262 52L262 34M290 54L296 38M316 62L326 46M338 74L352 60" stroke={I} strokeWidth="3.5" />
      <path d="M176 38Q262 6 360 36" fill="none" stroke={I} strokeWidth="9" />
      <path d="M190 52L226 50M240 130L300 124" stroke={P} strokeWidth="2" opacity="0.9" />
      <path d="M200 140L330 52" stroke={P} strokeWidth="2.5" opacity="0.85" /><path d="M214 140L336 60" stroke={P} strokeWidth="1.2" opacity="0.8" />
      <path d="M0 0H196L182 36L168 2L150 58L134 12Q112 70 100 172H0Z" fill={I} />
      <path d="M20 20Q50 60 40 140M60 10Q90 70 74 160" fill="none" stroke={P} strokeWidth="1.8" opacity="0.7" />
      <path d="M150 120Q168 150 214 156L232 172H100Z" fill={I} />
      <path d="M180 138L370 120" stroke={I} strokeWidth="3" />
      <rect x="330" y="140" width="9" height="40" fill={I} transform="rotate(32 335 160)" /><rect x="333" y="146" width="3.5" height="14" fill="#d92323" transform="rotate(32 335 160)" />
      <rect x="150" y="136" width="70" height="30" fill="url(#t-qu)" opacity="0.6" />
    </>
  ),
  mirror: (locked) => (
    <>
      <defs>
        <pattern id="mi-sc" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.4" fill={P} opacity={locked ? 0.1 : 0.3} /></pattern>
        <pattern id="mi-bd" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill={P} opacity={locked ? 0.05 : 0.14} /><rect x="8" y="8" width="8" height="8" fill={P} opacity={locked ? 0.05 : 0.14} /></pattern>
      </defs>
      <rect width="370" height="96" fill="#000" />
      <g transform="translate(-24 14) scale(.85)">
        <path d="M232 92L246 12H350L364 92Z" fill="#0d0d0d" stroke={P} strokeWidth="3" opacity={locked ? 0.6 : 1} />
        <path d="M244 84L254 22H342L352 84Z" fill="url(#mi-bd)" />
        <path d="M244 84L254 22H342L352 84Z" fill="url(#mi-sc)" />
        <path d="M262 30L270 26" stroke={P} strokeWidth="2" opacity={locked ? 0.2 : 0.7} />
      </g>
    </>
  ),
}

export function Portrait({ id, locked, className }: { id: BotId; locked?: boolean; className?: string }) {
  const [w, h] = SIZE[id]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className={className ?? 'portrait'} aria-hidden="true">
      {ART[id](!!locked)}
    </svg>
  )
}

// Eye close-ups: 200 x 70
const eye = (cx: number, o: { rx?: number; ry?: number; px?: number; py?: number; r?: number } = {}) => {
  const rx = o.rx ?? 22, ry = o.ry ?? 13
  return (
    <g>
      <ellipse cx={cx} cy="38" rx={rx} ry={ry} fill={P} stroke={I} strokeWidth="3" />
      <circle cx={cx + (o.px ?? 0)} cy={38 + (o.py ?? 0)} r={o.r ?? 8} fill={I} />
      <circle cx={cx + (o.px ?? 0) - 2.5} cy={35 + (o.py ?? 0)} r="2.4" fill={P} />
    </g>
  )
}
const EYES: Record<BotId, ReactElement> = {
  intern: (
    <>
      {eye(62, { ry: 16, r: 6, py: -1 })}{eye(138, { ry: 16, r: 6, py: -1 })}
      <path d="M36 14L80 8M164 14L120 8" stroke={I} strokeWidth="4" />
      <path d="M0 0H200V12H0Z" fill={I} /><path d="M90 6L110 6" stroke={P} strokeWidth="2" />
    </>
  ),
  gremlin: (
    <>
      {eye(62, { ry: 8, r: 6, px: 3 })}{eye(138, { ry: 8, r: 6, px: -3 })}
      <path d="M34 22L84 32M166 22L116 32" stroke={I} strokeWidth="5" />
      <path d="M0 0H200V16Q100 24 0 16Z" fill={I} />
    </>
  ),
  accountant: (
    <>
      {eye(62, { ry: 11 })}{eye(138, { ry: 11 })}
      <rect x="34" y="20" width="56" height="38" fill="none" stroke={I} strokeWidth="4" /><rect x="110" y="20" width="56" height="38" fill="none" stroke={I} strokeWidth="4" />
      <path d="M90 32L110 32" stroke={I} strokeWidth="4" />
      <path d="M36 14L88 14M112 14L164 14" stroke={I} strokeWidth="3" />
    </>
  ),
  monk: (
    <>
      <path d="M38 38Q62 52 86 38M114 38Q138 52 162 38" fill="none" stroke={I} strokeWidth="5" strokeLinecap="round" />
      <path d="M38 20Q62 14 86 22M114 22Q138 14 162 20" fill="none" stroke={I} strokeWidth="3" />
    </>
  ),
  sumo: (
    <>
      {eye(62, { rx: 18, ry: 7, r: 5 })}{eye(138, { rx: 18, ry: 7, r: 5 })}
      <path d="M30 18L90 28M170 18L110 28" stroke={I} strokeWidth="9" />
    </>
  ),
  queen: (
    <>
      {eye(62, { rx: 22, ry: 9, r: 6 })}{eye(138, { rx: 22, ry: 9, r: 6 })}
      <path d="M38 30L26 24M162 30L174 24M42 26L34 18M158 26L166 18" stroke={I} strokeWidth="3" />
      <rect x="30" y="18" width="64" height="40" fill="none" stroke={I} strokeWidth="3" /><rect x="106" y="18" width="64" height="40" fill="none" stroke={I} strokeWidth="3" />
      <path d="M0 0H200V10L150 18L100 6L50 18L0 10Z" fill={I} />
    </>
  ),
  mirror: (
    <>
      <rect x="0" y="0" width="200" height="70" fill={I} />
      <rect x="44" y="22" width="30" height="26" fill={P} /><rect x="126" y="22" width="30" height="26" fill={P} />
      {Array.from({ length: 14 }, (_, i) => <rect key={i} x="0" y={i * 5} width="200" height="1.6" fill={P} opacity="0.35" />)}
    </>
  ),
}

export function EyeCloseup({ id, className, locked }: { id: BotId; className?: string; locked?: boolean }) {
  return (
    <svg viewBox="0 0 200 70" preserveAspectRatio="xMidYMid slice" className={className ?? 'eyes'} aria-hidden="true">
      {id !== 'mirror' && <rect width="200" height="70" fill={locked ? '#bdb8ac' : P} />}
      {EYES[id]}
    </svg>
  )
}
