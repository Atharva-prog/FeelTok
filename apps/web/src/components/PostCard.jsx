import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Heart, MessageSquare, Pencil, Share2, Trash2 } from 'lucide-react';
import { HI_SIX_MAP, REACTION_EMOJIS, REACTION_TYPES, VIBES } from '@feeltok/shared/constants';
import { MoodIcon } from './MoodIcon.jsx';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';

export function PostCard({ post, onUpdated, onDeleted, onReport }) {
  const user = useAuthStore((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(post.caption);
  const [busy, setBusy] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [reactionError, setReactionError] = useState('');

  const vibeMeta = VIBES.find((v) => v.id === post.vibe);
  const emotionMeta = post.emotion ? HI_SIX_MAP[post.emotion] : null;
  const isOwner = user?.id === post.authorId;

  const handleReact = async (type) => {
    if (reacting) return;
    setReacting(true);
    setReactionError('');
    try {
      const res =
        post.myReaction === type
          ? await api.removeReaction(post.id)
          : await api.reactToPost(post.id, type);
      onUpdated?.({
        ...post,
        myReaction: res.myReaction,
        reactionCounts: res.reactionCounts,
        totalReactions: res.totalReactions
      });
    } catch {
      setReactionError('Could not update reaction. Please try again.');
    } finally {
      setReacting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!captionDraft.trim()) return;
    setBusy(true);
    try {
      const res = await api.updatePost(post.id, { caption: captionDraft.trim() });
      onUpdated?.(res.post);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await api.deletePost(post.id);
      onDeleted?.(post.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="glass-card post-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="post-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}> 
        <Link
          to={`/u/${post.author?.handle}`}
          style={{ display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <div className="avatar-ring">
            {post.author?.avatarUrl ? (
              <img src={post.author.avatarUrl} alt={post.author.displayName} />
            ) : (
              (post.author?.displayName?.[0] || 'F').toUpperCase()
            )}
          </div>
          <div>
            <div style={{ fontWeight: 700 }}>{post.author?.displayName || 'FeelTok User'}</div>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              @{post.author?.handle} · {new Date(post.createdAt).toLocaleDateString()} ·{' '}
              {post.visibility}
            </div>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {emotionMeta && (
            <span className="vibe-badge" style={{ borderColor: emotionMeta.color }}>
              <span>{emotionMeta.emoji}</span>
              <span>{emotionMeta.label}</span>
            </span>
          )}
          <span className="vibe-badge">
            <MoodIcon vibe={post.vibe} size={16}/>
            <span>{vibeMeta?.label || post.vibe}</span>
          </span>
          {isOwner ? (
            <>
              <button
                type="button"
                className="btn-ghost touch-target"
                style={{ padding: '6px 10px' }}
                onClick={() => setEditing((v) => !v)}
                aria-label="Edit post"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="btn-ghost touch-target"
                style={{ padding: '6px 10px' }}
                onClick={handleDelete}
                disabled={busy}
                aria-label="Delete post"
              >
                <Trash2 size={15} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-ghost touch-target"
              style={{ padding: '6px 10px' }}
              onClick={() => onReport?.({ targetType: 'post', targetId: post.id })}
              aria-label="Report post"
            >
              <Flag size={15} />
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <textarea
            className="input-field"
            rows={3}
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            maxLength={1000}
          />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              Save
            </button>
          </div>
        </form>
      ) : (
        <p className="post-caption" style={{ margin: 0, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{post.caption}</p>
      )}

      {post.mediaUrl && (
        <img
          className="post-photo"
          loading="lazy"
          src={post.mediaUrl}
          alt="Post attachment"
          style={{
            width: '100%',
            maxHeight: 380,
            objectFit: 'cover',
            borderRadius: 16,
            border: '1px solid var(--card-border)'
          }}
        />
      )}

      {reactionError && <div className="error-banner" role="alert">{reactionError}</div>}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          paddingTop: 6,
          borderTop: '1px solid #DCE4EC'
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {REACTION_TYPES.map((type) => {
            const count = post.reactionCounts?.[type] || 0;
            const active = post.myReaction === type;
            return (
              <button
                key={type}
                type="button"
                className={`btn-ghost chip reaction-chip ${active ? 'active' : ''}`}
                style={{ minHeight: 38, padding: '4px 10px', fontSize: '0.85rem' }}
                aria-label={type === 'heart' ? (active ? 'Unlike' : 'Like') : `${active ? 'Remove' : 'Add'} ${type} reaction`}
                aria-pressed={active}
                disabled={reacting}
                onClick={() => handleReact(type)}
              >
                {type === 'heart' ? <Heart size={18} fill={active ? 'currentColor' : 'none'} color={active ? 'var(--success)' : 'currentColor'} aria-hidden="true"/> : <span aria-hidden="true">{REACTION_EMOJIS[type]}</span>}
                {type === 'heart' && <span>{active ? 'Liked' : 'Like'}</span>}
                {count > 0 && <span>{count}</span>}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {post.visibility === 'public' && (
            <Link
              to={`/share/post/${post.id}`}
              className="btn-ghost"
              style={{ minHeight: 38, padding: '4px 12px' }}
              aria-label="Spread smile"
            >
              <Share2 size={15} />
              <span>Share</span>
            </Link>
          )}
          <Link to={`/post/${post.id}`} className="btn-ghost" style={{ minHeight: 38, padding: '4px 12px' }}>
            <MessageSquare size={15} />
            <span>{post.commentCount || 0}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
