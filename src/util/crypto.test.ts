import { describe, expect, it } from 'vitest';

import {
  DecryptError,
  decryptPaste,
  encryptPaste,
  isKeyString,
} from './crypto';
import { formatHash, parseHash } from './hash';

describe('end-to-end encryption', () => {
  it('round-trips content and language', async () => {
    const content = 'rcon_password "s3cret"\n' + 'ünïcödé ✓\n'.repeat(500);
    const { body, key } = await encryptPaste(content, 'cfg');
    expect(isKeyString(key)).toBe(true);
    // the blob doesn't contain the text (or its language)
    const asText = new TextDecoder().decode(body);
    expect(asText).not.toContain('s3cret');
    expect(asText).not.toContain('cfg');
    expect(await decryptPaste(body, key)).toEqual({ content, language: 'cfg' });
  });

  it('uses a fresh key and IV every time', async () => {
    const a = await encryptPaste('same', 'plain');
    const b = await encryptPaste('same', 'plain');
    expect(a.key).not.toBe(b.key);
    expect(a.body).not.toEqual(b.body);
  });

  it('rejects a wrong key and tampered data', async () => {
    const { body, key } = await encryptPaste('hello', 'plain');
    const other = (await encryptPaste('x', 'plain')).key;
    await expect(decryptPaste(body, other)).rejects.toBeInstanceOf(
      DecryptError
    );
    const tampered = body.slice();
    tampered[tampered.length - 1] ^= 1;
    await expect(decryptPaste(tampered, key)).rejects.toBeInstanceOf(
      DecryptError
    );
    await expect(
      decryptPaste(new TextEncoder().encode('plain text'), key)
    ).rejects.toBeInstanceOf(DecryptError);
  });
});

describe('url fragment', () => {
  const key = 'A'.repeat(43);

  it('parses old line links and new key links', () => {
    expect(parseHash('#L12')).toEqual({ lines: [12, 12] });
    expect(parseHash('#L3-9')).toEqual({ lines: [3, 9] });
    expect(parseHash(`#k=${key}`)).toEqual({ key });
    expect(parseHash(`#k=${key}&L4-6`)).toEqual({ key, lines: [4, 6] });
    expect(parseHash('#k=short')).toEqual({});
    expect(parseHash('')).toEqual({});
  });

  it('formats and round-trips', () => {
    expect(formatHash({})).toBe('');
    expect(formatHash({ lines: [9, 3] })).toBe('#L3-9');
    expect(formatHash({ key, lines: [5, 5] })).toBe(`#k=${key}&L5`);
    expect(parseHash(formatHash({ key, lines: [2, 8] }))).toEqual({
      key,
      lines: [2, 8],
    });
  });
});
