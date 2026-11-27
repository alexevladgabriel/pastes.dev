import type { languages } from 'monaco-editor';

export const nginxLanguage: languages.IMonarchLanguage = {
  defaultToken: '',
  tokenizer: {
    root: [
      [/#.*$/, 'comment'],
      // directive name: first word of a statement (Monarch only anchors a
      // leading ^, so line starts and post-delimiter starts are separate)
      [/^(\s*)([a-z_][a-z0-9_]*)/, ['white', 'keyword']],
      [/([{};])(\s*)([a-z_][a-z0-9_]*)/, ['delimiter', 'white', 'keyword']],
      [/\$[\w]+|\$\{\w+\}/, 'variable'],
      [/"/, 'string', '@dstring'],
      [/'/, 'string', '@sstring'],
      [/\b(on|off)\b/, 'constant'],
      [/\b\d+(\.\d+)*[kKmMgGsShdwy]?\b/, 'number'],
      [/[{}]/, 'delimiter.bracket'],
      [/;/, 'delimiter'],
      [/~\*?|=|\^~/, 'operator'],
      [/[^\s;{}"'$#]+/, 'identifier'],
      [/\s+/, 'white'],
    ],
    dstring: [
      [/\$\w+/, 'variable'],
      [/[^"$]+/, 'string'],
      [/"/, 'string', '@pop'],
    ],
    sstring: [
      [/[^']+/, 'string'],
      [/'/, 'string', '@pop'],
    ],
  },
};
