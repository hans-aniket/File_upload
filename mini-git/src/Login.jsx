import { useState, useContext } from 'react';
import { Sparkles, LogIn, Sun, Moon, AlertCircle } from 'lucide-react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';
import AuthHero from './AuthHero';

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
    <div className="auth-page fade-in">
      <div className="auth-shell">
        <AuthHero />

        <div className="auth-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <h2 style={{ margin: '0 0 4px 0', fontSize: '22px' }}>Welcome back</h2>
              <p className="text-muted text-small" style={{ margin: 0 }}>
                Explore immediately or sign in to your account
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="btn btn-outline btn-sm"
              title="Toggle light/dark theme"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="btn btn-primary"
            disabled={loading}
            style={{ width: '100%', padding: '10px 16px', fontSize: '14px', fontWeight: 600 }}
          >
            <Sparkles size={16} />
            {loading ? 'Launching Demo Workspace...' : 'Try 1-Click Demo Account'}
          </button>
          <span className="text-small text-muted" style={{ textAlign: 'center', marginTop: '6px', display: 'block' }}>
            Pre-loaded with branching DAG, diffs &amp; churn heatmap
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '20px 0' }}>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-default)' }} />
            <span className="text-small text-muted">or sign in</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--border-default)' }} />
          </div>

          {error && (
            <div className="alert-error">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label className="text-small text-muted" style={{ display: 'block', marginBottom: '4px', fontWeight: 500 }}>
                Username
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="text-small text-muted" style={{ display: 'block', marginBottom: '4px', fontWeight: 500 }}>
                Password
              </label>
              <input
                type="password"
                className="form-control"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-outline" disabled={loading} style={{ marginTop: '4px', padding: '9px 16px' }}>
              <LogIn size={15} />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="text-small text-muted" style={{ marginTop: '20px', marginBottom: 0, textAlign: 'center' }}>
            New to Mini-Git?{' '}
            <button
              type="button"
              onClick={onSwitchToSignup}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent-primary)',
                cursor: 'pointer',
                fontWeight: 600,
                padding: 0,
              }}
            >
              Create an account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
