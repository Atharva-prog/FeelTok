import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HI_SIX, RELATIONSHIP_ROLES, VIBES } from '@feeltok/shared/constants';
import { Brand } from '../components/Brand.jsx';
import { MoodIcon } from '../components/MoodIcon.jsx';
import { Check } from 'lucide-react';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';

export function OnboardingPage() {
  const user = useAuthStore((s) => s.user);
  const [step, setStep] = useState(1);
  const [relationshipRole, setRelationshipRole] = useState(
    user?.profile?.relationshipRole || 'Friend'
  );
  const [heroEmotion, setHeroEmotion] = useState(user?.profile?.heroEmotion || 'gratitude');
  const [story, setStory] = useState(user?.profile?.story || '');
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
      await api.updateMe({
        currentVibe,
        relationshipRole,
        heroEmotion,
        story: story.trim()
      });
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
    <div className="onboarding-shell">
      <div className="onboarding-brand"><Brand /></div>
      <div className="glass-card onboarding-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="onboarding-progress" aria-label={`Step ${step} of 3`}>
          {[1,2,3].map(n => <span key={n} className={n <= step ? 'complete' : ''}/>)}
        </div>
        <header className="onboarding-heading">
          <span className="section-kicker">Your FeelTok Story · Step {step} of 3</span>
          <h1>{step === 1 ? 'Make FeelTok yours.' : step === 2 ? 'How are you feeling today?' : 'Find your wavelength.'}</h1>
          <p className="muted">{step === 1 ? 'Choose how you show up for others and your hero emotion.' : step === 2 ? 'Tell your story and choose the vibe that matches your mood.' : 'Choose at least three vibes to personalise your feed.'}</p>
        </header>

        {error && <div className="error-banner">{error}</div>}

        {step === 1 && (
          <>
            <div>
              <h3 style={{ margin: '0 0 10px' }}>1. Who are you showing up as?</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RELATIONSHIP_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={relationshipRole === role} className={`btn-ghost chip ${relationshipRole === role ? 'active' : ''}`}
                    onClick={() => setRelationshipRole(role)}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 style={{ margin: '0 0 10px' }}>2. Pick your Hero Hi Six Emotion</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {HI_SIX.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={heroEmotion === h.id} className={`btn-ghost chip ${heroEmotion === h.id ? 'active' : ''}`}
                    onClick={() => setHeroEmotion(h.id)}
                  >
                    <span>{h.emoji}</span>
                    <span>{h.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="btn-gold" onClick={() => setStep(2)}>
              Next: Write My Story
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h3 style={{ margin: '0 0 10px' }}>3. Write your short &quot;My Story&quot;</h3>
              <textarea
                className="input-field"
                aria-label="My Story"
                rows={3}
                maxLength={500}
                placeholder="One line about who you appreciate and the kindness you want to share..."
                value={story}
                onChange={(e) => setStory(e.target.value)}
              />
            </div>

            <div>
              <h3 style={{ margin: '0 0 10px' }}>4. Your Current Vibe</h3>
              <div className="mood-grid">
                {VIBES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={currentVibe === v.id} className={`btn-ghost chip mood-tile ${currentVibe === v.id ? 'active' : ''}`}
                    onClick={() => setCurrentVibe(v.id)}
                  >
                    <MoodIcon vibe={v.id} size={26}/>
                    <span>{v.label}</span>
                    <Check className="mood-check" size={15} aria-hidden="true"/>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-ghost" onClick={() => setStep(1)}>
                Back
              </button>
              <button type="button" className="btn-gold" style={{ flex: 1 }} onClick={() => setStep(3)}>
                Next: Pick Feed Vibes
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <h3 style={{ margin: '0 0 10px' }}>
                5. Choose at least 3 Feed Vibes ({selected.length}/3+)
              </h3>
              <div className="mood-grid">
                {VIBES.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={selected.includes(v.id)} className={`btn-ghost chip mood-tile ${selected.includes(v.id) ? 'active' : ''}`}
                    onClick={() => toggleVibe(v.id)}
                  >
                    <MoodIcon vibe={v.id} size={26}/>
                    <span>{v.label}</span>
                    <Check className="mood-check" size={15} aria-hidden="true"/>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-ghost" onClick={() => setStep(2)}>
                Back
              </button>
              <button
                type="button"
                className="btn-gold"
                style={{ flex: 1 }}
                onClick={handleComplete}
                disabled={busy || selected.length < 3}
              >
                {busy ? 'Setting up your feed...' : 'Feed Ready — Enter FeelTok'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
