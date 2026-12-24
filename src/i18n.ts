export type Lang = 'en' | 'vi'
const KEY = 'panelmate.lang' // keeps the pre-rename storage namespace so saves survive
let lang: Lang = ((): Lang => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi' } catch { return 'vi' } })()
export const getLang = (): Lang => lang
export function setLang(l: Lang) { lang = l; try { localStorage.setItem(KEY, l) } catch { /* private mode */ } window.dispatchEvent(new Event('panelmate-lang')) }
/** [english, vietnamese] pair; falls back to english when no vietnamese line exists yet */
export type Pair = readonly [string, string?]
export const tr = (p: Pair | string): string => (typeof p === 'string' ? p : lang === 'vi' && p[1] ? p[1] : p[0])
