import { useState, useEffect, useContext } from 'react';
import { FilePlus2, FileMinus2, FileDiff, FileCheck2, AlertCircle } from 'lucide-react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';

export default function DiffViewer({ commitA, commitB }) {
  const [diffData, setDiffData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { authFetch } = useContext(AuthContext);

  useEffect(() => {
    const fetchDiff = async () => {
      try {
        setLoading(true);
        setError(null);
        setDiffData(null);
        const response = await authFetch(`${API_BASE}/compare/${commitA}/${commitB}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to compare commits');
        setDiffData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (commitA && commitB) {
      fetchDiff();
    }
  }, [commitA, commitB, authFetch]);

  if (loading) return <div style={{ padding: '20px', color: 'var(--text-muted)' }}>Computing diff...</div>;
  if (error) {
    return (
      <div className="banner-error">
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <AlertCircle size={14} />
          {error}
        </span>
      </div>
    );
  }
  if (!diffData) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          padding: '8px 14px',
          borderBottom: '1px solid var(--border-hairline)',
          backgroundColor: 'var(--bg-pane)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>
          diff #{commitA}..#{commitB}
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          <span className="pill" style={{ color: 'var(--diff-add-fg)', borderColor: 'var(--success-border)', background: 'var(--success-bg)' }}>
            +{diffData.added.length} added
          </span>
          <span className="pill" style={{ color: 'var(--accent-primary)', borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }}>
            ~{diffData.modified.length} modified
          </span>
          <span className="pill" style={{ color: 'var(--diff-del-fg)', borderColor: 'var(--danger-border)', background: 'var(--danger-bg)' }}>
            -{diffData.removed.length} removed
          </span>
          <span className="pill">{diffData.unchanged.length} unchanged</span>
        </div>
      </div>

      <div className="pane-scroll" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-code)' }}>
        {diffData.added.length === 0 && diffData.removed.length === 0 && diffData.modified.length === 0 && (
          <div style={{ color: 'var(--text-muted)' }}>No file differences between these two commits.</div>
        )}

        {diffData.added.length > 0 && (
          <div style={{ border: '1px solid var(--border-hairline)', borderRadius: '5px', padding: '10px 12px', background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--diff-add-fg)', fontWeight: 600, fontSize: '12px', marginBottom: '4px' }}>
              <FilePlus2 size={14} />
              Added Files
            </div>
            <ul className="mono" style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: 'var(--diff-add-fg)' }}>
              {diffData.added.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        )}

        {diffData.removed.length > 0 && (
          <div style={{ border: '1px solid var(--border-hairline)', borderRadius: '5px', padding: '10px 12px', background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--diff-del-fg)', fontWeight: 600, fontSize: '12px', marginBottom: '4px' }}>
              <FileMinus2 size={14} />
              Removed Files
            </div>
            <ul className="mono" style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: 'var(--diff-del-fg)' }}>
              {diffData.removed.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        )}

        {diffData.modified.map((file) => (
          <div key={file.filename} style={{ border: '1px solid var(--border-hairline)', borderRadius: '5px', overflow: 'hidden', background: 'var(--bg-surface)' }}>
            <div style={{ padding: '6px 12px', background: 'var(--bg-pane)', borderBottom: '1px solid var(--border-hairline)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FileDiff size={13} color="var(--accent-primary)" />
              <strong className="mono" style={{ fontSize: '12.5px' }}>{file.filename}</strong>
            </div>
            <pre style={{ margin: 0, padding: '6px 0', overflowX: 'auto', fontSize: '12.5px', lineHeight: '1.55', backgroundColor: 'var(--bg-code)' }}>
              <code>
                {file.diff.map((line, index) => {
                  if (line === 'File changed') {
                    return <div key={index} style={{ padding: '2px 12px', color: 'var(--text-muted)' }}><em>Binary file changed.</em></div>;
                  }
                  if (line === '...') {
                    return <div key={index} style={{ padding: '2px 12px', color: 'var(--text-muted)', backgroundColor: 'var(--bg-pane)' }}>@@ ... @@</div>;
                  }
                  if (line.startsWith('+')) {
                    return <div key={index} style={{ padding: '0 12px', backgroundColor: 'var(--diff-add-bg)', color: 'var(--diff-add-fg)' }}>{line}</div>;
                  }
                  if (line.startsWith('-')) {
                    return <div key={index} style={{ padding: '0 12px', backgroundColor: 'var(--diff-del-bg)', color: 'var(--diff-del-fg)' }}>{line}</div>;
                  }
                  return <div key={index} style={{ padding: '0 12px', color: 'var(--text-secondary)' }}>{line}</div>;
                })}
              </code>
            </pre>
          </div>
        ))}

        {diffData.unchanged.length > 0 && (
          <div style={{ border: '1px solid var(--border-hairline)', borderRadius: '5px', padding: '10px 12px', background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '12px', marginBottom: '4px' }}>
              <FileCheck2 size={14} />
              Unchanged Files
            </div>
            <ul className="mono" style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--text-muted)' }}>
              {diffData.unchanged.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
