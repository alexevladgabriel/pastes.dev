// Guesses the best language for a paste from its file name and/or content.
// Pure heuristics (no ML model): cheap, synchronous and predictable. Returns
// 'plain' when nothing is convincing, so a wrong guess is rarer than no guess.

const SAMPLE_SIZE = 30_000;
const MIN_SCORE = 3;

const EXTENSIONS: Record<string, string> = {
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'markdown',
  rst: 'restructuredtext',
  log: 'log',
  txt: 'plain',
  yml: 'yaml',
  yaml: 'yaml',
  json: 'json',
  json5: 'json',
  jsonc: 'json',
  xml: 'xml',
  svg: 'xml',
  xsd: 'xml',
  xsl: 'xml',
  plist: 'xml',
  csproj: 'xml',
  toml: 'toml',
  ini: 'ini',
  properties: 'ini',
  env: 'ini',
  editorconfig: 'ini',
  cfg: 'cfg',
  hcl: 'hcl',
  tf: 'hcl',
  tfvars: 'hcl',
  java: 'java',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  pyw: 'python',
  pyi: 'python',
  kt: 'kotlin',
  kts: 'kotlin',
  scala: 'scala',
  sc: 'scala',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  hxx: 'cpp',
  c: 'c',
  h: 'c',
  cs: 'csharp',
  m: 'objective-c',
  mm: 'objective-c',
  go: 'go',
  rs: 'rust',
  swift: 'swift',
  dart: 'dart',
  rb: 'ruby',
  gemspec: 'ruby',
  php: 'php',
  pl: 'perl',
  pm: 'perl',
  lua: 'lua',
  sma: 'pawn',
  inc: 'pawn',
  sp: 'pawn',
  pwn: 'pawn',
  ex: 'elixir',
  exs: 'elixir',
  clj: 'clojure',
  cljs: 'clojure',
  edn: 'clojure',
  fs: 'fsharp',
  fsx: 'fsharp',
  fsi: 'fsharp',
  scm: 'scheme',
  ss: 'scheme',
  jl: 'julia',
  r: 'r',
  pas: 'pascal',
  pp: 'pascal',
  vb: 'vb',
  vbs: 'vb',
  tcl: 'tcl',
  coffee: 'coffeescript',
  sol: 'sol',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  ksh: 'shell',
  ps1: 'powershell',
  psm1: 'powershell',
  psd1: 'powershell',
  bat: 'bat',
  cmd: 'bat',
  html: 'html',
  htm: 'html',
  xhtml: 'html',
  css: 'css',
  scss: 'scss',
  less: 'less',
  graphql: 'graphql',
  gql: 'graphql',
  hbs: 'handlebars',
  handlebars: 'handlebars',
  twig: 'twig',
  pug: 'pug',
  jade: 'pug',
  sql: 'sql',
  proto: 'proto',
  diff: 'diff',
  patch: 'diff',
};

const FILE_NAMES: Record<string, string> = {
  'dockerfile': 'dockerfile',
  'containerfile': 'dockerfile',
  'nginx.conf': 'nginx',
  'gemfile': 'ruby',
  'rakefile': 'ruby',
  '.bashrc': 'shell',
  '.zshrc': 'shell',
  '.profile': 'shell',
  '.gitconfig': 'ini',
};

export function languageFromFileName(fileName: string): string | undefined {
  const base = fileName.split(/[\\/]/).pop()!.toLowerCase();
  if (FILE_NAMES[base]) {
    return FILE_NAMES[base];
  }
  if (base.startsWith('dockerfile.') || base.endsWith('.dockerfile')) {
    return 'dockerfile';
  }
  const dot = base.lastIndexOf('.');
  // .conf is shared by nginx, apache, systemd...: let the content decide
  return dot === -1 ? undefined : EXTENSIONS[base.substring(dot + 1)];
}

type Rule = [RegExp, number];

// a complete, valid TOML value (so ini's `bind = 0.0.0.0` or `size = 2G` aren't)
const TOML_VALUE = String.raw`(?:"[^"]*"|'[^']*'|\[.*|\{.*|true|false|[+-]?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|\d{4}-\d\d-\d\d\S*)\s*(?:#.*)?$`;

