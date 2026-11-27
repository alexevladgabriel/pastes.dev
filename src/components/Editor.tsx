import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isMobile } from 'react-device-detect';

import usePreference from '../hooks/usePreference';
import type { Themes } from '../style/themes.ts';
import { detectLanguage } from '../util/detect';
import { parsePatch } from '../util/diff';
import EditorControls from './EditorControls';
import EditorGlobalStyle from './EditorGlobalStyle';
import EditorTextArea from './EditorTextArea';

const MarkdownPreview = lazy(() => import('./MarkdownPreview'));
const DiffView = lazy(() => import('./DiffView'));

// languages with a rendered view, and the [show]/[hide] button labels
const RENDERED_VIEWS: Record<string, [string, string]> = {
  markdown: ['[preview]', '[code]'],
  diff: ['[split]', '[patch]'],
};

function opensRendered(language: string) {
  return language in RENDERED_VIEWS;
}

export interface EditorProps {
  forcedContent: string;
  actualContent: string;
  setActualContent: (value: string) => void;
  contentType?: string;
  pasteId?: string;
  theme: keyof Themes;
  setTheme: (value: keyof Themes) => void;
  setShowAbout: (value: boolean) => void;
}

export type ResetFunction = () => void;
export type LoadTextFunction = (text: string) => void;

// bytebin's default upload limit; bigger files would fail to save anyway
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function Editor({
  forcedContent,
  actualContent,
  setActualContent,
  contentType,
  pasteId,
  theme,
  setTheme,
  setShowAbout,
}: EditorProps) {
  // null = auto-detect from the content (and dropped file name)
  const [manualLanguage, setManualLanguage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>();
  const [readOnly, setReadOnly] = useState<boolean>(isMobile && !!pasteId);
  const [preview, setPreview] = useState<boolean>(false);
  const resetFunction = useRef<ResetFunction>(null);
  const loadTextFunction = useRef<LoadTextFunction>(null);

  const deferredContent = useDeferredValue(actualContent);
  const detectedLanguage = useMemo(
    () => detectLanguage(deferredContent, fileName),
    [deferredContent, fileName]
  );
  const language = manualLanguage ?? detectedLanguage;

  const [fontSize, setFontSize, fontSizeCheck] = usePreference<number>(
    'fontsize',
    16,
    pref => pref >= 10 && pref <= 22
  );

  const [wordWrap, setWordWrap] = usePreference<boolean>(
    'wordwrap',
    true,
    () => true
  );

  // a paste finished loading: trust its saved language, else detect one
  useEffect(() => {
    if (!contentType) {
      return;
    }
    const known = contentType !== 'plain';
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setManualLanguage(known ? contentType : null);
    setFileName(undefined);
    // open markdown/patches rendered; the toggle switches back
    const loaded = known ? contentType : detectLanguage(forcedContent);
    setPreview(opensRendered(loaded));
  }, [contentType, forcedContent]);

  // drop a file anywhere on the page to load it
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');

    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) {
        e.preventDefault();
      }
    };

    const onDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) {
        return;
      }
      // also stops the browser navigating to the file
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer?.files[0];
      if (!file || !loadTextFunction.current) {
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        window.alert(`${file.name} is too big to paste (max 10 MB).`);
        return;
      }
      const text = await file.text();
      if (text.substring(0, 8000).includes('\u0000')) {
        window.alert(`${file.name} looks like a binary file, not text.`);
        return;
      }
      setManualLanguage(null);
      setFileName(file.name);
      setReadOnly(false);
      setPreview(opensRendered(detectLanguage(text, file.name)));
      loadTextFunction.current(text);
    };

    // capture, so Monaco doesn't get the drop first
    window.addEventListener('dragover', onDragOver, true);
    window.addEventListener('drop', onDrop, true);
    return () => {
      window.removeEventListener('dragover', onDragOver, true);
      window.removeEventListener('drop', onDrop, true);
    };
  }, []);

  function onReset() {
    setManualLanguage(null);
    setFileName(undefined);
    setPreview(false);
  }

  // the split view needs something it can actually parse as a patch
  const isPatch = useMemo(
    () => language === 'diff' && parsePatch(deferredContent).length > 0,
    [language, deferredContent]
  );
  const hasRenderedView =
    language === 'markdown' || (language === 'diff' && isPatch);
  const showPreview = preview && hasRenderedView;

  function zoom(delta: number) {
    const newFontSize = fontSize + delta;
    if (fontSizeCheck(newFontSize)) {
      setFontSize(newFontSize);
    }
  }

  return (
    <>
      <EditorGlobalStyle />
      <EditorControls
        actualContent={actualContent}
        resetFunction={resetFunction}
        language={language}
        languageIsAuto={manualLanguage === null}
        setLanguage={setManualLanguage}
        onReset={onReset}
        preview={showPreview}
        setPreview={setPreview}
        previewLabels={hasRenderedView ? RENDERED_VIEWS[language] : undefined}
        readOnly={readOnly}
        setReadOnly={setReadOnly}
        theme={theme}
        setTheme={setTheme}
        wordWrap={wordWrap}
        setWordWrap={setWordWrap}
        zoom={zoom}
        setShowAbout={setShowAbout}
      />
      <EditorTextArea
        forcedContent={forcedContent}
        actualContent={actualContent}
        setActualContent={setActualContent}
        language={language}
        fontSize={fontSize}
        readOnly={readOnly}
        wordWrap={wordWrap}
        resetFunctionRef={resetFunction}
        loadTextFunctionRef={loadTextFunction}
      />
      {showPreview && (
        <Suspense fallback={null}>
          {language === 'markdown' ? (
            <MarkdownPreview content={actualContent} fontSize={fontSize} />
          ) : (
            <DiffView
              content={deferredContent}
              fontSize={fontSize}
              wordWrap={wordWrap}
            />
          )}
        </Suspense>
      )}
    </>
  );
}
