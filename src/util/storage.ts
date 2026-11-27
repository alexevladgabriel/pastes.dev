import { gzip } from 'pako';
import { MIMEType } from 'whatwg-mimetype';

import { brand, bytebinUrl, postUrl } from './constants';
import {
  DecryptError,
  decryptPaste,
  ENCRYPTED_TYPE,
  encryptPaste,
} from './crypto';
import { EXPIRY_HEADER, EXPIRY_KEY_HEADER, expiryHeaderValue } from './expiry';
import { languageIds } from './highlighting';

interface LoadResultSuccess {
  ok: true;
  content: string;
  type?: string;
  /** the paste was end-to-end encrypted (and decrypted with the link's key) */
  encrypted?: boolean;
}

interface LoadResultFail {
  ok: false;
  /** not-found, or an encrypted paste whose link has no / the wrong key */
  reason: 'not-found' | 'missing-key' | 'wrong-key';
  content?: never;
  type?: never;
}

export type LoadResult = LoadResultSuccess | LoadResultFail;

export async function loadFromBytebin(
  id: string,
  key?: string
): Promise<LoadResult> {
  try {
    const resp = await fetch(bytebinUrl + id);
    if (!resp.ok) {
      return { ok: false, reason: 'not-found' };
    }
    const contentType = resp.headers.get('content-type') ?? 'text/plain';
    document.title = `${brand.name} | ${id}`;

    if (contentType.startsWith(ENCRYPTED_TYPE)) {
      if (!key) {
        return { ok: false, reason: 'missing-key' };
      }
      try {
        const body = new Uint8Array(await resp.arrayBuffer());
        const { content, language } = await decryptPaste(body, key);
        return {
          ok: true,
          content,
          type: languageIds.includes(language) ? language : 'plain',
          encrypted: true,
        };
      } catch (e) {
        if (e instanceof DecryptError) {
          return { ok: false, reason: 'wrong-key' };
        }
        throw e;
      }
    }

    const content = await resp.text();
    return { ok: true, content, type: contentTypeToLanguage(contentType) };
  } catch (e) {
    console.error(e);
    return { ok: false, reason: 'not-found' };
  }
}

export type SaveResult =
  /** secret: the decryption key for an encrypted paste (goes in the #fragment) */
  { ok: true; key: string; secret?: string } | { ok: false; status?: number };

export interface SaveOptions {
  /** expiry menu option, e.g. '7d' or 'never' */
  expiry?: string;
  /** owner key that lets the server accept 'never' / long lifetimes */
  expiryKey?: string;
  /** encrypt end-to-end in the browser before uploading */
  encrypt?: boolean;
}

export async function saveToBytebin(
  code: string,
  language: string,
  { expiry, expiryKey, encrypt }: SaveOptions = {}
): Promise<SaveResult> {
  try {
    let body: Uint8Array<ArrayBuffer>;
    let secret: string | undefined;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (encrypt) {
      // compressed inside the envelope; the server only sees ciphertext
      ({ body, key: secret } = await encryptPaste(code, language));
      headers['Content-Type'] = ENCRYPTED_TYPE;
    } else {
      body = new Uint8Array(gzip(code));
      headers['Content-Type'] = languageToContentType(language);
      headers['Content-Encoding'] = 'gzip';
    }
    const expiryValue = expiryHeaderValue(expiry);
    if (expiryValue) {
      headers[EXPIRY_HEADER] = expiryValue;
    }
    if (expiryKey) {
      headers[EXPIRY_KEY_HEADER] = expiryKey;
    }

    const resp = await fetch(postUrl, {
      method: 'POST',
      headers,
      body,
    });

    if (resp.ok) {
      const json = await resp.json();
      return { ok: true, key: json.key, secret };
    }
    return { ok: false, status: resp.status };
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}

export function contentTypeToLanguage(contentType: string) {
  const { type, subtype: subType } = new MIMEType(contentType);
  if (type === 'application' && subType === 'json') {
    return 'json';
  }
  if (type === 'text' && languageIds.includes(subType.toLowerCase())) {
    return subType.toLowerCase();
  }
}

export function languageToContentType(language: string) {
  if (language === 'json') {
    return 'application/json';
  } else {
    return 'text/' + language;
  }
}
