import { VI_LINES } from './viLines'
import { getLang } from '../i18n'

/** Vietnamese for an english line, in the voice of `scope` (bot id, 'player', piece letter, 'story'). '' means that speaker stays silent; no entry falls back to english. */
export const viLine = (en: string, scope: string): string => (getLang() === 'vi' ? VI_LINES[`${scope}|${en}`] ?? en : en)
