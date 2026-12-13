import React, { useCallback, useEffect, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function CalendarPage() {
  const [period, setPeriod] = useState('weekly');
  const [block, setBlock] = useState(null);
  const [month, setMonth] = useState(getCurrentMonth);
  const [calendar, setCalendar] = useState({ month: getCurrentMonth(), days: [] });
  const [selectedDay, setSelectedDay] = useState(null);
  const [checkinEmotion, setCheckinEmotion] = useState('gratitude');
  const [checkinNote, setCheckinNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [blockRes, calRes] = await Promise.all([
        api.getEmotionsBlock(period),
        api.getCalendar(month)
      ]);
      setBlock(blockRes.block);
      setCalendar(calRes);
      if (calRes.days?.length) {
        const todayKey = new Date().toISOString().slice(0, 10);
        const match = calRes.days.find((d) => d.date === todayKey) || calRes.days[0];
        setSelectedDay((prev) => calRes.days.find((d) => d.date === prev?.date) || match);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load Happiness Calendar');
    }
  }, [period, month]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCheckin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.saveDailyCheckin({
        date: selectedDay?.date,
        emotion: checkinEmotion,
        note: checkinNote.trim()
      });
      setCheckinNote('');
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save daily check-in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error && <div className="error-banner">{error}</div>}

      {/* Emotions Block */}
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={20} color="#FACC15" />
            <h2 style={{ margin: 0, color: 'var(--gold)' }}>Emotions Block</h2>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn-ghost chip ${period === 'daily' ? 'active' : ''}`}
              style={{ minHeight: 36 }}
              onClick={() => setPeriod('daily')}
            >
              Daily
            </button>
            <button
              type="button"
              className={`btn-ghost chip ${period === 'weekly' ? 'active' : ''}`}
              style={{ minHeight: 36 }}
              onClick={() => setPeriod('weekly')}
            >
              Weekly
            </button>
          </div>
        </div>

        {block && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
              {[
                ['Given', block.totalGiven],
                ['Received', block.totalReceived],
                ['Day Streak', `${block.streak}d`]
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
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--gold)' }}>{val}</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>{label}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              {block.emotions.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    border: `1px solid ${item.color}55`,
                    background: 'rgba(11, 4, 24, 0.35)'
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    {item.emoji} {item.label}
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    Given {item.given} · Received {item.received}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Happiness Calendar */}
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarIcon size={20} color="#FACC15" />
            <h2 style={{ margin: 0, color: 'var(--gold)' }}>Happiness Calendar ({calendar.month})</h2>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn-ghost touch-target"
              aria-label="Previous month"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="btn-ghost touch-target"
              aria-label="Next month"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
          {calendar.days.map((d) => {
            const active = selectedDay?.date === d.date;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDay(d)}
                className="touch-target"
                style={{
                  minHeight: 54,
                  borderRadius: 12,
                  border: active ? '2px solid var(--gold)' : '1px solid var(--card-border)',
                  background: d.color ? `${d.color}33` : 'rgba(11, 4, 24, 0.4)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  padding: 4
                }}
              >
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{d.day}</span>
                <span style={{ fontSize: '0.95rem' }}>{d.emoji || '·'}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSaveCheckin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 600 }}>
            Daily Check-In for {selectedDay?.date || 'Today'}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {HI_SIX.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn-ghost chip ${checkinEmotion === h.id ? 'active' : ''}`}
                style={{ minHeight: 38, padding: '4px 10px' }}
                onClick={() => setCheckinEmotion(h.id)}
              >
                {h.emoji} {h.label}
              </button>
            ))}
          </div>
          <input
            className="input-field"
            placeholder="One line about what brought you joy or peace..."
            maxLength={300}
            value={checkinNote}
            onChange={(e) => setCheckinNote(e.target.value)}
          />
          <button type="submit" className="btn-gold" disabled={busy}>
            {busy ? 'Saving Check-In...' : 'Save Happiness Check-In'}
          </button>
        </form>

        {selectedDay && (
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              border: '1px solid var(--card-border)',
              background: 'rgba(11, 4, 24, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--gold)' }}>
              {selectedDay.date} Details
            </div>
            {selectedDay.checkin ? (
              <div>
                Check-in: {HI_SIX_MAP[selectedDay.checkin.emotion]?.emoji}{' '}
                {HI_SIX_MAP[selectedDay.checkin.emotion]?.label}
                {selectedDay.checkin.note ? ` — "${selectedDay.checkin.note}"` : ''}
              </div>
            ) : (
              <div className="muted">No check-in logged on this day.</div>
            )}
            {(selectedDay.activities || []).map((a) => (
              <div key={a.id} className="muted" style={{ fontSize: '0.86rem' }}>
                {HI_SIX_MAP[a.emotion]?.emoji} @{a.sender?.profile?.handle || 'user'}
                {a.recipient?.profile?.handle ? ` → @${a.recipient.profile.handle}` : ''}:{' '}
                {a.message || HI_SIX_MAP[a.emotion]?.label}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
