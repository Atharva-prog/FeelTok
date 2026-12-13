import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/http.js';
import { PostCard } from '../components/PostCard.jsx';
import { ReportSheet } from '../components/ReportSheet.jsx';

export function PostDetailPage() {
  const { id } = useParams();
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
    if (!body.trim()) return;
    const res = await api.addComment(id, body.trim());
    setComments((prev) => [...prev, res.comment]);
    setPost((prev) => (prev ? { ...prev, commentCount: (prev.commentCount || 0) + 1 } : prev));
    setBody('');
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
        onReport={setReportTarget}
      />

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Comments ({comments.length})</h3>
        <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 10 }}>
          <input
            className="input-field"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a thoughtful comment..."
            maxLength={500}
          />
          <button type="submit" className="btn-primary">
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
                background: 'rgba(11, 4, 24, 0.45)',
                border: '1px solid rgba(196, 181, 253, 0.16)'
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
