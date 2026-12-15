import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Share2, UserPlus } from 'lucide-react';
import { api } from '../api/http.js';

export function InvitesPage() {
  const [invites, setInvites] = useState([]);
  const [quota, setQuota] = useState({ limit: 10, used: 0, remaining: 10 });
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [error, setError] = useState('');

  const loadInvites = useCallback(async () => {
    setError('');
    try {
      const res = await api.getMyInvites();
      setInvites(res.items || []);
      setQuota({ limit: res.limit, used: res.used, remaining: res.remaining });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load invites');
    }
  }, []);

  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.createInvite({ email: email.trim(), phone: phone.trim() });
      setEmail('');
      setPhone('');
      await loadInvites();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create invite');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (inv) => {
    try {
      await navigator.clipboard?.writeText(inv.shareUrl);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShare = async (inv) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on FeelTok',
          text: `Use my FeelTok invite code ${inv.code} to share Hi Six vibes!`,
          url: inv.shareUrl
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy(inv);
  };

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserPlus size={20} color="#087D60" />
            <h2 style={{ margin: 0, color: 'var(--gold)' }}>Invite a Friend</h2>
          </div>
          <span className="vibe-badge">
            {quota.remaining} of {quota.limit} invites left
          </span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          FeelTok grows through trusted circles — family, friends, colleagues, and mentors.
        </p>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            className="input-field"
            type="email"
            placeholder="Friend's email (optional — locks invite to email)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="input-field"
            type="text"
            placeholder="Phone note (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={30}
          />
          <button type="submit" className="btn-gold" disabled={busy || quota.remaining <= 0}>
            {busy ? 'Generating Invite...' : 'Generate Invite Link'}
          </button>
        </form>
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Your Sent Invites</h3>
        {invites.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No invites generated yet.</p>
        ) : (
          invites.map((inv) => (
            <div
              key={inv.id}
              style={{
                padding: 12,
                borderRadius: 12,
                border: '1px solid var(--card-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ color: 'var(--gold)' }}>{inv.code}</strong>
                <span className="vibe-badge">
                  {inv.status === 'accepted' && inv.acceptedBy?.profile?.handle
                    ? `Accepted by @${inv.acceptedBy.profile.handle}`
                    : inv.status}
                </span>
              </div>
              <div className="muted" style={{ fontSize: '0.82rem', wordBreak: 'break-all' }}>
                {inv.shareUrl}
              </div>
              {inv.status === 'pending' && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleCopy(inv)}
                  >
                    <Copy size={14} /> {copiedId === inv.id ? 'Copied!' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleShare(inv)}
                  >
                    <Share2 size={14} /> Share
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </>
  );
}
