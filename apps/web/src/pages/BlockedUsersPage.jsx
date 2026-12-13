import React, { useEffect, useState } from 'react';
import { api } from '../api/http.js';

export function BlockedUsersPage() {
  const [blocked, setBlocked] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getBlockedUsers()
      .then((res) => setBlocked(res.items || []))
      .finally(() => setLoading(false));
  }, []);

  const handleUnblock = async (userId) => {
    await api.unblockUser(userId);
    setBlocked((prev) => prev.filter((b) => b.userId !== userId));
  };

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 style={{ margin: 0, color: 'var(--gold)' }}>Blocked Users &amp; Safety</h2>
      <p className="muted" style={{ margin: 0 }}>
        Blocked users cannot view your profile, see your posts, follow you, or send you messages.
      </p>

      {loading && <p className="muted">Loading blocked accounts...</p>}

      {!loading && blocked.length === 0 && (
        <p className="muted" style={{ margin: 0 }}>
          You haven&apos;t blocked anyone.
        </p>
      )}

      {blocked.map((item) => (
        <div
          key={item.userId}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: 12,
            borderRadius: 14,
            border: '1px solid var(--card-border)'
          }}
        >
          <div>
            <div style={{ fontWeight: 700 }}>{item.displayName || 'FeelTok User'}</div>
            <div className="muted" style={{ fontSize: '0.84rem' }}>
              @{item.handle}
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={() => handleUnblock(item.userId)}>
            Unblock
          </button>
        </div>
      ))}
    </div>
  );
}
