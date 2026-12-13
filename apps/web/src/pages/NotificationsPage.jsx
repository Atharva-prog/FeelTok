import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/http.js';
import { useChatStore } from '../store/chatStore.js';

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [prefs, setPrefs] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [notifRes, prefRes] = await Promise.all([
        api.getNotifications(),
        api.getNotificationPreferences().catch(() => ({ preferences: null }))
      ]);
      setItems(notifRes.items || []);
      setPrefs(prefRes.preferences || null);
      useChatStore.getState().setUnreadNotifications(notifRes.unreadCount || 0);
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

  const togglePref = async (field) => {
    if (!prefs) return;
    const nextVal = !prefs[field];
    setPrefs((p) => ({ ...p, [field]: nextVal }));
    try {
      const res = await api.updateNotificationPreferences({ [field]: nextVal });
      setPrefs(res.preferences);
    } catch {
      setPrefs((p) => ({ ...p, [field]: !nextVal }));
    }
  };

  const formatAction = (type) => {
    if (type === 'follow') return 'started following you';
    if (type === 'reaction') return 'reacted to your vibe post';
    if (type === 'feel') return 'sent you a Hi Six Feel';
    if (type === 'invite_accepted') return 'joined FeelTok using your invite';
    return 'commented on your post';
  };

  return (
    <>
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
            No alerts yet. Feels, invites, reactions, comments, and followers will appear here.
          </p>
        )}

        {items.map((n) => {
          const actor = n.actor?.profile;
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
                <span>{formatAction(n.type)}</span>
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

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Push &amp; Reminder Preferences</h3>
        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Control which mobile push alerts and daily happiness reminders you receive.
        </p>
        {[
          ['feelsEnabled', 'Hi Six Feels received'],
          ['messagesEnabled', 'New messages when offline'],
          ['invitesEnabled', 'Friend accepted your invite'],
          ['dailyReminderEnabled', 'Daily Happiness Calendar reminder'],
          ['pushOptOut', 'Pause all push notifications (Opt Out)']
        ].map(([key, label]) => (
          <label
            key={key}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 10px',
              borderRadius: 12,
              border: '1px solid var(--card-border)',
              cursor: 'pointer'
            }}
          >
            <span>{label}</span>
            <input
              type="checkbox"
              checked={prefs ? Boolean(prefs[key]) : key !== 'pushOptOut'}
              onChange={() => togglePref(key)}
              disabled={!prefs}
            />
          </label>
        ))}
      </div>
    </>
  );
}
