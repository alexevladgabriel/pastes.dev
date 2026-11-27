import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styled from 'styled-components';

import { useQueryRouting } from '../util/constants';
import { formatHash } from '../util/hash';
import {
  expiryLabel,
  loadHistory,
  mergeEntries,
  parseHistory,
  relativeTime,
  saveHistory,
  type HistoryEntry,
} from '../util/history';
import Button from './Button';

function pasteUrl({ key, secret }: HistoryEntry) {
  const hash = formatHash({ key: secret });
  return (useQueryRouting ? `/?id=${key}` : `/${key}`) + hash;
}

// "My pastes": the pastes saved from this browser (localStorage only).
export default function HistoryPanel({ close }: { close: () => void }) {
  const [entries, setEntries] = useState<HistoryEntry[]>(loadHistory);
  const [message, setMessage] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);
  // "now" as of opening the panel; good enough for relative times
  const [now] = useState(Date.now);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close]);

  function update(next: HistoryEntry[]) {
    saveHistory(next);
    setEntries(next);
  }

  function exportHistory() {
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: 'application/json',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'paste-history.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importHistory(file: File) {
    const imported = parseHistory(await file.text());
    if (imported.length === 0) {
      setMessage(`Nothing to import from ${file.name}.`);
      return;
    }
    const merged = mergeEntries(imported, entries);
    update(merged);
    setMessage(`Imported ${imported.length} paste(s).`);
  }

  function clearAll() {
    if (
      window.confirm(
        'Forget all pastes in this list? The pastes themselves are not deleted.'
      )
    ) {
      update([]);
    }
  }

  return createPortal(
    <Panel role="dialog" aria-label="My pastes">
      <Top>
        <b>[my pastes]</b>
        <Button onClick={close}>[X]</Button>
      </Top>
      <Note>
        Saved in this browser only. Forgetting a paste here doesn't delete it.
      </Note>
      {entries.length === 0 ? (
        <Note>Pastes you save will show up here.</Note>
      ) : (
        <List>
          {entries.map(entry => {
            const expiry = expiryLabel(entry, now);
            return (
              <li
                key={entry.key}
                className={expiry === 'expired' ? 'expired' : undefined}
              >
                <a href={pasteUrl(entry)}>
                  {entry.secret ? '🔒 ' : ''}
                  {entry.title}
                </a>
                <Meta>
                  {entry.language} · {entry.key} · saved{' '}
                  {relativeTime(entry.savedAt, now)}
                  {expiry && ` · ${expiry}`}
                </Meta>
                <Forget
                  title="Forget this paste"
                  onClick={() =>
                    update(entries.filter(e => e.key !== entry.key))
                  }
                >
                  [x]
                </Forget>
              </li>
            );
          })}
        </List>
      )}
      {message && <Note>{message}</Note>}
      <Actions>
        <Button onClick={exportHistory}>[export]</Button>
        <Button onClick={() => fileInput.current?.click()}>[import]</Button>
        {entries.length > 0 && <Button onClick={clearAll}>[clear]</Button>}
      </Actions>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) {
            importHistory(file);
          }
          e.target.value = '';
        }}
      />
    </Panel>,
    document.body
  );
}

const Panel = styled.div`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 99;
  box-sizing: border-box;
  width: 720px;
  max-width: 100vw;
  max-height: 85vh;
  overflow-y: auto;
  padding: 10px 14px;
  color: ${props => props.theme.primary};
  background-color: ${props => props.theme.secondary};

  a {
    color: ${props => props.theme.logo};
  }
`;

const Top = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const Note = styled.p`
  margin: 0.5em 0;
  opacity: 0.7;
`;

const List = styled.ul`
  list-style: none;
  margin: 0.5em 0;
  padding: 0;

  li {
    position: relative;
    padding: 0.4em 2em 0.4em 0;
    border-bottom: 1px solid ${props => props.theme.highlight};
    overflow-wrap: anywhere;
  }

  li.expired {
    opacity: 0.5;
  }
`;

const Meta = styled.div`
  font-size: 0.8em;
  opacity: 0.7;
`;

const Forget = styled(Button)`
  position: absolute;
  top: 0.4em;
  right: 0;
  height: auto;
`;

const Actions = styled.div`
  display: flex;
  gap: 0.5em;
  margin-top: 0.5em;
`;
