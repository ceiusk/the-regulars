// The only place the game touches browser storage. A native build (Capacitor) swaps this file.
const safe = (): Storage | null => { try { return typeof window !== 'undefined' ? window.localStorage : null } catch { return null } }

export const getItem = (k: string): string | null => { try { return safe()?.getItem(k) ?? null } catch { return null } }
export const setItem = (k: string, v: string): void => { try { safe()?.setItem(k, v) } catch { /* storage full or blocked */ } }
export const removeItem = (k: string): void => { try { safe()?.removeItem(k) } catch { /* ignore */ } }
export const keysWithPrefix = (prefix: string): string[] => { try { const s = safe(); return s ? Object.keys(s).filter((k) => k.startsWith(prefix)) : [] } catch { return [] } }
