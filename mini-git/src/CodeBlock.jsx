import { useMemo } from 'react';
import { highlightCode } from './highlightHelper';

/** Renders syntax-highlighted code with a language detection fallback. */
export default function CodeBlock({ code, filename }) {
  const { html, language } = useMemo(
    () => highlightCode(code, filename),
    [code, filename]
  );

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          fontSize: '11px',
          color: 'var(--gh-text-secondary)',
          marginBottom: '6px',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }}
      >
        {language}
      </div>
      <pre
        className="hljs"
        style={{
          margin: 0,
          padding: '12px',
          borderRadius: '6px',
          border: '1px solid var(--gh-border)',
          overflowX: 'auto',
          fontSize: '13px',
          fontFamily:
            'ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace',
          lineHeight: '1.5',
          backgroundColor: '#ffffff',
        }}
      >
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
