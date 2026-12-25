import { VI1 } from './vi1'
import { VI2 } from './vi2'
import { VI3 } from './vi3'
import { VI4 } from './vi4'
import { VI5 } from './vi5'
import { VI_LINES } from './lines'
import { VI6 } from './vi6'
import { getLang } from '../i18n'

const VI: Record<string, string> = { ...VI6, ...VI5, ...VI4, ...VI3, ...VI2, ...VI1 }
/** Vietnamese for an english line. `scope` (a bot id, 'player' or a piece letter) picks that speaker's own wording first, so two speakers sharing one english line can differ; an empty string means that speaker stays silent. */
export const viLine = (en: string, scope?: string): string => {
  if (getLang() !== 'vi') return en
  return (scope ? VI_LINES[`${scope}|${en}`] : undefined) ?? VI[en] ?? en
}
export const viCoverage = (lines: string[]) => lines.filter((l) => VI[l]).length / Math.max(1, lines.length)
