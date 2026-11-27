import { describe, expect, it } from 'vitest';

import {
  expiryLabel,
  MAX_ENTRIES,
  mergeEntries,
  parseHistory,
  relativeTime,
  titleOf,
  type HistoryEntry,
} from './history';

const entry = (
  key: string,
  savedAt: number,
  extra: Partial<HistoryEntry> = {}
) =>
  ({ key, title: key, language: 'plain', savedAt, ...extra }) as HistoryEntry;

describe('history', () => {
  it('titles a paste by its first non-empty line', () => {
    expect(titleOf('\n\n  hostname "x"  \nmore')).toBe('hostname "x"');
    expect(titleOf('   \n')).toBe('(empty)');
    expect(titleOf('a'.repeat(200))).toHaveLength(80);
  });

  it('merges newest first, without duplicates, capped', () => {
    const merged = mergeEntries(
      [entry('a', 1), entry('b', 5)],
      [entry('a', 9), entry('c', 3)]
    );
    expect(merged.map(e => [e.key, e.savedAt])).toEqual([
      ['a', 9],
      ['b', 5],
      ['c', 3],
    ]);
    const many = Array.from({ length: MAX_ENTRIES + 20 }, (_, i) =>
      entry(`k${i}`, i)
    );
    expect(mergeEntries(many)).toHaveLength(MAX_ENTRIES);
  });

  it('imports only well-formed entries', () => {
    const json = JSON.stringify([
      entry('good', 1, { expiresAt: null }),
      { key: 'bad key!', title: 'x', language: 'plain', savedAt: 1 },
      { key: 'nosaved', title: 'x', language: 'plain' },
      'junk',
    ]);
    expect(parseHistory(json).map(e => e.key)).toEqual(['good']);
    expect(parseHistory('not json')).toEqual([]);
    expect(parseHistory('{"key":"x"}')).toEqual([]);
  });

  it('describes expiry', () => {
    const now = 1_000_000_000_000;
    expect(expiryLabel(entry('a', 0, { expiresAt: null }), now)).toBe(
      'never expires'
    );
    expect(expiryLabel(entry('a', 0), now)).toBe('');
    expect(expiryLabel(entry('a', 0, { expiresAt: now - 1 }), now)).toBe(
      'expired'
    );
    expect(
      expiryLabel(entry('a', 0, { expiresAt: now + 3 * 86_400_000 }), now)
    ).toBe('expires in 3d');
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe('2h ago');
    expect(relativeTime(now + 10_000, now)).toBe('in 1m');
  });
});
