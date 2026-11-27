import type { languages } from 'monaco-editor';

// GoldSrc / Source engine config files (server.cfg, autoexec.cfg, amxx.cfg...)
export const cfgLanguage: languages.IMonarchLanguage = {
  defaultToken: '',
  commands: [
    'alias',
    'bind',
    'echo',
    'exec',
    'say',
    'unbind',
    'unbindall',
    'wait',
    'writeid',
    'writeip',
    'banid',
    'addip',
    'removeid',
    'removeip',
    'changelevel',
    'map',
    'kick',
    'quit',
    'restart',
    'meta',
    'amx_cvar',
    'sm_cvar',
    'log',
    'logaddress_add',
    'heartbeat',
  ],
  tokenizer: {
    root: [
      [/\/\/.*$/, 'comment'],
      // first word of a statement is the command / cvar. Monarch only
      // anchors ^ when it is the first character of the regex.
      [
        /^(\s*)([+-]?[\w.]+)/,
        [
          'white',
          { cases: { '@commands': 'keyword', '@default': 'variable' } },
        ],
      ],
      [
        /(;)(\s*)([+-]?[\w.]+)/,
        [
          'delimiter',
          'white',
          { cases: { '@commands': 'keyword', '@default': 'variable' } },
        ],
      ],
      [/"/, 'string', '@string'],
      [/-?\d+(\.\d+)?\b/, 'number'],
      [/;/, 'delimiter'],
      [/[^\s";/]+/, 'identifier'],
      [/\s+/, 'white'],
    ],
    string: [
      [/[^"]+/, 'string'],
      [/"/, 'string', '@pop'],
    ],
  },
};
