import React, { useState } from 'react';

export default function LoginPage({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLogin(password);
    } catch (err) {
      setError(err?.response?.data?.error || 'Gagal masuk. Periksa password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      {/* Decorative glow */}
      <div className="login-glow login-glow-top" aria-hidden="true" />
      <div className="login-glow login-glow-bottom" aria-hidden="true" />

      <form onSubmit={submit} className="login-card">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, marginBottom: 26 }}>
          <img
            src="/logo.png"
            alt="Dashboard IT"
            style={{
              width: 64, height: 64, borderRadius: 16, objectFit: 'cover',
              boxShadow: '0 8px 20px rgba(239,68,68,0.28)', marginBottom: 12,
            }}
          />
          <div style={{ fontWeight: 800, fontSize: 19, color: 'var(--text)' }}>Dashboard IT</div>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.14em', textAlign: 'center' }}>
            SYSTEM MONITORING & ASSET
          </div>
        </div>

        <label className="login-label" htmlFor="admin-password">Password Admin</label>
        <input
          id="admin-password"
          type="password"
          className="input login-input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Masukkan password admin"
          autoComplete="current-password"
          autoFocus
        />

        {error && (
          <div style={{ marginTop: 12, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.30)', color: 'var(--danger)', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
            {error}
          </div>
        )}

        <button type="submit" className="btn btn-primary login-submit" disabled={loading || !password}>
          {loading ? 'Memeriksa...' : 'Masuk'}
        </button>

        <div className="login-foot">Akses terbatas untuk tim IT internal</div>
      </form>
    </div>
  );
}
