const PREFIX = 'panelmate.regulars.';

function safeGetStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readString(key: string, fallback = ''): string {
  const storage = safeGetStorage();
  if (!storage) return fallback;
  try {
    const value = storage.getItem(`${PREFIX}${key}`);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function writeString(key: string, value: string): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(`${PREFIX}${key}`, value);
  } catch {
    // Ignore quota or privacy-mode storage errors.
  }
}

export function readIndex(key: string, maxExclusive: number, fallback = 0): number {
  const raw = readString(key, '');
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed >= maxExclusive) {
    return fallback;
  }
  return parsed;
}

export function writeIndex(key: string, value: number): void {
  writeString(key, String(value));
}
