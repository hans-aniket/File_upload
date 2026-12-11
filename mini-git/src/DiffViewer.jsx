import React, { useState, useEffect, useContext } from 'react';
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
  if (error) return <div style={{ color: 'red' }}>Error: {error}</div>;
  if (!diffData) return null;

  return (
    <div style={{ padding: '20px', border: '1px solid #ccc', borderRadius: '5px', backgroundColor: '#f9f9f9', marginTop: '20px' }}>
      <h3>Comparison Results</h3>
      
      {diffData.added.length > 0 && (
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: 'green', margin: '0 0 5px 0' }}>Added Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.added.map(f => <li key={f} style={{ color: 'green' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.removed.length > 0 && (
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: 'red', margin: '0 0 5px 0' }}>Removed Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.removed.map(f => <li key={f} style={{ color: 'red' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.unchanged.length > 0 && (
        <div style={{ marginBottom: '15px' }}>
          <h4 style={{ color: '#555', margin: '0 0 5px 0' }}>Unchanged Files</h4>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            {diffData.unchanged.map(f => <li key={f} style={{ color: '#555' }}>{f}</li>)}
          </ul>
        </div>
      )}

      {diffData.modified.length > 0 && (
        <div>
          <h4 style={{ color: '#0056b3', margin: '0 0 10px 0' }}>Modified Files</h4>
          {diffData.modified.map(file => (
            <div key={file.filename} style={{ marginBottom: '20px' }}>
              <strong>{file.filename}</strong>
              <pre style={{ backgroundColor: '#1e1e1e', padding: '15px', overflowX: 'auto', borderRadius: '5px', marginTop: '5px' }}>
                <code>
                  {file.diff.map((line, index) => {
                    if (line === "File changed") {
                      return <div key={index} style={{ color: '#d4d4d4' }}><em>Binary file changed.</em></div>;
                    }
                    if (line.startsWith('+')) {
                      return <div key={index} style={{ backgroundColor: '#1e4620', color: 'lightgreen' }}>{line}</div>;
                    }
                    if (line.startsWith('-')) {
                      return <div key={index} style={{ backgroundColor: '#4a191b', color: 'lightcoral' }}>{line}</div>;
                    }
                    return <div key={index} style={{ color: '#d4d4d4' }}>{line}</div>;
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