// Each pattern counts once per paste; the highest total wins.
const RULES: Record<string, Rule[]> = {
  'markdown': [
    [/^#{1,6} \S/m, 1],
    [/^#{1,6} \S.*\n(?:.*\n)*?^#{1,6} \S/m, 1],
    [/^\s*[-*+] \S/m, 0.5],
    [/\[[^\]\n]+\]\((?:https?:\/\/|\.?\/|#)[^)\s]*\)/, 2],
    [/^```/m, 3],
    [/^> \S/m, 1],
    [/\*\*[^*\n]+\*\*/, 1],
    [/^\|.+\|\s*\n\|?\s*:?-{3,}/m, 3],
    [/!\[[^\]]*\]\([^)]+\)/, 2],
    [/(?:^|\s)`[^`\n]+`(?:[\s.,:;!?)]|$)/m, 1],
  ],
  'restructuredtext': [
    [/^\.\. [\w-]+::/m, 5],
    [/`[^`\n]+`_/, 3],
    [/^\S.*\n(={3,}|-{3,}|~{3,})\s*$/m, 1],
  ],
  'yaml': [
    [/^---\s*$/m, 1],
    [/^[\w.-]+:\s*$/m, 1],
    [/^\s+[\w.-]+: \S/m, 1],
    [/^\s*- [\w.-]+: /m, 2],
    [/^[\w.-]+: [^\s{;][^;]*$/m, 1],
    [/[;{]\s*$/m, -2],
  ],
  'toml': [
    [/^\[\[[\w.-]+\]\]\s*$/m, 3],
    [/^\[[\w.-]+\]\s*$/m, 1],
    [new RegExp(`^[\\w.-]+ = ${TOML_VALUE}`, 'm'), 3],
  ],
  'ini': [
    [/^\[[^\]\n]+\]\s*$/m, 2],
    [/^[\w.-]+\s*=\s*[^"'[{\s].*$/m, 1],
    [/^;/m, 1],
  ],
  'cfg': [
    [
      /^\s*(?:sv|mp|rcon|amx|amxx|sm|bot|sys|host|log|decal|edge|pausable|hostname)_?\w*\s+"[^"\n]*"/m,
      4,
    ],
    [/^\s*exec\s+\S+\.cfg/m, 4],
    [/^\s*(?:alias|bind)\s+"?\S+"?\s+"/m, 3],
  ],
  'nginx': [
    [/^\s*(?:server|http|location|upstream|events|stream)\b[^;{\n]*\{\s*$/m, 3],
    [
      /^\s*(?:listen|server_name|proxy_pass|try_files|proxy_set_header|worker_processes|ssl_certificate|fastcgi_pass)\s+[^;\n]+;/m,
      4,
    ],
  ],
  'hcl': [
    [
      /^(?:resource|variable|provider|module|output|data|terraform|locals)\s+(?:"[^"]*"\s*)*\{/m,
      5,
    ],
  ],
  'dockerfile': [
    [/^FROM\s+\S+/m, 3],
    [/^(?:RUN|COPY|ADD|CMD|ENTRYPOINT|WORKDIR|EXPOSE|ARG)\s/m, 2],
  ],
  'sql': [
    [/\bSELECT\b[\s\S]{1,500}?\bFROM\b/i, 3],
    [/\b(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX|VIEW|DATABASE|SCHEMA)\b/i, 4],
    [/\bINSERT\s+INTO\b/i, 3],
    [/\bUPDATE\s+\w+\s+SET\b/i, 3],
    [/\bWHERE\b/, 1],
  ],
  'python': [
    [/^\s*def \w+\(.*\)\s*(?:->.*)?:\s*$/m, 4],
    [/^\s*(?:from [\w.]+ )?import [\w.]+(?: as \w+)?\s*$/m, 1],
    [/^\s*class \w+(?:\(.*\))?:\s*$/m, 3],
    [/\bself\.\w+/, 2],
    [/^if __name__ == ['"]__main__['"]:/m, 5],
    [/\belif\b/, 3],
    [/^\s*(?:for|while|if|with|try)\b.*:\s*$/m, 1],
    [/[{};]\s*$/m, -1],
  ],
  'javascript': [
    [/\b(?:const|let|var)\s+\w+\s*=/, 2],
    [/=>/, 1],
    [/\bfunction\s*\w*\s*\(/, 2],
    [/\brequire\(['"]/, 3],
    [/\bconsole\.\w+\(/, 2],
    [/\bmodule\.exports\b/, 3],
    [/^export (?:default|const|function|class)\b/m, 2],
    [/\b(?:document|window)\.\w+/, 2],
    [/^import .+ from ['"]/m, 2],
    [/\$\w+\s*=/, -1],
  ],
  'java': [
    [/^package [\w.]+;/m, 3],
    [/^import (?:static )?[\w.*]+;/m, 3],
    [
      /\bpublic (?:abstract |static |final )*(?:class|interface|enum|record)\s+\w+/,
      3,
    ],
    [/\bpublic static void main\(String/, 5],
    [/System\.(?:out|err)\.print/, 4],
    [/@Override\b/, 2],
    [
      /\b(?:private|protected|public) (?:final )?\w+(?:<[^>]+>)? \w+\s*[;=(]/,
      2,
    ],
  ],
  'kotlin': [
    [/\bfun (?:<.*> )?[\w.]+\(/, 4],
    [/\bval \w+(?::\s*\w+)?\s*=/, 2],
    [/\bvar \w+:\s*\w+/, 2],
    [/^package [\w.]+\s*$/m, 2],
    [/^import [\w.]+\s*$/m, 1],
    [/\bdata class\b/, 4],
  ],
  'scala': [
    [/\bobject \w+(?: extends \w+)?\s*\{/, 3],
    [/\bdef \w+(?:\[.*\])?(?:\(.*\))?\s*:\s*[\w[\]]+\s*=/, 4],
    [/\bcase class\b/, 4],
    [/\bimplicit\b/, 3],
  ],
  'go': [
    [/^package \w+\s*$/m, 2],
    [/\bfunc (?:\(\w+ \*?\w+\) )?\w+\(/, 4],
    [/:=/, 2],
    [/\bfmt\.\w+\(/, 3],
    [/^import \(\s*$/m, 3],
    [/\berr != nil\b/, 4],
  ],
  'rust': [
    [/\bfn \w+(?:<.*>)?\(/, 3],
    [/\blet mut\b/, 4],
    [/\bimpl(?:<.*>)? \w+/, 3],
    [/^use [\w:]+(?:::\{.*\})?;/m, 3],
    [/\b(?:println|vec|format|panic)!\(/, 4],
    [/\bpub (?:fn|struct|enum|mod|trait)\b/, 3],
    [/&mut\b/, 3],
  ],
  'cpp': [
    [
      /#include\s*<(?:iostream|vector|string|map|memory|algorithm|cstdio|cstdlib|thread)>/,
      5,
    ],
    [/\bstd::/, 4],
    [/\bcout\s*<</, 4],
    [/\btemplate\s*</, 3],
    [/\bnamespace \w+\s*\{/, 2],
    [/\w::~?\w+\(/, 1],
  ],
  'c': [
    [
      /#include\s*<(?:stdio|stdlib|string|unistd|stdint|stdbool|errno|signal|sys\/\w+)\.h>/,
      5,
    ],
    [/\bprintf\(/, 2],
    [/\bint main\s*\(/, 2],
    [/\b(?:malloc|calloc|free)\(/, 2],
    [/\bstruct \w+\s*\{/, 1],
    [/^#define \w+/m, 1],
  ],
  'csharp': [
    [/^using System(?:\.[\w.]+)?;/m, 5],
    [/^namespace [\w.]+\s*[{;]?\s*$/m, 2],
    [/\{\s*get;\s*(?:(?:private |init )?set;)?\s*\}/, 5],
    [/\bConsole\.Write(?:Line)?\(/, 4],
    [
      /\bpublic (?:async |override |static )*(?:void|Task|string|int|bool)\s+\w+\(/,
      2,
    ],
    [/\bvar \w+ = new \w+/, 2],
  ],
  'objective-c': [
    [/^#import\s*[<"]/m, 4],
    [/@(?:interface|implementation|property)\b/, 4],
    [/\bNSString\b|\bNSLog\(/, 4],
  ],
  'swift': [
    [/^import (?:UIKit|Foundation|SwiftUI|Combine)\s*$/m, 5],
    [/\bfunc \w+\(.*\)(?: -> [\w?[\]]+)?\s*\{/, 3],
    [/\b(?:guard|if) let\b/, 4],
    [/\bvar body: some View\b/, 5],
  ],
  'dart': [
    [/^import 'package:/m, 5],
    [/\bWidget build\(/, 5],
    [/\b(?:Stateless|Stateful)Widget\b/, 5],
    [/\bvoid main\(\)/, 2],
  ],
  'ruby': [
    [/^\s*def \w+[?!]?(?:\(.*\))?\s*$/m, 3],
    [/^\s*end\s*$/m, 1],
    [/\bputs\b/, 2],
    [/^require(?:_relative)? ['"]/m, 3],
    [/\bdo \|\w+(?:, *\w+)*\|/, 4],
    [/\battr_(?:accessor|reader|writer)\b/, 4],
  ],
  'php': [
    [/<\?php/, 10],
    [/\bfunction \w+\(.*\$\w+/, 3],
    [/^namespace [\w\\]+;/m, 4],
    [/^use [\w\\]+;/m, 2],
    [/\$this->\w+/, 3],
  ],
  'perl': [
    [/^use (?:strict|warnings);/m, 5],
    [/\bmy [$@%]\w+/, 4],
    [/^\s*sub \w+\s*\{/m, 3],
    [/=~\s*[ms]?\//, 2],
  ],
  'lua': [
    [/\blocal \w+\s*=/, 3],
    [/\blocal function\b/, 5],
    [/\bthen\s*$/m, 3],
    [/^\s*end\s*$/m, 1],
    [/~=/, 3],
    [/\bi?pairs\(/, 4],
  ],
  'pawn': [
    [
      /#include\s*<(?:amxmodx|amxmisc|fakemeta|hamsandwich|cstrike|fun|engine|reapi|sourcemod|sdktools|sdkhooks)>/,
      10,
    ],
    [/\bregister_plugin\(/, 8],
    [
      /\bpublic (?:plugin_init|plugin_precache|client_putinserver|OnPluginStart)\(\)/,
      8,
    ],
    [/\bnew (?:Float:|bool:)?\w+(?:\[\w*\])*\s*[=;[]/, 2],
    [/\bFloat:\w+/, 3],
    [/^\s*stock \w+/m, 3],
    [/#pragma semicolon/, 2],
  ],
  'elixir': [
    [/\bdefmodule [\w.]+ do\b/, 6],
    [/\bdefp? \w+(?:\(.*\))? do\b/, 4],
    [/\|>/, 1],
    [/^\s*@(?:doc|moduledoc|spec)\b/m, 4],
  ],
  'clojure': [
    [/^\(ns [\w.-]+/m, 6],
    [/^\(defn-? /m, 5],
    [/\(let \[/, 3],
  ],
  'fsharp': [
    [/^open [\w.]+\s*$/m, 2],
    [/\bmatch .* with\b/, 3],
    [/\bprintfn\b/, 4],
    [/^let (?:rec |mutable )?\w+.*=/m, 1],
  ],
  'scheme': [
    [/^\(define (?:\(|\w)/m, 5],
    [/\(lambda \(/, 3],
  ],
  'julia': [
    [/::(?:Int64|Float64|String|Vector|Array|Int)\b/, 4],
    [/^function \w+\(.*\)\s*$/m, 2],
    [/^using \w+(?:, \w+)*\s*$/m, 2],
  ],
  'r': [
    [/\w <- /, 3],
    [/\blibrary\(\w+\)/, 5],
    [/\bdata\.frame\(/, 5],
  ],
  'pascal': [
    [/^program \w+;/im, 5],
    [/\bend\.\s*$/m, 4],
    [/^\s*(?:procedure|function) \w+.*;/im, 3],
    [/\bwriteln\(/i, 3],
  ],
  'vb': [
    [/^\s*(?:Public |Private )?(?:Sub|Function) \w+\(/m, 4],
    [/\bEnd (?:Sub|Function|Module|Class)\b/, 5],
    [/\bDim \w+ As\b/, 5],
    [/^Imports [\w.]+/m, 3],
  ],
  'tcl': [[/^proc \w+ \{/m, 5]],
  'sol': [
    [/^pragma solidity\b/m, 10],
    [/\bcontract \w+\s*(?:is [\w, ]+)?\{/, 6],
  ],
  'shell': [
    [/^\s*if \[\[? /m, 4],
    [/^\s*fi\s*$/m, 4],
    [/^\s*done\s*$/m, 3],
    [
      /^\s*(?:sudo|apt(?:-get)?|yum|dnf|systemctl|chmod|chown|export|echo|cd|mkdir|curl|wget|docker|git)\s/m,
      2,
    ],
    [/\$\([^)]+\)/, 2],
    [/\|\s*(?:grep|awk|sed|xargs|sort|uniq|tee)\b/, 3],
    [/^\s*\w+\(\)\s*\{/m, 2],
    [/\s\\\s*$/m, 1],
  ],
  'powershell': [
    [/\b(?:Get|Set|New|Remove|Write|Invoke|Start|Stop|Import)-[A-Z]\w+/, 5],
    [/\$_\b|\$PSScriptRoot\b/, 3],
    [/\s-(?:eq|ne|lt|gt|le|ge|like|match)\s/, 2],
  ],
  'bat': [
    [/^@echo off/im, 8],
    [/%\w+%/, 2],
    [/^:\w+\s*$/m, 2],
    [/^rem /im, 3],
  ],
  'html': [
    [
      /<(?:div|span|p|a|body|head|script|link|meta|ul|li|table|section|nav|form)\b[^>]*>/i,
      3,
    ],
    [/<\/(?:div|span|p|a|body|html|ul|table|section)>/i, 2],
  ],
  'xml': [
    [/^\s*<[\w:.-]+[^>]*\sxmlns(?::\w+)?=/m, 4],
    [/^\s*<\/[\w:.-]+>\s*$/m, 1],
  ],
  'css': [
    [/^[\w.#:[\]="'*>+~ ,()-]+\s*\{\s*$/m, 2],
    [/^\s*[\w-]+\s*:\s*[^;{]+;\s*$/m, 2],
    [/@(?:media|import|font-face|keyframes)\b/, 3],
  ],
  'scss': [
    [/^\s*\$[\w-]+\s*:/m, 4],
    [/&[:.-]/, 3],
    [/@(?:mixin|include|extend|use)\b/, 4],
  ],
  'less': [
    [/^\s*@[\w-]+\s*:\s*[^;]+;/m, 3],
    [/\.[\w-]+\(\);/, 3],
  ],
  'graphql': [
    [/^\s*(?:query|mutation|subscription|fragment)\b[^{\n]*\{/m, 5],
    [/^\s*(?:type|input|enum|interface) \w+(?: implements \w+)?\s*\{/m, 3],
    [/^schema\s*\{/m, 5],
  ],
  'proto': [
    [/^syntax\s*=\s*"proto[23]";/m, 10],
    [/^message \w+\s*\{/m, 4],
    [/^service \w+\s*\{/m, 3],
  ],
  'handlebars': [[/\{\{[#/](?:if|each|with|unless)\b/, 5]],
  'twig': [[/\{%-?\s*(?:block|extends|if|for|set|include|macro)\b/, 5]],
};

// languages that are supersets / refinements of another
const REFINES: Record<string, string> = {
  typescript: 'javascript',
  scss: 'css',
  less: 'css',
};

const TYPESCRIPT_ONLY: Rule[] = [
  [
    /:\s*(?:string|number|boolean|any|void|unknown|never)(?:\[\])?\s*[,;)=|{]/,
    3,
  ],
  [/^(?:export )?interface \w+(?:<.*>)?\s*(?:extends [\w, <>]+)?\{/m, 4],
  [/^(?:export )?type \w+(?:<.*>)? = /m, 3],
  [/\bas (?:const|string|number|unknown)\b/, 2],
  [/\b(?:private|public|readonly) \w+\s*:/, 2],
  [/^import type /m, 4],
];

const LOG_LINE = [
  /^\[?\d{4}-\d\d-\d\d[ T]\d\d:\d\d(?::\d\d)?/, // ISO-ish timestamp
  /^\[?\d\d:\d\d:\d\d(?:[.,]\d+)?\]?\s/, // 12:34:56 / [12:34:56]
  /^L \d\d\/\d\d\/\d{4} - \d\d:\d\d:\d\d:/, // HLDS / srcds log
  /^\[\d\d\/\d\d\/\d{4} - \d\d:\d\d:\d\d\]/, // AMX Mod X log
  /^[A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d /, // syslog
  /^\s+at [\w$.<>/]+\(.*\)\s*$/, // Java stack frame
  /^\s*(?:Caused by: )?[\w$.]+(?:Exception|Error)(?::|$)/, // Java exception
  /^\s*(?:\[[^\]]*\]\s*)*\[?(?:INFO|WARN|WARNING|ERROR|DEBUG|TRACE|FATAL|SEVERE)\]?[\s:]/, // level-first
];

export function detectLanguage(content: string, fileName?: string): string {
  const byName = fileName ? languageFromFileName(fileName) : undefined;
  if (byName) {
    return byName;
  }

  const text =
    content.length > SAMPLE_SIZE ? content.substring(0, SAMPLE_SIZE) : content;
  const trimmed = text.trim();
  if (trimmed.length < 2) {
    return 'plain';
  }

  const fromShebang = detectShebang(trimmed);
  if (fromShebang) {
    return fromShebang;
  }

  if (/^[[{]/.test(trimmed) && isJson(trimmed, content.length > SAMPLE_SIZE)) {
    return 'json';
  }

  if (
    /^diff --git /m.test(text) ||
    (/^--- \S/m.test(text) &&
      /^\+\+\+ \S/m.test(text) &&
      /^@@ -\d+/m.test(text))
  ) {
    return 'diff';
  }

  if (/^<\?xml\b/.test(trimmed)) {
    return 'xml';
  }
  if (/^<!doctype html|^<html[\s>]/i.test(trimmed)) {
    return 'html';
  }

  if (isMostlyLog(text)) {
    return 'log';
  }

  const scores: Record<string, number> = {};
  for (const [language, rules] of Object.entries(RULES)) {
    scores[language] = score(text, rules);
  }

  const tsExtra = score(text, TYPESCRIPT_ONLY);
  if (tsExtra > 0) {
    scores.typescript = scores.javascript + tsExtra;
  }
  // a refinement only wins with its base language also present
  for (const [refined, base] of Object.entries(REFINES)) {
    if (refined in scores && scores[refined] > 0 && scores[base] > 0) {
      scores[refined] += scores[base];
    }
  }

  lineShapeBonus(text, scores);

  let best = 'plain';
  let bestScore = MIN_SCORE - 0.001;
  for (const [language, value] of Object.entries(scores)) {
    if (value > bestScore) {
      best = language;
      bestScore = value;
    }
  }
  return best;
}

function score(text: string, rules: Rule[]) {
  let total = 0;
  for (const [pattern, weight] of rules) {
    if (pattern.test(text)) {
      total += weight;
    }
  }
  return total;
}

function detectShebang(text: string): string | undefined {
  const first = text.substring(0, text.indexOf('\n') >>> 0);
  if (!first.startsWith('#!')) {
    return undefined;
  }
  if (/\b(?:ba|z|k|da)?sh\b/.test(first)) return 'shell';
  if (/\bpython[\d.]*\b/.test(first)) return 'python';
  if (/\b(?:node|deno|bun)\b/.test(first)) return 'javascript';
  if (/\bperl\b/.test(first)) return 'perl';
  if (/\bruby\b/.test(first)) return 'ruby';
  if (/\bphp\b/.test(first)) return 'php';
  if (/\bpwsh\b/.test(first)) return 'powershell';
  if (/\blua\b/.test(first)) return 'lua';
  return undefined;
}

function isJson(text: string, truncated: boolean) {
  if (!truncated) {
    try {
      JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }
  // too big to parse cheaply: look for JSON's shape at the start
  return /^[[{]\s*(?:"[^"\n]*"\s*:|[[{"\d-]|true|false|null)/.test(text);
}

function nonEmptyLines(text: string, limit = 400) {
  return text
    .split('\n', limit)
    .map(line => line.replace(/\r$/, ''))
    .filter(line => line.trim().length > 0);
}

function isMostlyLog(text: string) {
  const lines = nonEmptyLines(text);
  if (lines.length < 2) {
    return false;
  }
  const hits = lines.filter(line => LOG_LINE.some(re => re.test(line))).length;
  return hits / lines.length >= 0.4;
}

// whole-file shape checks for line-oriented formats
function lineShapeBonus(text: string, scores: Record<string, number>) {
  const lines = nonEmptyLines(text).filter(
    line => !/^\s*(?:#|\/\/|;)/.test(line)
  );
  if (lines.length < 2) {
    return;
  }
  const share = (re: RegExp) =>
    lines.filter(line => re.test(line)).length / lines.length;

  // bullet lists alone are markdown too: yaml needs real `key:` lines
  if (
    share(/^\s*(?:- )?[\w."'/-]+:(?:\s|$)|^\s*- \S/) >= 0.6 &&
    share(/^\s*(?:- )?[\w."'/-]+:(?:\s|$)/) >= 0.3
  ) {
    scores.yaml += 4;
  }
  if (share(/^\s*\[[^\]]+\]\s*$|^\s*[\w.-]+\s*=/) >= 0.7) {
    // quoted values / arrays lean toml, bare values lean ini
    if (share(new RegExp(`=\\s*${TOML_VALUE}`)) >= 0.5) {
      scores.toml += 3;
    } else {
      scores.ini += 3;
    }
  }
  if (
    share(/^\s*[a-z_][\w]*\s+(?:"[^"]*"|-?\d+(?:\.\d+)?)\s*(?:\/\/.*)?$/) >= 0.5
  ) {
    scores.cfg += 5;
  }
}
