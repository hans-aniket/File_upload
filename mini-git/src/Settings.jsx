import { useState, useContext } from 'react';
import { ArrowLeft, RotateCcw, LogOut, CheckCircle2, AlertCircle, Settings as SettingsIcon } from 'lucide-react';
import { AuthContext } from './AuthContext';

export default function Settings({ repoCount, onBack, onResetDemo, onLogout }) {
  const { user } = useContext(AuthContext);
  const [resetting, setResetting] = useState(false);
  const [status, setStatus] = useState(null);
  const isDemo = user?.username === 'demo';

  const handleReset = async () => {
    try {
      setResetting(true);
      setStatus(null);
      await onResetDemo();
      setStatus({ type: 'success', text: 'Demo workspace restored to default sample repositories.' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message || 'Failed to reset demo workspace.' });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <div className="topbar-group">
          <button type="button" onClick={onBack} className="btn btn-ghost">
            <ArrowLeft size={13} />
            Repositories
          </button>
          <span style={{ color: 'var(--text-muted)' }}>/</span>
          <SettingsIcon size={14} color="var(--accent-primary)" />
          <span style={{ fontWeight: 600 }}>Settings</span>
        </div>
      </div>

      <div className="pane-scroll" style={{ padding: '24px' }}>
        <div style={{ maxWidth: '640px', border: '1px solid var(--border-hairline)', borderRadius: '6px', overflow: 'hidden', backgroundColor: 'var(--bg-surface)' }}>
          <div className="pane-header">Workspace Account</div>
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px', borderBottom: '1px solid var(--border-hairline)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Username</span>
              <span className="mono" style={{ fontWeight: 600 }}>@{user?.username || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Email</span>
              <span className="mono">{user?.email || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Repositories</span>
              <span className="mono">{repoCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Storage Engine</span>
              <span className="mono">Cloudflare D1 (750 KB chunked • 15 MB max)</span>
            </div>
          </div>

          {isDemo && (
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-hairline)' }}>
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Demo Workspace Reset</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '12px' }}>
                Restore <code>mini-git-engine</code> and <code>cloud-notes-api</code> with default branches, merges, and commit history.
              </div>
              {status && (
                <div className={status.type === 'error' ? 'banner-error' : 'banner-success'} style={{ marginBottom: '10px', borderRadius: '5px', border: '1px solid currentColor' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {status.type === 'error' ? <AlertCircle size={14} /> : <CheckCircle2 size={14} />}
                    {status.text}
                  </span>
                </div>
              )}
              <button type="button" onClick={handleReset} disabled={resetting} className="btn">
                <RotateCcw size={13} />
                {resetting ? 'Resetting...' : 'Reset Demo Data'}
              </button>
            </div>
          )}

          <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>End active session</span>
            <button type="button" onClick={onLogout} className="btn btn-danger">
              <LogOut size={13} />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
