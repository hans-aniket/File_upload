import { useState, useEffect, useContext } from 'react';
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

  if (loading) return <div>Comparing commits...</div>;
  if (error) return <div className="alert-error">{error}</div>;
  if (!diffData) return null;

  return (
    <div style={{ padding: '16px', border: '1px solid var(--gh-border)', borderRadius: '6px', backgroundColor: '#f9fafb' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h3 style={{ margin: 0, fontSize: '16px' }}>Comparison Results</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <span className="badge" style={{ color: '#1a7f37', borderColor: '#1a7f37' }}>
            +{diffData.added.length} added
          </span>
          <span className="badge" style={{ color: '#0969da', borderColor: '#0969da' }}>
            ~{diffData.modified.length} modified
          </span>
          <span className="badge" style={{ color: '#cf222e', borderColor: '#cf222e' }}>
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
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: '#1a7f37', margin: '0 0 5px 0' }}>Added Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.added.map((f) => <li key={f} style={{ color: '#1a7f37' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.removed.length > 0 && (
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: '#cf222e', margin: '0 0 5px 0' }}>Removed Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.removed.map((f) => <li key={f} style={{ color: '#cf222e' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.unchanged.length > 0 && (
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: '#555', margin: '0 0 5px 0' }}>Unchanged Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.unchanged.map((f) => <li key={f} style={{ color: '#555' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.modified.length > 0 && (
        <div>
          <h4 style={{ color: '#0969da', margin: '0 0 10px 0' }}>Modified Files</h4>
          {diffData.modified.map((file) => (
            <div key={file.filename} style={{ marginBottom: '20px' }}>
              <strong>{file.filename}</strong>
              <pre style={{ backgroundColor: '#161b22', padding: '12px', overflowX: 'auto', borderRadius: '6px', marginTop: '6px', fontSize: '13px', lineHeight: '1.5' }}>
                <code>
                  {file.diff.map((line, index) => {
                    if (line === 'File changed') {
                      return <div key={index} style={{ color: '#d4d4d4' }}><em>Binary file changed.</em></div>;
                    }
                    if (line === '...') {
                      return <div key={index} style={{ color: '#8b949e', backgroundColor: '#21262d', padding: '2px 6px' }}>@@ ... @@</div>;
                    }
                    if (line.startsWith('+')) {
                      return <div key={index} style={{ backgroundColor: '#1b4721', color: '#aff5b4', padding: '0 6px' }}>{line}</div>;
                    }
                    if (line.startsWith('-')) {
                      return <div key={index} style={{ backgroundColor: '#5c1a1b', color: '#ffdcd7', padding: '0 6px' }}>{line}</div>;
                    }
                    return <div key={index} style={{ color: '#c9d1d9', padding: '0 6px' }}>{line}</div>;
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
