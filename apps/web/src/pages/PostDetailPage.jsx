import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/http.js';
import { PostCard } from '../components/PostCard.jsx';
import { ReportSheet } from '../components/ReportSheet.jsx';

export function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [commentError, setCommentError] = useState('');
  const [sending, setSending] = useState(false);
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  useEffect(() => {
    api
      .getPost(id)
      .then((res) => {
        setPost(res.post);
        setComments(res.comments || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Post not found'));
  }, [id]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!body.trim() || sending) return;
    setSending(true);
    setCommentError('');
    try {
      const res = await api.addComment(id, body.trim());
      setComments((prev) => [...prev, res.comment]);
      setPost((prev) => (prev ? { ...prev, commentCount: (prev.commentCount || 0) + 1 } : prev));
      setBody('');
    } catch (err) {
      setCommentError(err.response?.data?.message || 'Could not send comment. Please try again.');
    } finally { setSending(false); }
  };

  if (error) {
    return (
      <div className="glass-card">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="glass-card">
        <p className="muted">Loading post...</p>
      </div>
    );
  }

  return (
    <>
      <PostCard
        post={post}
        onUpdated={setPost}
        onDeleted={() => navigate('/', { replace: true })}
        onReport={setReportTarget}
      />

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Comments ({comments.length})</h3>
        {commentError && <div className="error-banner" role="alert">{commentError}</div>}
        <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 10 }}>
          <input
            className="input-field"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a thoughtful comment..."
            maxLength={500}
          />
          <button type="submit" className="btn-primary" disabled={sending || !body.trim()}>
            Reply
          </button>
        </form>

        {comments.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Be the first to share a comment.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              style={{
                padding: 12,
                borderRadius: 14,
                background: '#EEF2F6',
                border: '1px solid #DCE4EC'
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                {c.author?.displayName} <span className="muted">@{c.author?.handle}</span>
              </div>
              <p style={{ margin: '6px 0 0' }}>{c.body}</p>
            </div>
          ))
        )}
      </div>

      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} />
    </>
  );
}
