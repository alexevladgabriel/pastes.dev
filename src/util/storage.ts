import { gzip } from 'pako';
import { MIMEType } from 'whatwg-mimetype';

import { brand, bytebinUrl, postUrl } from './constants';
import { EXPIRY_HEADER, EXPIRY_KEY_HEADER, expiryHeaderValue } from './expiry';
import { languageIds } from './highlighting';

interface LoadResultSuccess {
  ok: true;
  content: string;
  type?: string;
}

interface LoadResultFail {
  ok: false;
  content?: never;
  type?: never;
}

export type LoadResult = LoadResultSuccess | LoadResultFail;

export async function loadFromBytebin(id: string): Promise<LoadResult> {
  try {
    const resp = await fetch(bytebinUrl + id);
    if (resp.ok) {
      const content = await resp.text();
      const type = contentTypeToLanguage(
        resp.headers.get('content-type') as string
      );

      document.title = `${brand.name} | ${id}`;
      return { ok: true, content, type };
    } else {
      return { ok: false };
    }
  } catch (e) {
    console.error(e);
    return { ok: false };
  }
}

export type SaveResult =
  | { ok: true; key: string }
  | { ok: false; status?: number };

export interface SaveOptions {
  /** expiry menu option, e.g. '7d' or 'never' */
  expiry?: string;
  /** owner key that lets the server accept 'never' / long lifetimes */
  expiryKey?: string;
}

export async function saveToBytebin(
  code: string,
  language: string,
  { expiry, expiryKey }: SaveOptions = {}
): Promise<SaveResult> {
  try {
    const compressed = gzip(code);
    const contentType = languageToContentType(language);

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Encoding': 'gzip',
      'Accept': 'application/json',
    };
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
      body: compressed,
    });

    if (resp.ok) {
      const json = await resp.json();
      return { ok: true, key: json.key };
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
