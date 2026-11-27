// The URL #fragment carries two things the server never sees: the paste's
// decryption key and the highlighted lines.
//   #L12  #L12-20                       (unencrypted, as before)
//   #k=<key>  #k=<key>&L12-20           (encrypted)

import { isKeyString } from './crypto';

export interface HashState {
  key?: string;
  lines?: [number, number];
}

export function parseHash(hash: string): HashState {
  const state: HashState = {};
  for (const part of hash.replace(/^#/, '').split('&')) {
    const lines = /^L(\d+)(?:-(\d+))?$/.exec(part);
    if (lines) {
      const start = Number(lines[1]);
      state.lines = [start, lines[2] ? Number(lines[2]) : start];
    } else if (part.startsWith('k=') && isKeyString(part.substring(2))) {
      state.key = part.substring(2);
    }
  }
  return state;
}

export function formatHash({ key, lines }: HashState): string {
  const parts: string[] = [];
  if (key) {
    parts.push(`k=${key}`);
  }
  if (lines && lines[0] > 0) {
    const [a, b] = lines;
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    parts.push(start === end ? `L${start}` : `L${start}-${end}`);
  }
  return parts.length ? '#' + parts.join('&') : '';
}

// the key of the paste being shown, so line links keep it in the URL
let currentKey: string | undefined = parseHash(
  typeof window === 'undefined' ? '' : window.location.hash
).key;

export function getCurrentKey() {
  return currentKey;
}

export function setCurrentKey(key: string | undefined) {
  currentKey = key;
}
