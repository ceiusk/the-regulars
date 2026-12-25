// Small built-in opening dictionary. Each entry is a SAN prefix sequence; longest match wins.
const LINES: [string, string][] = [
  ['e4', "king's pawn game"],
  ['e4 e5', 'open game'],
  ['e4 e5 Nf3', "king's knight opening"],
  ['e4 e5 Nf3 Nc6', 'open game, two knights'],
  ['e4 e5 Nf3 Nc6 Bb5', 'ruy lopez'],
  ['e4 e5 Nf3 Nc6 Bc4', 'italian game'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'giuoco piano'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'two knights defense'],
  ['e4 e5 Nf3 Nc6 d4', 'scotch game'],
  ['e4 e5 Nf3 Nf6', "petrov's defense"],
  ['e4 e5 Nf3 d6', 'philidor defense'],
  ['e4 e5 f4', "king's gambit"],
  ['e4 e5 Nc3', 'vienna game'],
  ['e4 e5 Bc4', "bishop's opening"],
  ['e4 e5 d4', 'center game'],
  ['e4 c5', 'sicilian defense'],
  ['e4 c5 Nf3 d6', 'sicilian, najdorf family'],
  ['e4 c5 Nf3 Nc6', 'sicilian, old main line'],
  ['e4 c5 c3', 'sicilian, alapin'],
  ['e4 e6', 'french defense'],
  ['e4 e6 d4 d5', 'french, main line'],
  ['e4 c6', 'caro-kann defense'],
  ['e4 c6 d4 d5', 'caro-kann, main line'],
  ['e4 d5', 'scandinavian defense'],
  ['e4 d6', 'pirc defense'],
  ['e4 g6', 'modern defense'],
  ['e4 Nf6', "alekhine's defense"],
  ['d4', "queen's pawn game"],
  ['d4 d5', 'closed game'],
  ['d4 d5 c4', "queen's gambit"],
  ['d4 d5 c4 e6', "queen's gambit declined"],
  ['d4 d5 c4 dxc4', "queen's gambit accepted"],
  ['d4 d5 c4 c6', 'slav defense'],
  ['d4 d5 Bf4', 'london system'],
  ['d4 Nf6', 'indian game'],
  ['d4 Nf6 c4 g6', "king's indian setup"],
  ['d4 Nf6 c4 e6', 'nimzo / queen\'s indian family'],
  ['d4 Nf6 Bg5', 'trompowsky attack'],
  ['d4 Nf6 Nf3', 'indian game, nf3'],
  ['d4 f5', 'dutch defense'],
  ['c4', 'english opening'],
  ['c4 e5', 'english, reversed sicilian'],
  ['Nf3', 'reti opening'],
  ['Nf3 d5', 'reti, queen\'s pawn'],
  ['f4', "bird's opening"],
  ['b3', 'nimzo-larsen attack'],
  ['g3', "king's fianchetto"],
  ['b4', 'polish opening'],
  ['e3', 'van\'t kruijs opening'],
  ['f3', 'barnes opening'],
  ['g4', 'grob attack'],
]

import { viLine } from './vi'

export function openingName(sans: string[]): string {
  let best = 'unnamed opening'
  let bestLen = 0
  for (const [line, name] of LINES) {
    const parts = line.split(' ')
    if (parts.length > bestLen && parts.length <= sans.length && parts.every((p, i) => sans[i].replace(/[+#]/g, '') === p)) {
      best = name
      bestLen = parts.length
    }
  }
  return viLine(best, 'opening')
}
