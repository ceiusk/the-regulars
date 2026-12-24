import { getItem, setItem } from '../platform/storage';

const PREFIX = 'panelmate.regulars.';

export function readString(key: string, fallback = ''): string {
  return getItem(`${PREFIX}${key}`) ?? fallback;
}

export function writeString(key: string, value: string): void {
  setItem(`${PREFIX}${key}`, value);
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
