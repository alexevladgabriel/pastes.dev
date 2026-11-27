import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useMemo } from 'react';
import styled from 'styled-components';

// Pastes are untrusted: open links in a new tab without giving the target
// page a handle on this one.
DOMPurify.addHook('afterSanitizeAttributes', node => {
  if (node.tagName === 'A' && node.hasAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
  // keep GFM task-list checkboxes, but no other (interactive) inputs
  if (node.tagName === 'INPUT') {
    if (node.getAttribute('type') === 'checkbox') {
      node.setAttribute('disabled', '');
    } else {
      node.remove();
    }
  }
});

export interface MarkdownPreviewProps {
  content: string;
  fontSize: number;
}

export default function MarkdownPreview({
  content,
  fontSize,
}: MarkdownPreviewProps) {
  const html = useMemo(
    () =>
      DOMPurify.sanitize(
        marked.parse(content, { async: false, gfm: true, breaks: false }),
        { FORBID_TAGS: ['style', 'form', 'button', 'textarea'] }
      ),
    [content]
  );

  return (
    <PreviewArea style={{ fontSize }}>
      <article dangerouslySetInnerHTML={{ __html: html }} />
    </PreviewArea>
  );
}

const PreviewArea = styled.main`
  position: fixed;
  top: 2em;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  overflow-y: auto;
  padding: 1.5em 1em 4em;
  box-sizing: border-box;
  background: ${props =>
    props.theme.editor.colors['editor.background'] ?? props.theme.background};
  color: ${props => props.theme.editor.colors['editor.foreground'] ?? 'inherit'};
  font-family: system-ui, sans-serif;
  line-height: 1.6;

  article {
    max-width: 860px;
    margin: 0 auto;
    overflow-wrap: break-word;
  }

  h1,
  h2 {
    padding-bottom: 0.3em;
    border-bottom: 1px solid
      ${props => props.theme.highlightedLine.backgroundColor};
  }

  a {
    color: ${props => props.theme.logo};
  }

  code,
  pre {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.875em;
  }

  code {
    padding: 0.15em 0.35em;
    border-radius: 4px;
    background: ${props => props.theme.highlightedLine.backgroundColor};
  }

  pre {
    padding: 1em;
    overflow-x: auto;
    border-radius: 6px;
    background: ${props => props.theme.highlightedLine.backgroundColor};

    code {
      padding: 0;
      font-size: inherit;
      background: none;
    }
  }

  blockquote {
    margin: 0;
    padding: 0 1em;
    opacity: 0.8;
    border-left: 0.25em solid ${props => props.theme.logo};
  }

  table {
    border-collapse: collapse;
    display: block;
    overflow-x: auto;
  }

  th,
  td {
    padding: 0.4em 0.8em;
    border: 1px solid ${props => props.theme.highlightedLine.backgroundColor};
  }

  img {
    max-width: 100%;
  }

  hr {
    border: none;
    border-top: 1px solid
      ${props => props.theme.highlightedLine.backgroundColor};
  }
`;
