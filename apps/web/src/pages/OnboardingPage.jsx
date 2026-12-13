import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { VIBES } from '@feeltok/shared/constants';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';

export function OnboardingPage() {
  const user = useAuthStore((s) => s.user);
  const [currentVibe, setCurrentVibe] = useState(user?.profile?.currentVibe || 'calm');
  const [selected, setSelected] = useState(user?.interests || []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const toggleVibe = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleComplete = async () => {
    if (selected.length < 3) {
      setError('Pick at least 3 vibes to personalize your feed.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.updateMe({ currentVibe });
      await api.saveInterests(selected);
      const me = await api.getMe();
      useAuthStore.getState().setUser(me);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save preferences');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: 16 }}>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <h1 style={{ margin: '0 0 6px', color: 'var(--gold)' }}>Mood Check-In</h1>
          <p className="muted" style={{ margin: 0 }}>
            How are you feeling right now, and which 3+ vibes do you want in your feed?
          </p>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div>
          <h3 style={{ margin: '0 0 10px' }}>1. Your Current Vibe</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`btn-ghost chip ${currentVibe === v.id ? 'active' : ''}`}
                onClick={() => setCurrentVibe(v.id)}
              >
                <span>{v.emoji}</span>
                <span>{v.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 style={{ margin: '0 0 10px' }}>
            2. Choose at least 3 Feed Vibes ({selected.length}/3+)
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`btn-ghost chip ${selected.includes(v.id) ? 'active' : ''}`}
                onClick={() => toggleVibe(v.id)}
              >
                <span>{v.emoji}</span>
                <span>{v.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="btn-gold" onClick={handleComplete} disabled={busy}>
          {busy ? 'Setting up your feed...' : 'Feed Ready — Enter FeelTok'}
        </button>
      </div>
    </div>
  );
}
