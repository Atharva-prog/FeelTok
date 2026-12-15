import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Brand } from '../components/Brand.jsx';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';

export function AuthPage({ mode = 'login' }) {
  const isSignup = mode === 'signup';
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState(() => searchParams.get('invite') || '');
  const [inviteConfig, setInviteConfig] = useState({ inviteOnly: false, canBootstrapAdmin: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSignup) return;
    api
      .getInviteConfig()
      .then((res) => setInviteConfig(res))
      .catch(() => {});
  }, [isSignup]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = isSignup
        ? await api.register({ email, password, handle, displayName, inviteCode })
        : await api.login({ email, password });

      useAuthStore.getState().setAuth({
        user: res.user,
        accessToken: res.accessToken
      });

      if (isSignup || (res.user?.interests || []).length < 3) {
        navigate('/onboarding');
      } else if (res.user?.role === 'admin' || res.user?.role === 'super_admin') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_URL || '';

  return (
    <div className="auth-shell"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div className="glass-card auth-card" style={{ width: '100%', maxWidth: 440 }}>
        <Brand />
        <div className="auth-heading"><span className="section-kicker">FIND YOUR WAVELENGTH</span><h1>{isSignup ? 'Share how you feel.' : 'Welcome back.'}</h1></div>
        <p className="muted" style={{ marginTop: 0 }}>
          {isSignup
            ? 'Share your mood, follow your vibe tribe, and chat privately.'
            : 'Welcome back. Tune in to today’s vibes.'}
        </p>

        {error && (
          <div className="error-banner" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            className="input-field"
            type="email"
            aria-label="Email address"
            autoComplete={'email'}
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {isSignup && (
            <>
              <input
                className="input-field"
                type="text"
                aria-label="Handle" placeholder="Handle (e.g. maya_glow)"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                required
              />
              <input
                className="input-field"
                type="text"
                aria-label="Display name" placeholder="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
              <input
                className="input-field"
                type="text"
                aria-label="Invite code"
                placeholder={
                  inviteConfig.canBootstrapAdmin
                    ? 'First user bootstraps Admin (invite optional)'
                    : inviteConfig.inviteOnly
                      ? 'Invite code (required, e.g. FEELTOK-WELCOME-1)'
                      : 'Invite code (optional)'
                }
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required={inviteConfig.inviteOnly && !inviteConfig.canBootstrapAdmin}
              />
            </>
          )}
          <input
            className="input-field"
            type="password"
            aria-label="Password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div style={{ margin: '14px 0', textAlign: 'center' }} className="muted">
          or
        </div>

        <a
          href={`${apiBase}/api/auth/google`}
          className="btn-ghost"
          style={{ width: '100%' }}
        >
          Continue with Google
        </a>

        <p className="muted" style={{ marginTop: 18, textAlign: 'center', fontSize: '0.9rem' }}>
          {isSignup ? 'Already have an account?' : 'New to FeelTok?'}{' '}
          <Link to={isSignup ? '/login' : '/signup'} style={{ color: 'var(--gold)', fontWeight: 600 }}>
            {isSignup ? 'Sign in' : 'Sign up'}
          </Link>
        </p>
      </div>
    </div>
  );
}
