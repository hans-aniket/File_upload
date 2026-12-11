import { useState, useMemo } from 'react';
import { Copy, Check } from 'lucide-react';
import { highlightCodeLines } from './highlightHelper';

/** Renders line-numbered, syntax-highlighted code edge-to-edge in the center pane. */
export default function CodeBlock({ code, filename }) {
  const [copied, setCopied] = useState(false);

  const { lines, language } = useMemo(
    () => highlightCodeLines(code || '', filename),
    [code, filename]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: 'var(--bg-code)' }}>
      <div
        style={{
          height: '30px',
          minHeight: '30px',
          padding: '0 12px',
          borderBottom: '1px solid var(--border-hairline)',
          backgroundColor: 'var(--bg-pane)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11px',
          color: 'var(--text-muted)',
        }}
      >
        <span className="mono" style={{ textTransform: 'uppercase' }}>
          {language} • {lines.length} lines
        </span>
        <button type="button" onClick={handleCopy} className="btn btn-ghost" style={{ height: '22px', padding: '0 8px', fontSize: '11px' }}>
          {copied ? <Check size={12} color="var(--success-fg)" /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: 'var(--font-mono)',
            fontSize: '13px',
            lineHeight: '1.6',
          }}
        >
          <tbody>
            {lines.map((lineHtml, i) => (
              <tr key={i}>
                <td
                  style={{
                    width: '46px',
                    minWidth: '46px',
                    textAlign: 'right',
                    padding: '0 10px 0 8px',
                    color: 'var(--text-muted)',
                    userSelect: 'none',
                    borderRight: '1px solid var(--border-hairline)',
                    fontSize: '11.5px',
                  }}
                >
                  {i + 1}
                </td>
                <td style={{ padding: '0 14px', whiteSpace: 'pre' }}>
                  <span
                    className="hljs"
                    style={{ background: 'transparent', padding: 0 }}
                    dangerouslySetInnerHTML={{ __html: lineHtml || '&nbsp;' }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
