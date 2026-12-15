import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import { api } from '../api/http.js';
import { PostCard } from '../components/PostCard.jsx';
import { ReportSheet } from '../components/ReportSheet.jsx';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const type = ['people', 'hashtags', 'vibes'].includes(searchParams.get('type')) ? searchParams.get('type') : 'people';
  const [reportTarget, setReportTarget] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setResults([]);
    api
      .search({ q, type })
      .then((res) => {
        if (!cancelled) setResults(res.items || []);
      })
      .catch(() => {
        if (!cancelled) setError('Search failed. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [q, type, attempt]);

  const changeTab = (nextType) => {
    setSearchParams({ type: nextType, q });
  };

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SearchIcon size={20} color="#087D60" />
          <input
            className="input-field"
            value={q}
            onChange={(e) => {
              setSearchParams({ type, q: e.target.value });
            }}
            placeholder={`Search ${type}...`}
            aria-label="Search query"
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {['people', 'hashtags', 'vibes'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`btn-ghost chip ${type === tab ? 'active' : ''}`}
              onClick={() => changeTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="glass-card">
          <p className="muted" style={{ margin: 0 }}>Searching...</p>
        </div>
      )}

      {error && <div className="error-banner" role="alert">{error} <button type="button" className="btn-ghost" onClick={() => setAttempt(n => n + 1)}>Retry</button></div>}
      {!loading && !error && results.length === 0 && (
        <div className="glass-card">
          <p className="muted" style={{ margin: 0 }}>No matching {type} found.</p>
        </div>
      )}

      {type === 'people'
        ? results.map((person) => (
            <Link
              key={person.userId}
              to={`/u/${person.handle}`}
              className="glass-card"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="avatar-ring">
                  {person.avatarUrl ? (
                    <img src={person.avatarUrl} alt={person.displayName} />
                  ) : (
                    person.displayName?.[0]?.toUpperCase()
                  )}
                </div>
                <div>
                  <div style={{ fontWeight: 700 }}>{person.displayName}</div>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>
                    @{person.handle} · {person.followersCount} followers
                  </div>
                </div>
              </div>
              <span className="vibe-badge">{person.currentVibe}</span>
            </Link>
          ))
        : results.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onUpdated={(u) => setResults((prev) => prev.map((p) => (p.id === u.id ? u : p)))}
              onReport={setReportTarget}
              onDeleted={(id) => setResults((prev) => prev.filter((p) => p.id !== id))}
            />
          ))}
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
    </>
  );
}
