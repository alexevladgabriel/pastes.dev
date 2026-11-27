import { describe, expect, it } from 'vitest';

import { parsePatch } from './diff';

const gitDiff = `diff --git a/src/App.tsx b/src/App.tsx
index 240714b..7132c6a 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,4 +1,4 @@
-import { useEffect } from 'react';
+import { lazy, useEffect } from 'react';
 import { isMobile } from 'react-device-detect';
 
 import usePreference from '../hooks/usePreference';
@@ -10,3 +10,4 @@ export default function App() {
   const a = 1;
+  const b = 2;
   return a;
 }
diff --git a/README.md b/README.md
index 1111111..2222222 100644
--- a/README.md
+++ b/README.md
@@ -3,2 +3,2 @@
 Some text
-old line
+new line
`;

describe('parsePatch', () => {
  it('splits a git diff per file with stats and languages', () => {
    const files = parsePatch(gitDiff);
    expect(
      files.map(f => [f.name, f.language, f.additions, f.deletions])
    ).toEqual([
      ['src/App.tsx', 'typescript', 2, 1],
      ['README.md', 'markdown', 1, 1],
    ]);
  });

  it('keeps real line numbers by padding gaps between hunks', () => {
    const [app] = parsePatch(gitDiff);
    const original = app.original.split('\n');
    const modified = app.modified.split('\n');
    expect(original[0]).toBe("import { useEffect } from 'react';");
    expect(modified[0]).toBe("import { lazy, useEffect } from 'react';");
    // second hunk starts at line 10 on both sides
    expect(original[9]).toBe('  const a = 1;');
    expect(modified[9]).toBe('  const a = 1;');
    expect(modified[10]).toBe('  const b = 2;');
    expect(original[4]).toBe(''); // padding
  });

  it('handles new and deleted files', () => {
    const files = parsePatch(`diff --git a/new.py b/new.py
new file mode 100644
--- /dev/null
+++ b/new.py
@@ -0,0 +1,2 @@
+print("hi")
+print("there")
diff --git a/old.sh b/old.sh
deleted file mode 100644
--- a/old.sh
+++ /dev/null
@@ -1 +0,0 @@
-echo bye
`);
    expect(files).toHaveLength(2);
    expect(files[0]).toMatchObject({
      name: 'new.py',
      oldPath: undefined,
      language: 'python',
      original: '',
      modified: 'print("hi")\nprint("there")',
    });
    expect(files[1]).toMatchObject({
      name: 'old.sh',
      newPath: undefined,
      original: 'echo bye',
      modified: '',
    });
  });

  it('reads plain diff -u output with timestamps', () => {
    const [file] =
      parsePatch(`--- server.cfg.orig\t2026-11-27 10:00:00.000000000 +0200
+++ server.cfg\t2026-11-27 10:05:00.000000000 +0200
@@ -1,2 +1,2 @@
 hostname "hostsrc"
-sv_maxrate 25000
+sv_maxrate 100000
`);
    expect(file.name).toBe('server.cfg');
    expect(file.oldPath).toBe('server.cfg.orig');
    expect(file.language).toBe('cfg');
    expect(file.modified).toBe('hostname "hostsrc"\nsv_maxrate 100000');
  });

  it('follows renames and marks binary files', () => {
    const files = parsePatch(`diff --git a/a.txt b/b.txt
similarity index 90%
rename from a.txt
rename to b.txt
--- a/a.txt
+++ b/b.txt
@@ -1 +1 @@
-x
+y
diff --git a/logo.png b/logo.png
index 1..2 100644
Binary files a/logo.png and b/logo.png differ
`);
    expect(files.map(f => [f.oldPath, f.newPath, f.binary])).toEqual([
      ['a.txt', 'b.txt', false],
      ['logo.png', 'logo.png', true],
    ]);
  });

  it('ignores a format-patch preface and "no newline" markers', () => {
    const [file] = parsePatch(`From 1234 Mon Sep 17 00:00:00 2001
From: Someone <a@b.c>
Subject: [PATCH] tweak

---
 x.js | 2 +-

diff --git a/x.js b/x.js
--- a/x.js
+++ b/x.js
@@ -1 +1 @@
-const a = 1
\\ No newline at end of file
+const a = 2
\\ No newline at end of file
--
2.43.0
`);
    expect(file.original).toBe('const a = 1');
    expect(file.modified).toBe('const a = 2');
  });

  it('returns nothing for text that is not a patch', () => {
    expect(parsePatch('just some text\nwith lines')).toEqual([]);
  });
});
