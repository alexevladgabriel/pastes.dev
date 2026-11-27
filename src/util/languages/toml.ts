import type { languages } from 'monaco-editor';

export const tomlLanguage: languages.IMonarchLanguage = {
  defaultToken: '',
  tokenizer: {
    root: [
      [/#.*$/, 'comment'],
      [/^\s*\[\[[^\]]*\]\]/, 'type'],
      [/^\s*\[[^\]]*\]/, 'type'],
      [/^\s*[\w."'-]+(?=\s*=)/, 'variable'],
      [/"""/, 'string', '@mlstring'],
      [/'''/, 'string', '@mlliteral'],
      [/"/, 'string', '@string'],
      [/'[^']*'/, 'string'],
      [
        /\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?/,
        'number',
      ],
      [/\b(true|false|inf|nan)\b/, 'constant'],
      [
        /[+-]?(0x[\da-fA-F_]+|0o[0-7_]+|0b[01_]+|[\d_]+(\.[\d_]+)?([eE][+-]?\d+)?)/,
        'number',
      ],
      [/[=,]/, 'operator'],
      [/[[\]{}]/, 'delimiter.bracket'],
    ],
    string: [
      [/[^"\\]+/, 'string'],
      [/\\./, 'constant'],
      [/"/, 'string', '@pop'],
    ],
    mlstring: [
      [/[^"\\]+/, 'string'],
      [/\\./, 'constant'],
      [/"""/, 'string', '@pop'],
      [/"/, 'string'],
    ],
    mlliteral: [
      [/[^']+/, 'string'],
      [/'''/, 'string', '@pop'],
      [/'/, 'string'],
    ],
  },
};
