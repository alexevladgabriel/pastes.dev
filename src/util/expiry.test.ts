import { describe, expect, it } from 'vitest';

import { durationToMinutes, parseExpiryOptions, pickDefault } from './expiry';

describe('expiry options', () => {
  it('converts durations to minutes', () => {
    expect(durationToMinutes('30m')).toBe(30);
    expect(durationToMinutes('1h')).toBe(60);
    expect(durationToMinutes('7d')).toBe(10080);
    expect(durationToMinutes('2W')).toBe(20160);
    expect(durationToMinutes('0d')).toBeUndefined();
    expect(durationToMinutes('1y')).toBeUndefined();
    expect(durationToMinutes('soon')).toBeUndefined();
  });

  it('parses the configured list, dropping junk and duplicates', () => {
    expect(parseExpiryOptions(undefined)).toEqual([]);
    expect(parseExpiryOptions('')).toEqual([]);
    expect(parseExpiryOptions(' 1h, 1d,bogus, 7d,1d ,30d')).toEqual([
      '1h',
      '1d',
      '7d',
      '30d',
    ]);
  });

  it('picks the configured default or the longest option', () => {
    const options = ['1h', '1d', '7d'];
    expect(pickDefault(options, '1d')).toBe('1d');
    expect(pickDefault(options, '99d')).toBe('7d');
    expect(pickDefault(options, undefined)).toBe('7d');
    expect(pickDefault([], '1d')).toBeUndefined();
  });
});
