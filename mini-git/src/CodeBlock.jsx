import { useState, useMemo } from 'react';
import { Copy, Check } from 'lucide-react';
import { highlightCode } from './highlightHelper';

/** Renders syntax-highlighted code with language pill and copy-to-clipboard action. */
export default function CodeBlock({ code, filename }) {
  const [copied, setCopied] = useState(false);

  const { html, language } = useMemo(
    () => highlightCode(code, filename),
    [code, filename]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <span className="badge mono" style={{ textTransform: 'uppercase', fontSize: '10.5px' }}>
          {language}
        </span>
        <button type="button" onClick={handleCopy} className="btn btn-outline btn-sm">
          {copied ? <Check size={13} color="var(--success-fg)" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        className="hljs"
        style={{
          margin: 0,
          padding: '14px',
          borderRadius: '8px',
          border: '1px solid var(--border-default)',
          overflowX: 'auto',
          fontSize: '13px',
          fontFamily: 'var(--font-mono)',
          lineHeight: '1.55',
          backgroundColor: 'var(--bg-code)',
        }}
      >
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}
