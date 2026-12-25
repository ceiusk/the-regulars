export type Lang = 'en' | 'vi'
import { getItem, setItem } from './platform/storage'
const KEY = 'panelmate.lang' // keeps the pre-rename storage namespace so saves survive
let lang: Lang = ((): Lang => { return getItem(KEY) === 'en' ? 'en' : 'vi' })()
export const getLang = (): Lang => lang
if (typeof document !== 'undefined') document.documentElement.lang = lang
export function setLang(l: Lang) { lang = l; setItem(KEY, l); document.documentElement.lang = l; window.dispatchEvent(new Event('panelmate-lang')) }
/** [english, vietnamese] pair; falls back to english when no vietnamese line exists yet */
export type Pair = readonly [string, string?]
export const tr = (p: Pair | string): string => (typeof p === 'string' ? p : lang === 'vi' && p[1] ? p[1] : p[0])
