// Turns a unified diff / patch (git diff, diff -u, git format-patch) into
// before/after text per file, so it can be shown in a side-by-side diff view.
//
// A patch only carries the changed hunks, not whole files. Gaps between hunks
// are filled with blank lines so line numbers match the real files; the diff
// view collapses those unchanged regions.

import { languageFromFileName } from './detect';

export interface FilePatch {
  /** display name: the new path, or the old one for deletions */
  name: string;
  oldPath?: string;
  newPath?: string;
  original: string;
  modified: string;
  /** language for highlighting, from the file name (plain if unknown) */
  language: string;
  additions: number;
  deletions: number;
  binary: boolean;
}

const HUNK = /^@@+ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@+/;
// hunks starting further in than this are not padded (keeps huge files cheap)
const MAX_PADDING = 200_000;

interface Building {
  oldPath?: string;
  newPath?: string;
  original: string[];
  modified: string[];
  additions: number;
  deletions: number;
  binary: boolean;
  hasHunks: boolean;
}

export function parsePatch(text: string): FilePatch[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const files: FilePatch[] = [];
  let current: Building | undefined;
  // lines still expected in the current hunk (old side, new side)
  let oldLeft = 0;
  let newLeft = 0;

  const finish = () => {
    if (current && (current.hasHunks || current.binary)) {
      const name = current.newPath ?? current.oldPath ?? 'patch';
      files.push({
        name,
        oldPath: current.oldPath,
        newPath: current.newPath,
        original: current.original.join('\n'),
        modified: current.modified.join('\n'),
        language: languageFromFileName(name) ?? 'plain',
        additions: current.additions,
        deletions: current.deletions,
        binary: current.binary,
      });
    }
    current = undefined;
    oldLeft = newLeft = 0;
  };

  const start = () => {
    finish();
    current = {
      original: [],
      modified: [],
      additions: 0,
      deletions: 0,
      binary: false,
      hasHunks: false,
    };
    return current;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // inside a hunk, every line belongs to it until the counts run out
    if (current && (oldLeft > 0 || newLeft > 0)) {
      const mark = line[0];
      if (mark === ' ' || line === '') {
        current.original.push(line.substring(1));
        current.modified.push(line.substring(1));
        oldLeft--;
        newLeft--;
        continue;
      }
      if (mark === '-') {
        current.original.push(line.substring(1));
        current.deletions++;
        oldLeft--;
        continue;
      }
      if (mark === '+') {
        current.modified.push(line.substring(1));
        current.additions++;
        newLeft--;
        continue;
      }
      if (mark === '\\') {
        continue; // "\ No newline at end of file"
      }
      // malformed / truncated hunk: fall through and treat as a header line
      oldLeft = newLeft = 0;
    }

    if (line.startsWith('diff --git ')) {
      const file = start();
      const m = /^diff --git (?:"?a\/(.+?)"?) (?:"?b\/(.+?)"?)$/.exec(line);
      if (m) {
        file.oldPath = m[1];
        file.newPath = m[2];
      }
      continue;
    }

    if (line.startsWith('--- ') && lines[i + 1]?.startsWith('+++ ')) {
      // plain `diff -u` has no "diff --git" line; a second ---/+++ pair
      // in the same file section also means a new file
      const file = !current || current.hasHunks ? start() : current;
      file.oldPath = cleanPath(line.substring(4));
      file.newPath = cleanPath(lines[i + 1].substring(4));
      i++;
      continue;
    }

    if (current && /^Binary files .* differ$|^GIT binary patch$/.test(line)) {
      current.binary = true;
      continue;
    }

    if (current && line.startsWith('rename from ')) {
      current.oldPath = line.substring('rename from '.length);
      continue;
    }
    if (current && line.startsWith('rename to ')) {
      current.newPath = line.substring('rename to '.length);
      continue;
    }

    const hunk = HUNK.exec(line);
    if (hunk) {
      const file = current ?? start();
      file.hasHunks = true;
      const oldStart = Number(hunk[1]);
      const newStart = Number(hunk[3]);
      oldLeft = hunk[2] === undefined ? 1 : Number(hunk[2]);
      newLeft = hunk[4] === undefined ? 1 : Number(hunk[4]);
      pad(file.original, oldStart - (oldLeft === 0 ? 0 : 1));
      pad(file.modified, newStart - (newLeft === 0 ? 0 : 1));
    }
  }

  finish();
  return files;
}

// a/b prefixes from git, timestamps from `diff -u`, /dev/null for add/delete
function cleanPath(raw: string): string | undefined {
  const path = raw
    .split('\t')[0]
    .trim()
    .replace(/^"(.*)"$/, '$1');
  if (path === '/dev/null') {
    return undefined;
  }
  return path.replace(/^[ab]\//, '');
}

function pad(lines: string[], length: number) {
  const target = Math.min(length, lines.length + MAX_PADDING);
  while (lines.length < target) {
    lines.push('');
  }
}
