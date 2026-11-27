import copy from 'copy-to-clipboard';
import history from 'history/browser';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import styled from 'styled-components';

import usePreference from '../hooks/usePreference';
import themes, { type Themes } from '../style/themes';
import {
  brand,
  defaultExpiry,
  e2eMode,
  expiryOptions,
  useQueryRouting,
} from '../util/constants';
import { expiresAtFor, NEVER } from '../util/expiry';
import { formatHash, setCurrentKey } from '../util/hash';
import { languages } from '../util/highlighting';
import { addToHistory, titleOf } from '../util/history';
import { saveToBytebin } from '../util/storage';
import Button from './Button';
import type { ResetFunction } from './Editor';
import HistoryPanel from './HistoryPanel';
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
  const [saveFailed, setSaveFailed] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  // owner key: unlocks 'never' on a bytebin with BYTEBIN_CONTENT_EXPIRY_KEYS
  const [expiryKey, setExpiryKey] = usePreference<string>(
    'expiryKey',
    '',
    pref => typeof pref === 'string'
  );
  const [chosenExpiry, setExpiry] = usePreference<string>(
    'expiry',
    defaultExpiry ?? '',
    pref => expiryOptions.includes(pref) || pref === NEVER
  );
  const [encryptPref, setEncrypt] = usePreference<boolean>(
    'encrypt',
    e2eMode === 'default',
    pref => typeof pref === 'boolean'
  );
  const encrypt = e2eMode !== 'off' && encryptPref;
  // 'never' only means something while a key is set
  const expiry =
    chosenExpiry === NEVER && !expiryKey ? (defaultExpiry ?? '') : chosenExpiry;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecentlySaved(false);
    setSaveFailed(false);
  }, [actualContent, language, expiry, encrypt]);

  function chooseExpiry(id: string) {
    if (id === SET_KEY) {
      const key = window.prompt(
        'Owner key (one of BYTEBIN_CONTENT_EXPIRY_KEYS on the server).\n' +
          'It is kept in this browser only and lets you save pastes that never expire.'
      );
      if (key?.trim()) {
        setExpiryKey(key.trim());
        setExpiry(NEVER);
      }
    } else if (id === REMOVE_KEY) {
      setExpiryKey('');
      if (chosenExpiry === NEVER) {
        setExpiry(defaultExpiry ?? '');
      }
    } else {
      setExpiry(id);
    }
  }

  const showAbout = useCallback(() => {
    setShowAbout(true);
  }, [setShowAbout]);

  const save = useCallback(() => {
    if (!actualContent || recentlySaved) {
      return;
    }
    setSaving(true);
    const savedAt = Date.now();
    saveToBytebin(actualContent, language, {
      expiry: expiry || undefined,
      expiryKey: expiryKey || undefined,
      encrypt,
    }).then(result => {
      setSaving(false);
      if (!result.ok) {
        setSaveFailed(true);
        if (result.status === 401) {
          window.alert(
            'The server rejected your owner key. Remove it or set it again from the [expires] menu.'
          );
        }
        return;
      }
      const pasteId = result.key;
      setRecentlySaved(true);
      addToHistory({
        key: pasteId,
        title: titleOf(actualContent),
        language,
        savedAt,
        expiresAt: expiresAtFor(expiry || undefined, savedAt),
        secret: result.secret,
      });
      // an encrypted paste's key goes in the #fragment, never to the server
      setCurrentKey(result.secret);
      const hash = formatHash({ key: result.secret });
      if (useQueryRouting) {
        history.replace({ search: `?id=${pasteId}`, hash });
      } else {
        history.replace({ pathname: pasteId, hash });
      }
      copy(window.location.href);
      document.title = `${brand.name} | ${pasteId}`;
    });
  }, [actualContent, language, recentlySaved, expiry, expiryKey, encrypt]);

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
    setCurrentKey(undefined);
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
          {recentlySaved
            ? '[link copied!]'
            : saving
              ? '[saving...]'
              : saveFailed
                ? '[save failed]'
                : '[save]'}
        </Button>
        {e2eMode !== 'off' && (
          <Button
            onClick={() => setEncrypt(!encrypt)}
            title={
              encrypt
                ? 'Encrypted in your browser; only people with the link can read it'
                : 'Stored readable on the server'
            }
          >
            [encrypt:{encrypt ? 'on' : 'off'}]
          </Button>
        )}
        {expiryOptions.length > 0 && (
          <MenuButton
            label="expires"
            value={expiry}
            setValue={chooseExpiry}
            ids={{
              'lifetime': expiryKey ? [...expiryOptions, NEVER] : expiryOptions,
              'owner key': [expiryKey ? REMOVE_KEY : SET_KEY],
            }}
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
        <Button onClick={() => setShowHistory(true)}>[history]</Button>
        <Button onClick={showAbout}>[about]</Button>
        {showHistory && <HistoryPanel close={() => setShowHistory(false)} />}
      </Section>
    </Header>
  );
}

const AUTO = 'auto';
const SET_KEY = 'set key...';
const REMOVE_KEY = 'remove key';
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
