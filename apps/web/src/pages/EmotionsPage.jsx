import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HeartHandshake, Sparkles } from 'lucide-react';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

export function EmotionsPage() {
  const [searchParams] = useSearchParams();
  const initialRecipientId = searchParams.get('recipientId') || '';
  const initialRecipientHandle = searchParams.get('handle') || '';

  const [emotion, setEmotion] = useState('gratitude');
  const [recipientId, setRecipientId] = useState(initialRecipientId);
  const [recipientLabel, setRecipientLabel] = useState(
    initialRecipientHandle ? `@${initialRecipientHandle}` : ''
  );
  const [peopleQuery, setPeopleQuery] = useState('');
  const [peopleResults, setPeopleResults] = useState([]);
  const [message, setMessage] = useState('');
  const [indexData, setIndexData] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [idxRes, actRes] = await Promise.all([
        api.getMyEmotionIndex(),
        api.getFeelActivities()
      ]);
      setIndexData(idxRes.index);
      setActivities(actRes.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load Emotions Index');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!peopleQuery.trim()) {
      setPeopleResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .search({ q: peopleQuery.trim(), type: 'people' })
        .then((res) => setPeopleResults(res.items || []))
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [peopleQuery]);

  const handleSendFeel = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.sendFeel({
        emotion,
        recipientId: recipientId || null,
        message: message.trim()
      });
      setMessage('');
      setSuccess(`Sent ${HI_SIX_MAP[emotion]?.label || emotion} Feel!`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send Feel');
    } finally {
      setBusy(false);
    }
  };

  const daily = indexData?.trends?.days7?.daily || [];
  const maxDailyPoints = Math.max(...daily.map((d) => d.points), 1);
  const maxBreakdown = Math.max(...(indexData?.breakdown || []).map((b) => b.total), 1);

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <HeartHandshake size={22} color="#FACC15" />
          <h2 style={{ margin: 0, color: 'var(--gold)' }}>Send a Feel (Hi Six)</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Share Love, Gratitude, Apology, Appreciation, Mindfulness, or Thank You to lift someone up.
        </p>

        {error && <div className="error-banner">{error}</div>}
        {success && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(52, 211, 153, 0.16)',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              color: '#34D399'
            }}
          >
            {success}
          </div>
        )}

        <form onSubmit={handleSendFeel} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {HI_SIX.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn-ghost chip ${emotion === h.id ? 'active' : ''}`}
                style={{ minHeight: 40, padding: '6px 12px' }}
                onClick={() => setEmotion(h.id)}
              >
                <span>{h.emoji}</span>
                <span>{h.label}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="feel-recipient" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Recipient (optional — leave empty for a personal Mindfulness check-in)
            </label>
            {recipientId ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="vibe-badge">{recipientLabel || 'Selected User'}</span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 34, padding: '4px 10px' }}
                  onClick={() => {
                    setRecipientId('');
                    setRecipientLabel('');
                  }}
                >
                  Clear
                </button>
              </div>
            ) : (
              <>
                <input
                  id="feel-recipient"
                  className="input-field"
                  placeholder="Search a person by @handle or name..."
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                />
                {peopleResults.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {peopleResults.slice(0, 6).map((p) => (
                      <button
                        key={p.userId}
                        type="button"
                        className="btn-ghost"
                        style={{ minHeight: 36, padding: '4px 10px' }}
                        onClick={() => {
                          setRecipientId(p.userId);
                          setRecipientLabel(`@${p.handle}`);
                          setPeopleQuery('');
                          setPeopleResults([]);
                        }}
                      >
                        {p.displayName} (@{p.handle})
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <textarea
            className="input-field"
            rows={2}
            maxLength={500}
            placeholder="Write an appreciative note, thank you, or mindfulness reflection..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <button type="submit" className="btn-gold" disabled={busy}>
            <Sparkles size={16} />
            <span>{busy ? 'Sending Feel...' : 'Send Feel'}</span>
          </button>
        </form>
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Emotions Index Dashboard</h3>
        {loading && !indexData ? (
          <p className="muted" style={{ margin: 0 }}>Computing your Emotions Index...</p>
        ) : indexData ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
              {[
                ['Total Index', indexData.score],
                ['7-Day Score', indexData.trends?.days7?.score || 0],
                ['30-Day Score', indexData.trends?.days30?.score || 0],
                ['Activities', indexData.totalActivities]
              ].map(([label, val]) => (
                <div
                  key={label}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'rgba(11, 4, 24, 0.5)',
                    border: '1px solid var(--card-border)',
                    textAlign: 'center'
                  }}
                >
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--gold)' }}>{val}</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>{label}</div>
                </div>
              ))}
            </div>

            <div>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>7-Day Trend</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  gap: 8,
                  alignItems: 'end',
                  height: 110,
                  padding: '10px 8px',
                  borderRadius: 14,
                  background: 'rgba(11, 4, 24, 0.45)'
                }}
              >
                {daily.map((d) => {
                  const pct = Math.max(8, Math.round((d.points / maxDailyPoints) * 100));
                  return (
                    <div
                      key={d.date}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 }}
                    >
                      <span style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>{d.points}</span>
                      <div
                        style={{
                          width: '70%',
                          height: `${pct}%`,
                          borderRadius: 8,
                          background: 'linear-gradient(180deg, var(--gold), var(--primary-start))'
                        }}
                      />
                      <span className="muted" style={{ fontSize: '0.68rem' }}>{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600 }}>Hi Six Breakdown</div>
              {indexData.breakdown.map((b) => (
                <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                    <span>
                      {b.emoji} {b.label}
                    </span>
                    <span className="muted">
                      Given {b.given} · Received {b.received} · {b.points} pts
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.08)',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      style={{
                        width: `${b.total > 0 ? Math.max(8, Math.round((b.total / maxBreakdown) * 100)) : 0}%`,
                        height: '100%',
                        background: b.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Recent Feel Activities</h3>
        {activities.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No emotion activities yet. Send your first Feel above!</p>
        ) : (
          activities.map((a) => {
            const meta = HI_SIX_MAP[a.emotion];
            return (
              <div
                key={a.id}
                style={{
                  padding: 10,
                  borderRadius: 12,
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <span>
                    <strong>@{a.sender?.profile?.handle || 'user'}</strong>
                    {a.recipient?.profile?.handle ? ` → @${a.recipient.profile.handle}` : ' (Mindfulness)'}
                  </span>
                  <span className="vibe-badge">
                    {meta?.emoji} {meta?.label || a.emotion}
                  </span>
                </div>
                {a.message && <p style={{ margin: 0, fontSize: '0.92rem' }}>{a.message}</p>}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
