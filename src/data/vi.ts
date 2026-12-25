import { VI1 } from './vi1'
import { VI2 } from './vi2'
import { VI3 } from './vi3'
import { VI4 } from './vi4'
import { VI5 } from './vi5'
import { VI_LINES } from './lines'
import { VI6 } from './vi6'
import { getLang } from '../i18n'

const VI: Record<string, string> = { ...VI6, ...VI5, ...VI4, ...VI3, ...VI2, ...VI1, ...VI_LINES }
/** vietnamese version of an english line when one exists, else the english line */
export const viLine = (en: string): string => (getLang() === 'vi' ? VI[en] ?? en : en)
export const viCoverage = (lines: string[]) => lines.filter((l) => VI[l]).length / Math.max(1, lines.length)
