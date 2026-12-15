import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, Flag, HeartHandshake, MessageCircle } from 'lucide-react';
import { HI_SIX, HI_SIX_MAP, RELATIONSHIP_ROLES, VIBES } from '@feeltok/shared/constants';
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
  const [storyDraft, setStoryDraft] = useState('');
  const [roleDraft, setRoleDraft] = useState('Friend');
  const [heroDraft, setHeroDraft] = useState('gratitude');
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
      setStoryDraft(data.story || '');
      setRoleDraft(data.relationshipRole || 'Friend');
      setHeroDraft(data.heroEmotion || 'gratitude');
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
      currentVibe: vibeDraft,
      story: storyDraft,
      relationshipRole: roleDraft,
      heroEmotion: heroDraft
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
  const heroMeta = profile.heroEmotion ? HI_SIX_MAP[profile.heroEmotion] : null;

  return (
    <>
      <div className="glass-card profile-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}> 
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
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                <div className="vibe-badge">
                  <span>{vibeMeta?.emoji || '✨'}</span>
                  <span>{vibeMeta?.label || profile.currentVibe}</span>
                </div>
                {profile.relationshipRole && (
                  <div className="vibe-badge">{profile.relationshipRole}</div>
                )}
                {heroMeta && (
                  <div className="vibe-badge" style={{ borderColor: heroMeta.color }}>
                    {heroMeta.emoji} {heroMeta.label}
                  </div>
                )}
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

        {profile.story && (
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: '#EEF2F6',
              border: '1px solid var(--card-border)'
            }}
          >
            <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 4 }}>
              My Story
            </div>
            <p style={{ margin: 0 }}>{profile.story}</p>
          </div>
        )}

        <div className="profile-stats">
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
            <textarea
              className="input-field"
              rows={2}
              value={storyDraft}
              onChange={(e) => setStoryDraft(e.target.value)}
              placeholder="My Story (max 500 chars)"
              maxLength={500}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="input-field"
                value={roleDraft}
                onChange={(e) => setRoleDraft(e.target.value)}
              >
                {RELATIONSHIP_ROLES.map((role) => (
                  <option key={role} value={role} style={{ background: '#FFFFFF' }}>
                    {role}
                  </option>
                ))}
              </select>
              <select
                className="input-field"
                value={heroDraft}
                onChange={(e) => setHeroDraft(e.target.value)}
              >
                {HI_SIX.map((h) => (
                  <option key={h.id} value={h.id} style={{ background: '#FFFFFF' }}>
                    {h.emoji} {h.label}
                  </option>
                ))}
              </select>
            </div>
            <select
              className="input-field"
              value={vibeDraft}
              onChange={(e) => setVibeDraft(e.target.value)}
            >
              {VIBES.map((v) => (
                <option key={v.id} value={v.id} style={{ background: '#FFFFFF' }}>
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

      {(profile.posts || []).some(post => post.mediaUrl) && <section className="glass-card profile-gallery"><h3>Photos</h3><div className="photo-grid">{profile.posts.filter(post => post.mediaUrl).map(post => <Link key={post.id} to={`/post/${post.id}`} aria-label={`View post: ${post.caption || 'Photo'}`}><img src={post.mediaUrl} alt={post.caption || 'Photo post'} loading="lazy"/></Link>)}</div></section>}
      <h3 className="section-heading">Posts</h3>
      {(profile.posts || []).length === 0 && <div className="glass-card muted">No posts yet.</div>}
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
