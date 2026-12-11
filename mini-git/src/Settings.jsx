import { useState, useContext } from 'react';
import { AuthContext } from './AuthContext';

export default function Settings({ repoCount, onResetDemo, onLogout }) {
  const { user } = useContext(AuthContext);
  const [resetting, setResetting] = useState(false);
  const [status, setStatus] = useState(null);
  const isDemo = user?.username === 'demo';

  const handleReset = async () => {
    try {
      setResetting(true);
      setStatus(null);
      await onResetDemo();
      setStatus({ type: 'success', text: 'Demo workspace restored to sample repositories.' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Failed to reset demo workspace.' });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '1px solid var(--gh-border)', paddingBottom: '16px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: '400', color: 'var(--gh-text-primary)', margin: 0 }}>Settings</h2>
        {isDemo && <span className="badge">Demo Mode</span>}
      </div>

      <div className="gh-card" style={{ marginBottom: '24px' }}>
        <div className="gh-card-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>Account</h3>
        </div>
        <div className="gh-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Username</span>
            <strong>{user?.username || '—'}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Email</span>
            <span>{user?.email || '—'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Repositories</span>
            <span>{repoCount}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Max File Upload Size</span>
            <span>15 MB per file (chunked in D1)</span>
          </div>
        </div>
      </div>

      {isDemo && (
        <div className="gh-card" style={{ marginBottom: '24px' }}>
          <div className="gh-card-header">
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>Demo Workspace</h3>
          </div>
          <div className="gh-card-body">
            <p className="text-muted" style={{ marginTop: 0, fontSize: '14px' }}>
              Restore the default sample repositories (<code>mini-git-engine</code> and <code>cloud-notes-api</code>) with pre-populated commits and diffs.
            </p>
            {status && (
              <p style={{ fontSize: '14px', color: status.type === 'error' ? 'var(--gh-btn-danger-bg)' : 'var(--gh-btn-primary-bg)' }}>
                {status.text}
              </p>
            )}
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="btn btn-outline"
            >
              {resetting ? 'Resetting...' : 'Reset Demo Data'}
            </button>
          </div>
        </div>
      )}

      <div className="gh-card">
        <div className="gh-card-header">
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>Session</h3>
        </div>
        <div className="gh-card-body">
          <button type="button" onClick={onLogout} className="btn btn-danger">
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
