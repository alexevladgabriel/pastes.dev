import copy from 'copy-to-clipboard';
import history from 'history/browser';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import styled from 'styled-components';

import usePreference from '../hooks/usePreference';
import themes, { type Themes } from '../style/themes';
import {
  brand,
  defaultExpiry,
  expiryOptions,
  useQueryRouting,
} from '../util/constants';
import { languages } from '../util/highlighting';
import { saveToBytebin } from '../util/storage';
import Button from './Button';
import type { ResetFunction } from './Editor';
import MenuButton from './MenuButton';

export interface EditorControlsProps {
  actualContent: string;
  resetFunction: RefObject<ResetFunction | null>;
  language: string;
  languageIsAuto: boolean;
  setLanguage: (value: string | null) => void;
  onReset: () => void;
  preview: boolean;
  setPreview: (value: boolean) => void;
  /** [show, hide] labels when the language has a rendered view */
  previewLabels?: [string, string];
  readOnly: boolean;
  setReadOnly: (value: boolean) => void;
  theme: keyof Themes;
  setTheme: (value: keyof Themes) => void;
  wordWrap: boolean;
  setWordWrap: (value: boolean) => void;
  zoom: (delta: number) => void;
  setShowAbout: (value: boolean) => void;
}

export default function EditorControls({
  actualContent,
  resetFunction,
  language,
  languageIsAuto,
  setLanguage,
  onReset,
  preview,
  setPreview,
  previewLabels,
  readOnly,
  setReadOnly,
  theme,
  setTheme,
  wordWrap,
  setWordWrap,
  zoom,
  setShowAbout,
}: EditorControlsProps) {
  const [saving, setSaving] = useState<boolean>(false);
  const [recentlySaved, setRecentlySaved] = useState<boolean>(false);
  const [expiry, setExpiry] = usePreference<string>(
    'expiry',
    defaultExpiry ?? '',
    pref => expiryOptions.includes(pref)
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecentlySaved(false);
  }, [actualContent, language, expiry]);

  const showAbout = useCallback(() => {
    setShowAbout(true);
  }, [setShowAbout]);

  const save = useCallback(() => {
    if (!actualContent || recentlySaved) {
      return;
    }
    setSaving(true);
    saveToBytebin(actualContent, language, expiry || undefined).then(
      pasteId => {
        setSaving(false);
        setRecentlySaved(true);
        if (pasteId) {
          if (useQueryRouting) {
            history.replace({
              search: `?id=${pasteId}`,
            });
          } else {
            history.replace({
              pathname: pasteId,
            });
          }
          copy(window.location.href);
          document.title = `${brand.name} | ${pasteId}`;
        }
      }
    );
  }, [actualContent, language, recentlySaved, expiry]);

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          save();
        }

        if (e.key === '=' || e.key === '-') {
          e.preventDefault();
          zoom(e.key === '=' ? 1 : -1);
        }
      }
    };

    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [save, zoom]);

  function reset() {
    if (!resetFunction.current) {
      throw new Error();
    }

    resetFunction.current();
    onReset();
    history.replace({
      pathname: '/',
      hash: '',
    });
    document.title = brand.name;
  }

  function unsetReadOnly() {
    setReadOnly(false);
  }

  return (
    <Header>
      <Section>
        <Button onClick={reset}>[new]</Button>
        <Button onClick={save}>
          {recentlySaved ? '[link copied!]' : saving ? '[saving...]' : '[save]'}
        </Button>
        {expiryOptions.length > 0 && (
          <MenuButton
            label="expires"
            value={expiry}
            setValue={setExpiry}
            ids={expiryOptions}
          />
        )}
        <MenuButton
          label="language"
          value={languageIsAuto ? AUTO : language}
          display={languageIsAuto ? `${language} (auto)` : language}
          setValue={id => setLanguage(id === AUTO ? null : id)}
          ids={languageMenu}
        />
        {previewLabels && (
          <Button onClick={() => setPreview(!preview)}>
            {preview ? previewLabels[1] : previewLabels[0]}
          </Button>
        )}
        {readOnly && !preview && (
          <Button onClick={unsetReadOnly}>[edit]</Button>
        )}
      </Section>
      <Section>
        <Button onClick={() => zoom(1)}>[+ </Button>
        <Button onClick={() => zoom(-1)}> -]</Button>
        <Button onClick={() => setWordWrap(!wordWrap)}>
          [wrap:{wordWrap ? 'on' : 'off'}]
        </Button>
        <MenuButton
          label="theme"
          value={theme}
          setValue={setTheme}
          ids={Object.keys(themes) as (keyof Themes)[]}
        />
        <Button onClick={showAbout}>[about]</Button>
      </Section>
    </Header>
  );
}

const AUTO = 'auto';
const languageMenu = { detect: [AUTO], ...languages };

const Header = styled.header`
  position: fixed;
  top: 0;
  z-index: 10;
  width: 100%;
  height: 2em;
  color: ${props => props.theme.primary};
  background: ${props => props.theme.secondary};
  display: flex;
  justify-content: space-between;
  user-select: none;
  overflow-x: auto;
  white-space: nowrap;
`;

const Section = styled.div`
  display: flex;
  align-items: center;

  @media (max-width: 850px) {
    .optional {
      display: none;
    }
  }
`;
