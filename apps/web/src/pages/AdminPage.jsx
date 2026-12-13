import React, { useCallback, useEffect, useState } from 'react';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

export function AdminPage() {
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [stories, setStories] = useState([]);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyBody, setStoryBody] = useState('');
  const [storyEmotion, setStoryEmotion] = useState('gratitude');
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setError('');
    try {
      const [statsRes, reportsRes, storiesRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminReports(),
        api.getAdminStories().catch(() => ({ items: [] }))
      ]);
      setStats(statsRes.stats);
      setAuditLogs(statsRes.recentAuditLogs || []);
      setReports(reportsRes.items || []);
      setStories(storiesRes.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Admin access required');
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAction = async (reportId, status, removeTarget = false) => {
    await api.updateAdminReport(reportId, { status, removeTarget });
    await loadAdminData();
  };

  const handleCreateStory = async (e) => {
    e.preventDefault();
    if (!storyTitle.trim() || !storyBody.trim()) return;
    await api.createStory({
      title: storyTitle.trim(),
      body: storyBody.trim(),
      emotion: storyEmotion,
      status: 'published'
    });
    setStoryTitle('');
    setStoryBody('');
    await loadAdminData();
  };

  const handleToggleStoryPublish = async (story) => {
    if (story.status === 'published') {
      await api.unpublishStory(story.id);
    } else {
      await api.publishStory(story.id);
    }
    await loadAdminData();
  };

  if (error) {
    return (
      <div className="glass-card">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  return (
    <>
      <div className="glass-card">
        <h2 style={{ margin: '0 0 14px', color: 'var(--gold)' }}>Admin Control Panel</h2>
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
            {[
              ['Users', stats.users],
              ['Posts', stats.posts],
              ['Pending Reports', stats.pendingReports],
              ['Messages', stats.messages]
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
                <div className="muted" style={{ fontSize: '0.8rem' }}>{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Reports Queue</h3>
        {reports.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No reports found.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reports.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span>
                    <strong>{r.targetType.toUpperCase()}</strong> ({r.targetId.slice(0, 8)}...) · by @
                    {r.reporter?.profile?.handle || 'user'}
                  </span>
                  <span className="vibe-badge">{r.status}</span>
                </div>
                <p style={{ margin: 0 }}>{r.reason}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'reviewed', false)}
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'dismissed', false)}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'removed', true)}
                  >
                    Remove Content
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Curated Hi Six Stories</h3>
        <form onSubmit={handleCreateStory} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            className="input-field"
            placeholder="Story title"
            value={storyTitle}
            onChange={(e) => setStoryTitle(e.target.value)}
            required
          />
          <select
            className="input-field"
            value={storyEmotion}
            onChange={(e) => setStoryEmotion(e.target.value)}
          >
            {HI_SIX.map((h) => (
              <option key={h.id} value={h.id} style={{ background: '#1A0B3A' }}>
                {h.emoji} {h.label}
              </option>
            ))}
          </select>
          <textarea
            className="input-field"
            rows={2}
            placeholder="Curated story body (min 10 chars)"
            value={storyBody}
            onChange={(e) => setStoryBody(e.target.value)}
            required
          />
          <button type="submit" className="btn-gold">
            Publish Curated Story
          </button>
        </form>
        {stories.map((s) => (
          <div
            key={s.id}
            style={{
              padding: 10,
              borderRadius: 12,
              border: '1px solid var(--card-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap'
            }}
          >
            <div>
              <strong>{s.title}</strong>{' '}
              <span className="muted">
                ({HI_SIX_MAP[s.emotion]?.label || s.emotion} · {s.status})
              </span>
            </div>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34 }}
              onClick={() => handleToggleStoryPublish(s)}
            >
              {s.status === 'published' ? 'Unpublish' : 'Publish'}
            </button>
          </div>
        ))}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Audit Logs</h3>
        {auditLogs.map((log) => (
          <div key={log.id} className="muted" style={{ fontSize: '0.82rem' }}>
            [{new Date(log.createdAt).toLocaleString()}] <strong>{log.action}</strong> by @
            {log.actor?.profile?.handle || 'system'}
          </div>
        ))}
      </div>
    </>
  );
}
