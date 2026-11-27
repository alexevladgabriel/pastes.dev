import { DiffEditor, type DiffOnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useEffect, useMemo, useRef, useState } from 'react';
import styled, { useTheme } from 'styled-components';

import { parsePatch, type FilePatch } from '../util/diff';

export interface DiffViewProps {
  content: string;
  fontSize: number;
  wordWrap: boolean;
}

// Side-by-side view of a unified diff / patch, one file at a time.
export default function DiffView({
  content,
  fontSize,
  wordWrap,
}: DiffViewProps) {
  const theme = useTheme();
  const files = useMemo(() => parsePatch(content), [content]);
  const [selected, setSelected] = useState(0);
  const file = files[Math.min(selected, files.length - 1)];
  const wide = useMediaQuery('(min-width: 800px)');

  if (!file) {
    return (
      <DiffArea>
        <Message>This doesn't look like a patch.</Message>
      </DiffArea>
    );
  }

  return (
    <DiffArea>
      <FileBar>
        {files.map((f, i) => (
          <FileTab
            key={`${i}:${f.name}`}
            className={f === file ? 'selected' : undefined}
            onClick={() => setSelected(i)}
            title={
              f.oldPath && f.newPath && f.oldPath !== f.newPath
                ? `${f.oldPath} → ${f.newPath}`
                : f.name
            }
          >
            [{f.name} <Added>+{f.additions}</Added>{' '}
            <Removed>-{f.deletions}</Removed>]
          </FileTab>
        ))}
      </FileBar>
      {file.binary ? (
        <Message>Binary file, not shown.</Message>
      ) : (
        <EditorHolder>
          <FileDiff
            // fresh editor per file, so folded regions are recomputed
            key={files.indexOf(file)}
            file={file}
            themeId={theme.id}
            fontSize={fontSize}
            wordWrap={wordWrap}
            sideBySide={wide}
          />
        </EditorHolder>
      )}
    </DiffArea>
  );
}

interface FileDiffProps {
  file: FilePatch;
  themeId: string;
  fontSize: number;
  wordWrap: boolean;
  sideBySide: boolean;
}

function FileDiff({
  file,
  themeId,
  fontSize,
  wordWrap,
  sideBySide,
}: FileDiffProps) {
  const models = useRef<editor.IDiffEditorModel | null>(null);

  // @monaco-editor/react disposes the models before the diff widget lets go
  // of them ("TextModel got disposed before DiffEditorWidget model got
  // reset"), so keep them and dispose once the widget is gone
  useEffect(
    () => () => {
      const current = models.current;
      setTimeout(() => {
        current?.original.dispose();
        current?.modified.dispose();
      });
    },
    []
  );

  const onMount: DiffOnMount = diffEditor => {
    models.current = diffEditor.getModel();
  };

  return (
    <DiffEditor
      theme={themeId}
      original={file.original}
      modified={file.modified}
      language={file.language === 'plain' ? 'plaintext' : file.language}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={onMount}
      options={{
        readOnly: true,
        originalEditable: false,
        // Monaco's own narrow-screen fallback kicks in far too early
        // (seen at 1260px), so decide here: stacked on phones only
        renderSideBySide: sideBySide,
        useInlineViewWhenSpaceIsLimited: false,
        ignoreTrimWhitespace: false,
        // gaps between hunks are padding: fold them away
        hideUnchangedRegions: {
          enabled: true,
          contextLineCount: 3,
          minimumLineCount: 3,
          revealLineCount: 20,
        },
        fontFamily: 'JetBrains Mono',
        fontSize,
        fontLigatures: true,
        wordWrap: wordWrap ? 'on' : 'off',
        renderLineHighlight: 'none',
        scrollBeyondLastLine: false,
        automaticLayout: true,
      }}
    />
  );
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches
  );
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

const DiffArea = styled.main`
  position: fixed;
  top: 2em;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  background: ${props =>
    props.theme.editor.colors['editor.background'] ?? props.theme.background};
`;

const FileBar = styled.nav`
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  white-space: nowrap;
  color: ${props => props.theme.primary};
  background: ${props => props.theme.secondary};
  border-top: 1px solid ${props => props.theme.highlight};
  user-select: none;
`;

const FileTab = styled.div`
  cursor: pointer;
  padding: 0.2em 0.5em;
  opacity: 0.7;

  &:hover {
    background: ${props => props.theme.highlight};
  }

  &.selected {
    opacity: 1;
    font-weight: bold;
    background: ${props => props.theme.highlight};
  }
`;

const Added = styled.span`
  color: #3fb950;
`;

const Removed = styled.span`
  color: #f85149;
`;

const EditorHolder = styled.div`
  flex: 1;
  min-height: 0;
`;

const Message = styled.p`
  padding: 1em;
  color: ${props => props.theme.editor.colors['editor.foreground'] ?? 'inherit'};
`;
