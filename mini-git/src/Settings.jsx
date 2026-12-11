import { useState, useContext } from 'react';
import { User, Database, RotateCcw, LogOut, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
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
    <div className="fade-in" style={{ maxWidth: '720px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px', borderBottom: '1px solid var(--border-default)', paddingBottom: '14px' }}>
        <div>
          <h2 style={{ fontSize: '22px', fontWeight: 600, margin: '0 0 4px 0' }}>Settings</h2>
          <p className="text-muted text-small" style={{ margin: 0 }}>
            Workspace configuration, storage details, and session controls
          </p>
        </div>
        {isDemo && (
          <span className="branch-pill">
            <Sparkles size={12} />
            Demo Mode
          </span>
        )}
      </div>

      <div className="gh-card" style={{ marginBottom: '18px' }}>
        <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <User size={16} color="var(--accent-primary)" />
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Account</h3>
        </div>
        <div className="gh-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Username</span>
            <strong className="mono">@{user?.username || '—'}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Email</span>
            <span>{user?.email || '—'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Repositories</span>
            <span className="badge">{repoCount}</span>
          </div>
        </div>
      </div>

      <div className="gh-card" style={{ marginBottom: '18px' }}>
        <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={16} color="var(--accent-primary)" />
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Edge Storage</h3>
        </div>
        <div className="gh-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Database Engine</span>
            <span>Cloudflare D1 (SQLite at the edge)</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
            <span className="text-muted">Max File Upload Size</span>
            <span className="badge">15 MB per file (750 KB chunked)</span>
          </div>
        </div>
      </div>

      {isDemo && (
        <div className="gh-card" style={{ marginBottom: '18px' }}>
          <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RotateCcw size={16} color="var(--accent-primary)" />
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Demo Workspace</h3>
          </div>
          <div className="gh-card-body">
            <p className="text-muted" style={{ marginTop: 0, fontSize: '13.5px', lineHeight: 1.5 }}>
              Restore the default sample repositories (<code>mini-git-engine</code> and <code>cloud-notes-api</code>) with pre-populated branches, merges, commits, and evolution history.
            </p>
            {status && (
              <div className={status.type === 'error' ? 'alert-error' : 'alert-success'}>
                {status.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                <span>{status.text}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="btn btn-outline"
            >
              <RotateCcw size={14} />
              {resetting ? 'Resetting...' : 'Reset Demo Data'}
            </button>
          </div>
        </div>
      )}

      <div className="gh-card">
        <div className="gh-card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <LogOut size={16} color="var(--danger-fg)" />
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Session</h3>
        </div>
        <div className="gh-card-body">
          <button type="button" onClick={onLogout} className="btn btn-danger">
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
