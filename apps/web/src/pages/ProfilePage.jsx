import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Ban, Flag, HeartHandshake, MessageCircle } from 'lucide-react';
import { VIBES } from '@feeltok/shared/constants';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';
import { PostCard } from '../components/PostCard.jsx';
import { ReportSheet } from '../components/ReportSheet.jsx';

export function ProfilePage() {
  const { handle } = useParams();
  const me = useAuthStore((s) => s.user);
  const targetHandle = handle === 'me' ? me?.profile?.handle : handle;

  const [profile, setProfile] = useState(null);
  const [emotionIndex, setEmotionIndex] = useState(null);
  const [editing, setEditing] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [vibeDraft, setVibeDraft] = useState('calm');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const navigate = useNavigate();

  const loadProfile = useCallback(async () => {
    if (!targetHandle) return;
    setError('');
    try {
      const data = await api.getProfile(targetHandle);
      setProfile(data);
      setBioDraft(data.bio || '');
      setNameDraft(data.displayName || '');
      setVibeDraft(data.currentVibe || 'calm');
      api
        .getEmotionIndexByHandle(targetHandle)
        .then((res) => setEmotionIndex(res.index))
        .catch(() => setEmotionIndex(null));
    } catch (err) {
      setError(err.response?.data?.message || 'Profile unavailable');
    }
  }, [targetHandle]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleToggleFollow = async () => {
    if (!profile) return;
    const res = profile.isFollowing
      ? await api.unfollow(profile.userId)
      : await api.follow(profile.userId);
    setProfile((prev) => ({
      ...prev,
      isFollowing: res.following,
      counts: { ...prev.counts, followers: res.followersCount }
    }));
  };

  const handleStartChat = async () => {
    if (!profile) return;
    const res = await api.createConversation(profile.userId);
    navigate(`/messages/${res.conversation.id}`);
  };

  const handleBlock = async () => {
    if (!profile) return;
    await api.blockUser(profile.userId);
    navigate('/');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const res = await api.updateMe({
      displayName: nameDraft,
      bio: bioDraft,
      currentVibe: vibeDraft
    });
    setProfile((prev) => ({ ...prev, ...res.profile }));
    useAuthStore.getState().setUser({ ...me, profile: res.profile });
    setEditing(false);
  };

  if (error) {
    return (
      <div className="glass-card">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="glass-card">
        <p className="muted" style={{ margin: 0 }}>Loading profile...</p>
      </div>
    );
  }

  const vibeMeta = VIBES.find((v) => v.id === profile.currentVibe);

  return (
    <>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="avatar-ring" style={{ width: 64, height: 64, fontSize: '1.4rem' }}>
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.displayName} />
              ) : (
                profile.displayName?.[0]?.toUpperCase()
              )}
            </div>
            <div>
              <h2 style={{ margin: 0 }}>{profile.displayName}</h2>
              <div className="muted">@{profile.handle}</div>
              <div className="vibe-badge" style={{ marginTop: 6 }}>
                <span>{vibeMeta?.emoji || '✨'}</span>
                <span>{vibeMeta?.label || profile.currentVibe}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {profile.isOwnProfile ? (
              <button type="button" className="btn-ghost" onClick={() => setEditing((v) => !v)}>
                {editing ? 'Close' : 'Edit Profile'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={profile.isFollowing ? 'btn-ghost' : 'btn-primary'}
                  onClick={handleToggleFollow}
                >
                  {profile.isFollowing ? 'Following' : 'Follow'}
                </button>
                <button type="button" className="btn-gold" onClick={handleStartChat}>
                  <MessageCircle size={16} /> Message
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    navigate(
                      `/emotions?recipientId=${encodeURIComponent(profile.userId)}&handle=${encodeURIComponent(profile.handle)}`
                    )
                  }
                >
                  <HeartHandshake size={16} /> Send Feel
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setReportTarget({ targetType: 'user', targetId: profile.userId })}
                  aria-label="Report user"
                >
                  <Flag size={16} />
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleBlock}
                  aria-label="Block user"
                >
                  <Ban size={16} />
                </button>
              </>
            )}
          </div>
        </div>

        {profile.bio && <p style={{ margin: 0 }}>{profile.bio}</p>}

        <div style={{ display: 'flex', gap: 20 }}>
          <span>
            <strong>{profile.counts.posts}</strong> <span className="muted">Posts</span>
          </span>
          <span>
            <strong>{profile.counts.followers}</strong> <span className="muted">Followers</span>
          </span>
          <span>
            <strong>{profile.counts.following}</strong> <span className="muted">Following</span>
          </span>
          {emotionIndex && (
            <span>
              <strong style={{ color: 'var(--gold)' }}>{emotionIndex.score}</strong>{' '}
              <span className="muted">Emotions Index</span>
            </span>
          )}
        </div>

        {editing && (
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input-field"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Display name"
            />
            <textarea
              className="input-field"
              rows={2}
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              placeholder="Bio"
              maxLength={240}
            />
            <select
              className="input-field"
              value={vibeDraft}
              onChange={(e) => setVibeDraft(e.target.value)}
            >
              {VIBES.map((v) => (
                <option key={v.id} value={v.id} style={{ background: '#1A0B3A' }}>
                  {v.emoji} {v.label}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary">
              Save Profile
            </button>
          </form>
        )}
      </div>

      {(profile.posts || []).map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onUpdated={(u) =>
            setProfile((prev) => ({
              ...prev,
              posts: prev.posts.map((p) => (p.id === u.id ? u : p))
            }))
          }
          onDeleted={(id) =>
            setProfile((prev) => ({
              ...prev,
              posts: prev.posts.filter((p) => p.id !== id)
            }))
          }
          onReport={setReportTarget}
        />
      ))}

      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
    </>
  );
}
