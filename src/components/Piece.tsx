import type { PK } from '../game/types'

export const INK = '#111111'
export const PAPER = '#f4f1ea'

// Each silhouette lives in a 100x100 box. body = one filled shape (parts may overlap), face = stroked details.
export const PIECE_ART: Record<PK, { body: string; face: string }> = {
  // pawn: determined eyes
  p: {
    body: 'M37 32a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z M33 53L40 45L60 45L67 53Z M40 50L36 78L64 78L60 50Z M26 78L74 78L78 90L22 90Z',
    face: 'M41 29L48 32M59 29L52 32M45.5 37L46 37M54.5 37L54 37',
  },
  // knight: horse profile, sharp mane
  n: {
    body: 'M26 90L30 68Q30 52 44 40L37 38L27 48L17 46Q13 36 25 27L31 11L42 21Q58 11 70 27Q84 46 77 66L77 90Z M62 20L71 9L68 25L81 18L72 33L85 34L74 46Z',
    face: 'M33 30L41 33M19 41L21 42M44 52Q50 56 56 52',
  },
  // bishop: mitre slit like a narrowed eye
  b: {
    body: 'M50 5a5 5 0 1 0 .01 0Z M50 12Q74 30 67 51Q63 57 59 60L63 70L37 70L41 60Q37 57 33 51Q26 30 50 12Z M29 70L71 70L71 78L29 78Z M24 78L76 78L80 90L20 90Z',
    face: 'M37 40Q50 31 63 40Q50 45 37 40Z M52 17L60 27',
  },
  // rook: crenellations like a jaw
  r: {
    body: 'M23 13L37 13L37 22L44 22L44 13L56 13L56 22L63 22L63 13L77 13L77 35L68 43L70 74L30 74L32 43L23 35Z M21 74L79 74L83 90L17 90Z',
    face: 'M36 51L46 54M64 51L54 54M37 64L63 64M43 61L43 67M50 61L50 67M57 61L57 67',
  },
  // queen: crown spikes
  q: {
    body: 'M50 6L57 26L72 12L70 40L77 46L67 74L33 74L23 46L30 40L28 12L43 26Z M21 74L79 74L83 90L17 90Z',
    face: 'M37 52L46 55M63 52L54 55M44 63Q50 66 56 63',
  },
  // king: cross, tired eyes
  k: {
    body: 'M46 3L54 3L54 10L61 10L61 17L54 17L54 25L46 25L46 17L39 17L39 10L46 10Z M50 26Q77 28 75 52L67 57L69 74L31 74L33 57L25 52Q23 28 50 26Z M21 74L79 74L83 90L17 90Z',
    face: 'M35 45Q41 50 47 45M53 45Q59 50 65 45M36 53L45 53M55 53L64 53',
  },
}

interface Props { t: PK; white: boolean; className?: string; ghost?: boolean }

export function Piece({ t, white, className, ghost }: Props) {
  const art = PIECE_ART[t]
  return (
    <svg viewBox="0 0 100 100" className={className ?? 'piece'} aria-hidden="true" style={ghost ? { opacity: 0.5 } : undefined}>
      <path d={art.body} fill={PAPER} stroke={PAPER} strokeWidth={11} strokeLinejoin="round" />
      <path d={art.body} fill={INK} stroke={INK} strokeWidth={7} strokeLinejoin="miter" />
      <path d={art.body} fill={white ? PAPER : INK} />
      <path d={art.face} fill="none" stroke={white ? INK : PAPER} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Free-standing silhouette (for panel cuts): solid ink or outlined paper on any background. */
export function Silhouette({ t, fill, stroke, face, w = 100 }: { t: PK; fill: string; stroke: string; face: string; w?: number }) {
  const art = PIECE_ART[t]
  return (
    <svg viewBox="0 0 100 100" width={w} height={w} aria-hidden="true">
      <path d={art.body} fill={stroke} stroke={stroke} strokeWidth={7} strokeLinejoin="miter" />
      <path d={art.body} fill={fill} />
      <path d={art.face} fill="none" stroke={face} strokeWidth={3.2} strokeLinecap="round" />
    </svg>
  )
}
