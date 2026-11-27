// End-to-end encrypted pastes. The browser encrypts before upload and the key
// only ever lives in the link's #fragment, which browsers never send to the
// server: bytebin and its storage see an opaque blob.
//
// Blob: "PE1" | 12-byte IV | AES-256-GCM(gzip(JSON {v, language, content}))

import { gzip, ungzip } from 'pako';

/** content type the encrypted blob is stored with (says nothing about the paste) */
export const ENCRYPTED_TYPE = 'application/vnd.paste.e2e';

const MAGIC = new TextEncoder().encode('PE1');
const IV_LENGTH = 12;

interface Envelope {
  v: 1;
  language: string;
  content: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

/** a key string is 43 base64url characters (256 bits) */
export function isKeyString(value: string | undefined): value is string {
  return !!value && /^[A-Za-z0-9_-]{43}$/.test(value);
}

async function importKey(key: string, usage: KeyUsage) {
  if (!isKeyString(key)) {
    throw new Error('invalid key');
  }
  return crypto.subtle.importKey('raw', fromBase64Url(key), 'AES-GCM', false, [
    usage,
  ]);
}

export async function encryptPaste(
  content: string,
  language: string
): Promise<{ body: Uint8Array<ArrayBuffer>; key: string }> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const key = toBase64Url(raw);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const envelope: Envelope = { v: 1, language, content };
  const plain = new Uint8Array(gzip(JSON.stringify(envelope)));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      await importKey(key, 'encrypt'),
      plain
    )
  );
  const body = new Uint8Array(MAGIC.length + IV_LENGTH + cipher.length);
  body.set(MAGIC, 0);
  body.set(iv, MAGIC.length);
  body.set(cipher, MAGIC.length + IV_LENGTH);
  return { body, key };
}

export class DecryptError extends Error {}

export async function decryptPaste(
  body: Uint8Array<ArrayBuffer>,
  key: string
): Promise<{ content: string; language: string }> {
  if (
    body.length < MAGIC.length + IV_LENGTH + 16 ||
    !MAGIC.every((byte, i) => body[i] === byte)
  ) {
    throw new DecryptError('not an encrypted paste');
  }
  const iv = body.subarray(MAGIC.length, MAGIC.length + IV_LENGTH);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await importKey(key, 'decrypt'),
      body.subarray(MAGIC.length + IV_LENGTH)
    );
  } catch {
    // wrong key or tampered data: GCM authentication failed
    throw new DecryptError('wrong key');
  }
  const envelope = JSON.parse(
    new TextDecoder().decode(ungzip(new Uint8Array(plain)))
  ) as Envelope;
  if (envelope.v !== 1 || typeof envelope.content !== 'string') {
    throw new DecryptError('unsupported format');
  }
  return { content: envelope.content, language: envelope.language || 'plain' };
}
