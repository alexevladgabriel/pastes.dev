// "My pastes": what this browser saved, kept in localStorage only (nothing is
// sent anywhere). Export/import moves it between browsers or backs it up.

import { isKeyString } from './crypto';

export interface HistoryEntry {
  key: string;
  /** first non-empty line, trimmed */
  title: string;
  language: string;
  /** epoch ms */
  savedAt: number;
  /** epoch ms; null = never expires; undefined = unknown (server default) */
  expiresAt?: number | null;
  /** decryption key of an end-to-end encrypted paste (local only) */
  secret?: string;
}

const STORAGE_KEY = 'history';
export const MAX_ENTRIES = 500;

export function titleOf(content: string): string {
  const line = content.split('\n').find(l => l.trim().length > 0) ?? '';
  const title = line.trim();
  return title.length > 80 ? title.substring(0, 79) + '…' : title || '(empty)';
}

function isEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const e = value as Record<string, unknown>;
  return (
    typeof e.key === 'string' &&
    /^[a-zA-Z0-9]+$/.test(e.key) &&
    typeof e.title === 'string' &&
    typeof e.language === 'string' &&
    typeof e.savedAt === 'number' &&
    (e.expiresAt === undefined ||
      e.expiresAt === null ||
      typeof e.expiresAt === 'number') &&
    (e.secret === undefined || isKeyString(e.secret as string))
  );
}

/** newest first, unique by key, capped */
export function mergeEntries(...lists: HistoryEntry[][]): HistoryEntry[] {
  const byKey = new Map<string, HistoryEntry>();
  for (const entry of lists.flat()) {
    const existing = byKey.get(entry.key);
    if (!existing || entry.savedAt > existing.savedAt) {
      byKey.set(entry.key, entry);
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_ENTRIES);
}

export function parseHistory(json: string): HistoryEntry[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export function loadHistory(): HistoryEntry[] {
  return parseHistory(localStorage.getItem(STORAGE_KEY) ?? '[]');
}

export function saveHistory(entries: HistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export function addToHistory(entry: HistoryEntry) {
  saveHistory(mergeEntries([entry], loadHistory()));
}

/** "in 3d", "in 5h", "2d ago" */
export function relativeTime(target: number, now: number): string {
  const diff = target - now;
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [86_400_000, 'd'],
    [3_600_000, 'h'],
    [60_000, 'm'],
  ];
  const [size, unit] = units.find(([s]) => abs >= s) ?? [60_000, 'm'];
  const amount = Math.max(1, Math.floor(abs / size));
  return diff >= 0 ? `in ${amount}${unit}` : `${amount}${unit} ago`;
}

export function expiryLabel(entry: HistoryEntry, now: number): string {
  if (entry.expiresAt === null) {
    return 'never expires';
  }
  if (entry.expiresAt === undefined) {
    return '';
  }
  return entry.expiresAt <= now
    ? 'expired'
    : `expires ${relativeTime(entry.expiresAt, now)}`;
}
