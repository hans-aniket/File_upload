import { useState, useContext } from 'react';
import { ArrowLeft, RotateCcw, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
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
    <div className="pane-scroll">
      <div className="geist-container" style={{ maxWidth: '660px' }}>
        <div style={{ marginBottom: '16px' }}>
          <button type="button" onClick={onBack} className="btn btn-ghost" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={13} />
            Back to Repositories
          </button>
        </div>

        <h1 style={{ margin: '0 0 6px 0', fontSize: '20px', fontWeight: 600 }}>Settings</h1>
        <p style={{ margin: '0 0 22px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Account details, Cloudflare D1 limits, and workspace controls.
        </p>

        <div className="geist-list">
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Username</span>
            <span className="mono" style={{ fontWeight: 600 }}>@{user?.username || '—'}</span>
          </div>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Email</span>
            <span className="mono">{user?.email || '—'}</span>
          </div>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Repositories</span>
            <span className="mono">{repoCount}</span>
          </div>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Storage Engine</span>
            <span className="mono">Cloudflare D1 (750 KB chunked • 15 MB max)</span>
          </div>

          {isDemo && (
            <div style={{ padding: '16px 18px', borderBottom: '1px solid var(--border-hairline)' }}>
              <div style={{ fontWeight: 600, marginBottom: '4px' }}>Demo Workspace</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginBottom: '12px' }}>
                Restore <code>mini-git-engine</code> and <code>cloud-notes-api</code> with default branches and commit history.
              </div>
              {status && (
                <div className={status.type === 'error' ? 'banner-error' : 'banner-success'} style={{ marginBottom: '10px', borderRadius: '6px', border: '1px solid currentColor' }}>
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

          <div style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '12.5px' }}>Sign out of this session</span>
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
