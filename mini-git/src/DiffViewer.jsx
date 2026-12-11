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

  if (loading) return <div className="text-muted">Comparing commits...</div>;
  if (error) {
    return (
      <div className="alert-error">
        <AlertCircle size={15} />
        <span>{error}</span>
      </div>
    );
  }
  if (!diffData) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
        <h4 style={{ margin: 0, fontSize: '15px' }}>Comparison Summary</h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <span className="badge" style={{ color: 'var(--diff-add-fg)', borderColor: 'var(--success-border)', background: 'var(--success-bg)' }}>
            +{diffData.added.length} added
          </span>
          <span className="badge" style={{ color: 'var(--accent-primary)', borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }}>
            ~{diffData.modified.length} modified
          </span>
          <span className="badge" style={{ color: 'var(--diff-del-fg)', borderColor: 'var(--danger-border)', background: 'var(--danger-bg)' }}>
            -{diffData.removed.length} removed
          </span>
          <span className="badge">
            {diffData.unchanged.length} unchanged
          </span>
        </div>
      </div>

      {diffData.added.length === 0 && diffData.removed.length === 0 && diffData.modified.length === 0 && (
        <p className="text-muted" style={{ margin: 0 }}>No file differences between these two commits.</p>
      )}

      {diffData.added.length > 0 && (
        <div className="gh-card" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--diff-add-fg)', fontWeight: 600, fontSize: '13.5px', marginBottom: '6px' }}>
            <FilePlus2 size={15} />
            Added Files
          </div>
          <ul className="mono" style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: 'var(--diff-add-fg)' }}>
            {diffData.added.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.removed.length > 0 && (
        <div className="gh-card" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--diff-del-fg)', fontWeight: 600, fontSize: '13.5px', marginBottom: '6px' }}>
            <FileMinus2 size={15} />
            Removed Files
          </div>
          <ul className="mono" style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: 'var(--diff-del-fg)' }}>
            {diffData.removed.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.unchanged.length > 0 && (
        <div className="gh-card" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '13.5px', marginBottom: '6px' }}>
            <FileCheck2 size={15} />
            Unchanged Files
          </div>
          <ul className="mono" style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
            {diffData.unchanged.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.modified.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-primary)', fontWeight: 600, fontSize: '14px' }}>
            <FileDiff size={16} />
            Modified Files
          </div>
          {diffData.modified.map((file) => (
            <div key={file.filename} className="gh-card" style={{ overflow: 'hidden' }}>
              <div className="gh-card-header" style={{ padding: '9px 14px' }}>
                <strong className="mono" style={{ fontSize: '13px' }}>{file.filename}</strong>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: '10px 0',
                  overflowX: 'auto',
                  fontSize: '13px',
                  lineHeight: '1.55',
                  backgroundColor: 'var(--bg-code)',
                }}
              >
                <code>
                  {file.diff.map((line, index) => {
                    if (line === 'File changed') {
                      return (
                        <div key={index} style={{ padding: '2px 14px', color: 'var(--text-muted)' }}>
                          <em>Binary file changed.</em>
                        </div>
                      );
                    }
                    if (line === '...') {
                      return (
                        <div key={index} style={{ padding: '2px 14px', color: 'var(--text-muted)', backgroundColor: 'var(--bg-muted)' }}>
                          @@ ... @@
                        </div>
                      );
                    }
                    if (line.startsWith('+')) {
                      return (
                        <div key={index} style={{ padding: '0 14px', backgroundColor: 'var(--diff-add-bg)', color: 'var(--diff-add-fg)' }}>
                          {line}
                        </div>
                      );
                    }
                    if (line.startsWith('-')) {
                      return (
                        <div key={index} style={{ padding: '0 14px', backgroundColor: 'var(--diff-del-bg)', color: 'var(--diff-del-fg)' }}>
                          {line}
                        </div>
                      );
                    }
                    return (
                      <div key={index} style={{ padding: '0 14px', color: 'var(--text-secondary)' }}>
                        {line}
                      </div>
                    );
                  })}
                </code>
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
