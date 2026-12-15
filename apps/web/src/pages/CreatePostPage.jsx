import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus } from 'lucide-react';
import { HI_SIX, LIMITS, POST_VISIBILITIES, VIBES } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

export function CreatePostPage() {
  const [caption, setCaption] = useState('');
  const [vibe, setVibe] = useState('calm');
  const [emotion, setEmotion] = useState('gratitude');
  const [visibility, setVisibility] = useState('public');
  const [overlayText, setOverlayText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!LIMITS.ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Only JPEG, PNG, WebP, or GIF images are allowed.');
      return;
    }
    if (file.size > LIMITS.MAX_UPLOAD_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }

    setError('');
    setUploading(true);
    try {
      const signed = await api.signUpload({
        contentType: file.type,
        sizeBytes: file.size
      });

      const apiBase = import.meta.env.VITE_API_URL || '';
      const targetUrl = signed.uploadUrl.startsWith('http')
        ? signed.uploadUrl
        : `${apiBase}${signed.uploadUrl}`;

      if (signed.provider === 'local') {
        const upRes = await fetch(targetUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file
        });
        if (!upRes.ok) throw new Error('Upload failed');
      } else {
        const formData = new FormData();
        Object.entries(signed.fields || {}).forEach(([k, v]) => formData.append(k, v));
        formData.append('file', file);
        const upRes = await fetch(targetUrl, { method: 'POST', body: formData });
        if (!upRes.ok) throw new Error('Cloud upload failed');
      }

      setMediaUrl(signed.publicUrl);
      setPreviewUrl(URL.createObjectURL(file));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const combinedCaption = overlayText.trim()
      ? `${overlayText.trim()}\n${caption.trim()}`
      : caption.trim();

    if (!combinedCaption) {
      setError('Write a caption for your vibe post.');
      return;
    }

    if (combinedCaption.length > LIMITS.MAX_CAPTION_LENGTH) {
      setError('Caption and highlight quote together must be 1000 characters or fewer.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.createPost({
        caption: combinedCaption,
        vibe,
        emotion: emotion || null,
        visibility,
        mediaUrl: mediaUrl || null
      });
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish post');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ margin: 0, color: 'var(--gold)' }}>Share a Vibe</h2>
      {error && <div className="error-banner">{error}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Mood Tag</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <button
                key={v.id}
                type="button"
                className={`btn-ghost chip ${vibe === v.id ? 'active' : ''}`}
                style={{ minHeight: 38, padding: '4px 12px' }}
                onClick={() => setVibe(v.id)}
              >
                {v.emoji} {v.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Hi Six Emotion</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`btn-ghost chip ${emotion === '' ? 'active' : ''}`}
              style={{ minHeight: 38, padding: '4px 12px' }}
              onClick={() => setEmotion('')}
            >
              None
            </button>
            {HI_SIX.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn-ghost chip ${emotion === h.id ? 'active' : ''}`}
                style={{ minHeight: 38, padding: '4px 12px' }}
                onClick={() => setEmotion(h.id)}
              >
                {h.emoji} {h.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="post-caption" style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
            Caption
          </label>
          <textarea
            id="post-caption"
            className="input-field"
            rows={4}
            maxLength={1000}
            placeholder="How does this moment feel? Use #hashtags to help others find your vibe..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label htmlFor="overlay-text" style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
              Highlight Quote (Optional)
            </label>
            <input
              id="overlay-text"
              className="input-field"
              placeholder="Short overlay line"
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              maxLength={120}
            />
          </div>

          <div>
            <label htmlFor="post-visibility" style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
              Visibility
            </label>
            <select
              id="post-visibility"
              className="input-field"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              {POST_VISIBILITIES.map((vis) => (
                <option key={vis} value={vis} style={{ background: '#FFFFFF' }}>
                  {vis.charAt(0).toUpperCase() + vis.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="btn-ghost touch-target" style={{ cursor: 'pointer' }}>
            <ImagePlus size={18} />
            <span>{uploading ? 'Uploading...' : 'Attach Image (max 5 MB)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </label>
        </div>

        {previewUrl && (
          <div style={{ position: 'relative' }}>
            <img
              src={previewUrl}
              alt="Upload preview"
              style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 16 }}
            />
            {overlayText && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 14,
                  left: 14,
                  right: 14,
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  textAlign: 'center'
                }}
              >
                {overlayText}
              </div>
            )}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={submitting || uploading}>
          {submitting ? 'Publishing...' : 'Publish Vibe'}
        </button>
      </form>
    </div>
  );
}
