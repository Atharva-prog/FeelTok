import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Share2, Sparkles } from 'lucide-react';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

export function StoriesPage() {
  const [emotion, setEmotion] = useState('');
  const [dailyStory, setDailyStory] = useState(null);
  const [stories, setStories] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [activeStory, setActiveStory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStories = useCallback(
    async (cursor = null) => {
      setLoading(true);
      setError('');
      try {
        const params = {};
        if (emotion) params.emotion = emotion;
        if (cursor) params.cursor = cursor;
        const [storiesRes, dailyRes] = await Promise.all([
          api.getStories(params),
          cursor ? Promise.resolve(null) : api.getDailyStory()
        ]);
        setStories((prev) =>
          cursor ? [...prev, ...(storiesRes.items || [])] : storiesRes.items || []
        );
        setNextCursor(storiesRes.nextCursor || null);
        setHasMore(Boolean(storiesRes.hasMore));
        if (dailyRes) setDailyStory(dailyRes.story || null);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load curated stories');
      } finally {
        setLoading(false);
      }
    },
    [emotion]
  );

  useEffect(() => {
    loadStories(null);
  }, [loadStories]);

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BookOpen size={20} color="#FACC15" />
          <h2 style={{ margin: 0, color: 'var(--gold)' }}>Curated Hi Six Stories</h2>
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
          <button
            type="button"
            className={`btn-ghost chip ${emotion === '' ? 'active' : ''}`}
            style={{ minHeight: 36, padding: '4px 12px', whiteSpace: 'nowrap' }}
            onClick={() => setEmotion('')}
          >
            All Stories
          </button>
          {HI_SIX.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`btn-ghost chip ${emotion === h.id ? 'active' : ''}`}
              style={{ minHeight: 36, padding: '4px 12px', whiteSpace: 'nowrap' }}
              onClick={() => setEmotion(h.id)}
            >
              {h.emoji} {h.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {dailyStory && (
        <div
          className="glass-card"
          style={{
            borderColor: 'rgba(250, 204, 21, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="vibe-badge">
              <Sparkles size={13} /> Daily Featured Story
            </span>
            <span className="vibe-badge">
              {HI_SIX_MAP[dailyStory.emotion]?.emoji} {HI_SIX_MAP[dailyStory.emotion]?.label}
            </span>
          </div>
          <h3 style={{ margin: 0, color: 'var(--gold)' }}>{dailyStory.title}</h3>
          <p style={{ margin: 0, lineHeight: 1.5 }}>{dailyStory.body.slice(0, 180)}...</p>
          <button
            type="button"
            className="btn-gold"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setActiveStory(dailyStory)}
          >
            Read Daily Story
          </button>
        </div>
      )}

      {activeStory && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="vibe-badge">
              {HI_SIX_MAP[activeStory.emotion]?.emoji} {HI_SIX_MAP[activeStory.emotion]?.label}
            </span>
            <button type="button" className="btn-ghost" onClick={() => setActiveStory(null)}>
              Close Reader
            </button>
          </div>
          <h2 style={{ margin: 0, color: 'var(--gold)' }}>{activeStory.title}</h2>
          {activeStory.coverUrl && (
            <img
              src={activeStory.coverUrl}
              alt={activeStory.title}
              style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 14 }}
            />
          )}
          <p style={{ margin: 0, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{activeStory.body}</p>
        </div>
      )}

      {loading && stories.length === 0 ? (
        <div className="glass-card">
          <p className="muted" style={{ margin: 0 }}>Loading curated stories...</p>
        </div>
      ) : stories.length === 0 ? (
        <div className="glass-card">
          <p className="muted" style={{ margin: 0 }}>No stories published for this emotion yet.</p>
        </div>
      ) : (
        stories.map((s) => {
          const meta = HI_SIX_MAP[s.emotion];
          return (
            <article key={s.id} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="vibe-badge" style={{ borderColor: meta?.color }}>
                  {meta?.emoji} {meta?.label || s.emotion}
                </span>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {s.publishedAt ? new Date(s.publishedAt).toLocaleDateString() : ''}
                </span>
              </div>
              <h3 style={{ margin: 0 }}>{s.title}</h3>
              <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>
                {s.body.length > 160 ? `${s.body.slice(0, 160)}...` : s.body}
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ minHeight: 38 }}
                  onClick={() => setActiveStory(s)}
                >
                  Read Story
                </button>
                <Link to={`/share/story/${s.id}`} className="btn-ghost" style={{ minHeight: 38 }}>
                  <Share2 size={14} /> Spread Smile
                </Link>
              </div>
            </article>
          );
        })
      )}

      {hasMore && (
        <button
          type="button"
          className="btn-ghost"
          onClick={() => loadStories(nextCursor)}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Load More Stories'}
        </button>
      )}
    </>
  );
}
