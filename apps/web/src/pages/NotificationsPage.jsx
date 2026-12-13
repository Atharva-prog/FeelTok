import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/http.js';
import { useChatStore } from '../store/chatStore.js';

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setItems(res.items || []);
      useChatStore.getState().setUnreadNotifications(res.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleMarkAllRead = async () => {
    await api.markNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    useChatStore.getState().setUnreadNotifications(0);
  };

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, color: 'var(--gold)' }}>Notifications</h2>
        {items.some((n) => !n.readAt) && (
          <button type="button" className="btn-ghost" onClick={handleMarkAllRead}>
            Mark all read
          </button>
        )}
      </div>

      {loading && <p className="muted">Loading alerts...</p>}

      {!loading && items.length === 0 && (
        <p className="muted" style={{ margin: 0 }}>
          No alerts yet. Reactions, comments, and new followers will appear here.
        </p>
      )}

      {items.map((n) => {
        const actor = n.actor?.profile;
        const actionText =
          n.type === 'follow'
            ? 'started following you'
            : n.type === 'reaction'
              ? 'reacted to your vibe post'
              : 'commented on your post';

        return (
          <div
            key={n.id}
            style={{
              padding: 12,
              borderRadius: 14,
              background: n.readAt ? 'rgba(11, 4, 24, 0.35)' : 'rgba(250, 204, 21, 0.12)',
              border: '1px solid var(--card-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10
            }}
          >
            <div>
              <Link to={`/u/${actor?.handle || 'me'}`} style={{ fontWeight: 700, color: 'var(--gold)' }}>
                @{actor?.handle || 'someone'}
              </Link>{' '}
              <span>{actionText}</span>
              {n.postId && (
                <>
                  {' · '}
                  <Link to={`/post/${n.postId}`} style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>
                    View post
                  </Link>
                </>
              )}
            </div>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              {new Date(n.createdAt).toLocaleDateString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}
