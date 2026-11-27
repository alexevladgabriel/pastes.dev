import { useEffect, useState } from 'react';
import { ThemeProvider } from 'styled-components';

import About from './components/About.tsx';
import Editor from './components/Editor';
import usePreference from './hooks/usePreference.ts';
import themes, { type Theme, type Themes } from './style/themes.ts';
import { brand, useQueryRouting } from './util/constants';
import { getCurrentKey } from './util/hash';
import { loadFromBytebin } from './util/storage';

const INITIAL = Symbol();
const LOADING = Symbol();
const LOADED = Symbol();

type LoadingState = typeof INITIAL | typeof LOADING | typeof LOADED;

const defaultTheme: keyof Themes =
  brand.defaultTheme && brand.defaultTheme in themes
    ? (brand.defaultTheme as keyof Themes)
    : 'dark';

function withBrandAccent(theme: Theme): Theme {
  return brand.accent
    ? { ...theme, logo: brand.accent as Theme['logo'] }
    : theme;
}

export default function App() {
  const [pasteId] = useState<string | undefined>(getPasteIdFromUrl);
  const [state, setState] = useState<LoadingState>(INITIAL);
  const [forcedContent, setForcedContent] = useState<string>('');
  const [actualContent, setActualContent] = useState<string>('');
  const [contentType, setContentType] = useState<string>();
  const [theme, setTheme] = usePreference<keyof Themes>(
    'theme',
    defaultTheme,
    pref => !!themes[pref]
  );
  const [showAbout, setShowAbout] = useState<boolean>(false);

  function setContent(content: string) {
    setActualContent(content);
    setForcedContent(content);
  }

  useEffect(() => {
    if (pasteId && state === INITIAL) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(LOADING);
      setContent('Loading...');

      loadFromBytebin(pasteId, getCurrentKey()).then(result => {
        if (result.ok) {
          setContent(result.content);
          // 'plain' (e.g. curl uploads) lets the editor detect the language
          setContentType(result.type ?? 'plain');
        } else if (result.reason === 'missing-key') {
          setContent(
            `This paste is end-to-end encrypted, and this link has no key.\n\n` +
              `Open the full link you were given: the key is the part after "#k=".`
          );
        } else if (result.reason === 'wrong-key') {
          setContent(
            `This paste is end-to-end encrypted, and the key in this link doesn't open it.\n\n` +
              `Check that the whole link was copied, including everything after "#k=".`
          );
        } else {
          setContent(get404Message(pasteId));
        }
        setState(LOADED);
      });
    }
  }, [pasteId, state]);

  return (
    <ThemeProvider theme={withBrandAccent(themes[theme])}>
      <Editor
        forcedContent={forcedContent}
        actualContent={actualContent}
        setActualContent={setActualContent}
        contentType={contentType}
        pasteId={pasteId}
        theme={theme}
        setTheme={setTheme}
        setShowAbout={setShowAbout}
      />
      {showAbout && <About setVisible={setShowAbout} />}
    </ThemeProvider>
  );
}

function get404Message(pasteId: string) {
  return `
  ██╗  ██╗ ██████╗ ██╗  ██╗
  ██║  ██║██╔═████╗██║  ██║
  ███████║██║██╔██║███████║
  ╚════██║████╔╝██║╚════██║
       ██║╚██████╔╝     ██║
       ╚═╝ ╚═════╝      ╚═╝

  not found: '${pasteId}'
  maybe the paste expired?
`;
}

function getPasteIdFromUrl() {
  if (useQueryRouting) {
    return new URLSearchParams(window.location.search).get('id') ?? undefined;
  }

  const path = window.location.pathname;
  return /^\/[a-zA-Z0-9]+$/.test(path) ? path.substring(1) : undefined;
}
