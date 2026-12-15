import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HI_SIX, VIBES } from '@feeltok/shared/constants';
import { useAuthStore } from '../store/authStore.js';
import { MoodIcon } from '../components/MoodIcon.jsx';
import { api } from '../api/http.js';
import { PostCard } from '../components/PostCard.jsx';
import { ReportSheet } from '../components/ReportSheet.jsx';

export function FeedPage() {
  const user = useAuthStore(s => s.user);
  const currentVibe = VIBES.find(v => v.id === user?.profile?.currentVibe);
  const firstName = user?.profile?.displayName?.trim().split(/\s+/)[0] || 'there';
  const [filter, setFilter] = useState('all');
  const [vibe, setVibe] = useState('');
  const [emotion, setEmotion] = useState('');
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  const loadFeed = useCallback(async (cursor = null) => {
    setLoading(true);
    setError('');
    try {
      const params = { filter };
      if (vibe) params.vibe = vibe;
      if (emotion) params.emotion = emotion;
      if (cursor) params.cursor = cursor;
      const res = await api.getFeed(params);
      setPosts((prev) => (cursor ? [...prev, ...(res.items || [])] : res.items || []));
      setNextCursor(res.nextCursor || null);
      setHasMore(Boolean(res.hasMore));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load feed right now.');
    } finally {
      setLoading(false);
    }
  }, [filter, vibe, emotion]);

  useEffect(() => {
    loadFeed(null);
  }, [loadFeed]);

  return (
    <>
      <section className="feed-intro">
        <div><span className="section-kicker">YOUR SPACE</span><h1>Hey, {firstName}!</h1><div className="feed-vibe muted">Your vibe today: <strong>{currentVibe?.label || 'Not set'}</strong>{currentVibe && <MoodIcon vibe={currentVibe.id}/>}</div></div>
        <Link to={`/u/${user?.profile?.handle || 'me'}`} className="avatar-ring feed-avatar" aria-label="Your profile">{user?.profile?.avatarUrl ? <img src={user.profile.avatarUrl} alt=""/> : firstName[0]?.toUpperCase()}</Link>
      </section>
      <div className="glass-card feed-filter-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="feed-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              aria-pressed={filter === 'all'} className={`btn-ghost chip ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              For You
            </button>
            <button
              type="button"
              aria-pressed={filter === 'following'} className={`btn-ghost chip ${filter === 'following' ? 'active' : ''}`}
              onClick={() => setFilter('following')}
            >
              Following
            </button>
          </div>
          <Link to="/create" className="btn-gold">
            + Vibe Post
          </Link>
        </div>

        <div className="filter-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
          <button
            type="button"
            className={`btn-ghost chip ${vibe === '' ? 'active' : ''}`}
            style={{ minHeight: 36, padding: '4px 12px' }}
            onClick={() => setVibe('')}
          >
            All Vibes
          </button>
          {VIBES.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={vibe === v.id} className={`btn-ghost chip ${vibe === v.id ? 'active' : ''}`}
              style={{ minHeight: 36, padding: '4px 12px', whiteSpace: 'nowrap' }}
              onClick={() => setVibe(v.id)}
            >
              <MoodIcon vibe={v.id} size={16}/> {v.label}
            </button>
          ))}
        </div>

        <div className="filter-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
          <button
            type="button"
            className={`btn-ghost chip ${emotion === '' ? 'active' : ''}`}
            style={{ minHeight: 36, padding: '4px 12px', whiteSpace: 'nowrap' }}
            onClick={() => setEmotion('')}
          >
            All Hi Six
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

      {error && (
        <div className="error-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button type="button" className="btn-ghost" onClick={() => loadFeed(null)}>
            Retry
          </button>
        </div>
      )}

      {loading && posts.length === 0 && (
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <p className="muted">Loading your vibe stream...</p>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <h3 style={{ marginTop: 0, color: 'var(--gold)' }}>No vibes here yet</h3>
          <p className="muted">Try another mood filter, follow creators, or share the first vibe!</p>
          <Link to="/create" className="btn-primary">
            Create First Post
          </Link>
        </div>
      )}

      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onUpdated={(updated) =>
            setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
          }
          onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
          onReport={setReportTarget}
        />
      ))}

      {hasMore && (
        <button
          type="button"
          className="btn-ghost"
          onClick={() => loadFeed(nextCursor)}
          disabled={loading}
        >
          {loading ? 'Loading more...' : 'Load More Vibes'}
        </button>
      )}

      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
    </>
  );
}
