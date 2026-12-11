import { useState, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { API_BASE } from './api';

export default function Signup({ onSwitchToLogin }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      setLoading(true);
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signup failed');
      
      login(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gh-card fade-in" style={{ maxWidth: '400px', margin: '64px auto', padding: '24px' }}>
      <h2 style={{ marginBottom: '16px' }}>Signup for Mini-Git</h2>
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
          type="email" 
          className="form-control"
          placeholder="Email" 
          value={email} 
          onChange={e => setEmail(e.target.value)} 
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
          {loading ? 'Creating account...' : 'Sign Up'}
        </button>
      </form>
      <p className="text-small" style={{ marginTop: '16px', marginBottom: 0 }}>
        Already have an account? <button type="button" onClick={onSwitchToLogin} style={{ background: 'none', border: 'none', color: '#0969da', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Login</button>
      </p>
    </div>
  );
}
