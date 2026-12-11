import { useState, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';

export default function Login({ onSwitchToSignup }) {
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
        body: JSON.stringify({ username, password })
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
    <div className="gh-card fade-in" style={{ maxWidth: '400px', margin: '64px auto', padding: '24px' }}>
      <h2 style={{ marginBottom: '16px' }}>Login to Mini-Git</h2>
      {error && <p style={{ color: 'var(--gh-btn-danger-bg)', fontSize: '14px' }}>{error}</p>}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <input 
          type="text" 
          className="form-control"
          placeholder="Username" 
          value={username} 
          onChange={e => setUsername(e.target.value)} 
          required 
        />
        <input 
          type="password" 
          className="form-control"
          placeholder="Password" 
          value={password} 
          onChange={e => setPassword(e.target.value)} 
          required 
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Signing in...' : 'Login'}
        </button>
      </form>

      <div style={{ margin: '16px 0', borderTop: '1px solid var(--gh-border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <button
          type="button"
          onClick={handleDemoLogin}
          className="btn btn-outline"
          disabled={loading}
          style={{ width: '100%' }}
        >
          {loading ? 'Loading Demo...' : 'Try 1-Click Demo Account'}
        </button>
        <span className="text-small text-muted" style={{ textAlign: 'center' }}>
          Instant access with pre-loaded repos, commit graph, and diffs
        </span>
      </div>

      <p className="text-small" style={{ marginTop: '12px', marginBottom: 0 }}>
        Don't have an account? <button type="button" onClick={onSwitchToSignup} style={{ background: 'none', border: 'none', color: '#0969da', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Sign up</button>
      </p>
    </div>
  );
}
