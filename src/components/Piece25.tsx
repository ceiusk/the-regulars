import { INK, PAPER } from './Piece'
import type { PK } from '../game/types'

// Inked manga figures for the 2.5D board. Light comes from the upper left: the right/lower edge of every figure carries the
// shade (a solid sliver and a hatch band on white pieces, a paper rim on the lit edge of black ones). All shapes are one
// compound path so the same outline drives the halo, the ink line, the clip and the shading.
// Coordinates: x 0-100, base centre at (50, 90), CW winding so overlapping sub-paths union.
const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`
const FOOT = 'M24 90C24 85 30 82 37 80'
const FOOT_R = 'C70 82 76 85 76 90Z'

export const ART25: Record<PK, { body: string; face: string; trim: string }> = {
  p: {
    body: `M26 90C26 84 32 80 38 78C42 74 44 66 44 58L38 56C37 54 38 52 40 51L60 51C62 52 63 54 62 56L56 58C56 66 58 74 62 78C68 80 74 84 74 90Z${circ(50, 36, 15)}`,
    face: 'M42 35L48 38M58 35L52 38', trim: 'M36 86H64',
  },
  r: {
    body: 'M24 90C24 85 28 82 34 80L36 76C38 70 38 64 36 58L33 54L34 42L27 37L27 17L37 17L37 25L44 25L44 17L56 17L56 25L63 25L63 17L73 17L73 37L66 42L67 54L64 58C62 64 62 70 64 76L66 80C72 82 76 85 76 90Z',
    face: 'M38 34L47 37M62 34L53 37M42 46H58', trim: 'M34 50H66M30 86H70',
  },
  n: {
    body: 'M24 90C24 85 30 82 37 80C44 77 46 70 44 62C40 57 29 58 23 53C16 48 16 42 22 38L17 33C16 28 22 26 28 24L30 10L37 19C44 12 56 13 63 20C72 29 75 45 72 60C71 70 69 76 64 80C70 82 76 85 76 90Z',
    face: 'M35 28L44 31M20 42L23 43', trim: 'M55 20C62 28 64 40 62 54M64 24C70 32 70 44 68 54',
  },
  b: {
    body: `M26 90C26 85 32 82 38 80C44 77 45 72 44 66C37 62 29 54 29 42C29 30 39 21 50 13C61 21 71 30 71 42C71 54 63 62 56 66C55 72 56 77 62 80C68 82 74 85 74 90Z${circ(50, 9, 5.5)}`,
    face: 'M41 41L47 44M59 41L53 44M55 22L45 36', trim: 'M40 70H60M33 86H67',
  },
  q: {
    body: `M24 90C24 85 30 82 37 80C43 77 44 70 42 62C36 52 30 40 28 27L36 35L40 15L46 31L50 11L54 31L60 15L64 35L72 27C70 40 64 52 58 62C56 70 57 77 63 80${FOOT_R.slice(0, -1)}Z${circ(40, 12, 3.6)}${circ(50, 8, 3.8)}${circ(60, 12, 3.6)}${circ(27, 24, 3.4)}${circ(73, 24, 3.4)}`,
    face: 'M40 47L47 50M60 47L53 50M45 58H55', trim: 'M38 70H62M31 86H69',
  },
  k: {
    body: 'M24 90C24 85 30 82 37 80C43 77 44 70 42 62C32 54 22 44 24 34C26 26 36 24 45 24L45 17L36 17L36 8L45 8L45 1L55 1L55 8L64 8L64 17L55 17L55 24C64 24 74 26 76 34C78 44 68 54 58 62C56 70 57 77 63 80C70 82 76 85 76 90Z',
    face: 'M40 40L47 43M60 40L53 43M44 52H56', trim: 'M38 70H62M31 86H69',
  },
}

export const PK25 = Object.keys(ART25) as PK[]

/** One figure. `shade` is the id of the hatch pattern defined by the board. */
export function Fig25({ t, w }: { t: PK; w: boolean }) {
  const a = ART25[t]
  return (
    <g>
      <path d={a.body} fill={PAPER} stroke={PAPER} strokeWidth={12} strokeLinejoin="round" />
      <path d={a.body} fill={INK} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <path d={a.body} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" transform="translate(1.8 1.8)" />
      <g clipPath={`url(#b25c${t})`}>
        {w ? (
          <>
            <rect x="0" y="0" width="100" height="100" fill={INK} />
            <path d={a.body} fill="url(#b25pc)" transform="translate(-3 -0.6)" />
            <path d={a.body} fill={PAPER} transform="translate(-8.5 -1.8)" />
            <rect x="0" y="83" width="100" height="10" fill={INK} />
            <rect x="0" y="82" width="100" height="1.6" fill={PAPER} />
          </>
        ) : (
          <>
            <rect x="0" y="0" width="100" height="100" fill={PAPER} />
            <path d={a.body} fill={INK} transform="translate(3 1.6)" />
            <rect x="0" y="84" width="100" height="10" fill={INK} />
            <rect x="0" y="83" width="100" height="1.3" fill={PAPER} />
          </>
        )}
      </g>
      <path d={a.trim} fill="none" stroke={w ? INK : PAPER} strokeWidth={2.2} strokeLinecap="round" />
      <path d={a.face} fill="none" stroke={w ? INK : PAPER} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}
