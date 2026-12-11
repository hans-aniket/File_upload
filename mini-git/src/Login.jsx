import { useState, useContext } from 'react';
import { GitBranch, Play, LogIn, Sun, Moon, AlertCircle } from 'lucide-react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';

export default function Login({ onSwitchToSignup, theme, onToggleTheme }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      setLoading(true);
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      login(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await fetch(`${API_BASE}/auth/demo`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Demo login failed');
      login(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="launcher-page">
      <div className="launcher-box">
        <div className="launcher-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GitBranch size={16} color="var(--accent-primary)" />
            <span className="mono" style={{ fontWeight: 700, fontSize: '13px', letterSpacing: '0.03em' }}>
              MINI-GIT
            </span>
            <span className="pill mono" style={{ fontSize: '10px' }}>EDGE</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn btn-ghost"
            style={{ width: '28px', padding: 0 }}
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>

        <div className="launcher-body">
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>
              Open Workspace
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Launch pre-seeded demo repos or authenticate below.
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="btn btn-primary btn-lg"
            disabled={loading}
            style={{ width: '100%' }}
          >
            <Play size={13} />
            {loading ? 'Opening Workspace...' : 'Open Demo Workspace'}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-hairline)' }} />
            <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>OR</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-hairline)' }} />
          </div>

          {error && (
            <div className="banner-error" style={{ borderRadius: '5px', marginBottom: '12px', border: '1px solid var(--danger-border)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertCircle size={14} />
                {error}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="text"
              className="input mono"
              placeholder="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              type="password"
              className="input mono"
              placeholder="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-lg" disabled={loading} style={{ width: '100%', marginTop: '2px' }}>
              <LogIn size={13} />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>No account yet?</span>
            <button
              type="button"
              onClick={onSwitchToSignup}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent-primary)',
                cursor: 'pointer',
                padding: 0,
                fontWeight: 600,
                fontSize: '12px',
              }}
            >
              Register →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
