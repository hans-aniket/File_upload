import { useState, useContext } from 'react';
import { ArrowRight, Sun, Moon, AlertCircle } from 'lucide-react';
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
            <span
              style={{
                width: '12px',
                height: '12px',
                backgroundColor: 'var(--signal)',
                border: '1px solid var(--border-grid)',
                display: 'inline-block',
              }}
            />
            <span className="mono" style={{ fontWeight: 700, fontSize: '12.5px', letterSpacing: '0.08em' }}>
              MINI-GIT // SYS.AUTH
            </span>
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
          <div style={{ marginBottom: '18px' }}>
            <h2 style={{ margin: '0 0 4px 0', fontSize: '17px', fontWeight: 600 }}>
              Sign in to workspace
            </h2>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Open the pre-seeded demo or use your credentials.
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="btn btn-primary btn-lg"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'space-between', padding: '0 14px' }}
          >
            <span>{loading ? 'Opening Demo...' : 'Continue with Demo Account'}</span>
            <ArrowRight size={14} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '18px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-hairline)' }} />
            <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>OR</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-hairline)' }} />
          </div>

          {error && (
            <div className="banner-error" style={{ borderRadius: '2px', marginBottom: '12px', border: '1px solid var(--danger-fg)' }}>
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
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              type="password"
              className="input mono"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-lg" disabled={loading} style={{ width: '100%', marginTop: '2px' }}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--border-hairline)', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Need an account?</span>
            <button
              type="button"
              onClick={onSwitchToSignup}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                padding: 0,
                fontWeight: 600,
                fontSize: '12px',
              }}
            >
              Sign up →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
