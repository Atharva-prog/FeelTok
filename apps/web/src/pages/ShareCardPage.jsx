import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, Download, Share2, Sparkles } from 'lucide-react';
import { buildSmileShareLinks } from '@feeltok/shared/constants';
import { api } from '../api/http.js';

function escapeSvgText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function ShareCardPage() {
  const { type, id } = useParams();
  const [card, setCard] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .getShareCard(type, id)
      .then((res) => setCard(res.card))
      .catch((err) => setError(err.response?.data?.message || 'Smile card unavailable'));
  }, [type, id]);

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const links = buildSmileShareLinks({
    url: shareUrl,
    title: card?.title || 'FeelTok Smile Card',
    text: card?.body || 'Feel the need. Knead the feel.'
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadSvg = () => {
    if (!card) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2E1065"/>
      <stop offset="55%" stop-color="#1A0B3A"/>
      <stop offset="100%" stop-color="#0B0418"/>
    </linearGradient>
  </defs>
  <rect width="800" height="420" rx="28" fill="url(#bg)"/>
  <rect x="28" y="28" width="744" height="364" rx="22" fill="rgba(124,58,237,0.18)" stroke="rgba(250,204,21,0.45)"/>
  <text x="56" y="84" fill="#FACC15" font-family="Inter,Arial,sans-serif" font-size="22" font-weight="700">FeelTok — Spread Smiles</text>
  <text x="56" y="132" fill="#F5F5F5" font-family="Inter,Arial,sans-serif" font-size="28" font-weight="800">${escapeSvgText(card.title).slice(0, 48)}</text>
  <text x="56" y="192" fill="#C4B5FD" font-family="Inter,Arial,sans-serif" font-size="20">${escapeSvgText(card.body).slice(0, 68)}</text>
  <text x="56" y="346" fill="#FACC15" font-family="Inter,Arial,sans-serif" font-size="16">Feel the need. Knead the feel.</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feeltok-smile-${card.type}-${card.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: 16 }}>
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="vibe-badge">
            <Sparkles size={14} /> FeelTok Smile Card
          </span>
          <Link to="/" className="btn-ghost" style={{ minHeight: 36 }}>
            Open FeelTok
          </Link>
        </div>

        {error && <div className="error-banner">{error}</div>}

        {card ? (
          <>
            {card.emotionMeta && (
              <span className="vibe-badge" style={{ alignSelf: 'flex-start', borderColor: card.emotionMeta.color }}>
                {card.emotionMeta.emoji} {card.emotionMeta.label}
              </span>
            )}
            <h2 style={{ margin: 0, color: 'var(--gold)' }}>{card.title}</h2>
            <p style={{ margin: 0, lineHeight: 1.6, fontSize: '1.05rem' }}>{card.body}</p>
            <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
              Feel the need. Knead the feel.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 8 }}>
              <button type="button" className="btn-gold" onClick={handleCopy}>
                <Copy size={15} /> {copied ? 'Link Copied!' : 'Copy Share Link'}
              </button>
              <button type="button" className="btn-primary" onClick={handleDownloadSvg}>
                <Download size={15} /> Download Card
              </button>
              <a
                href={links.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost"
              >
                <Share2 size={15} /> WhatsApp
              </a>
              <a href={links.x} target="_blank" rel="noreferrer" className="btn-ghost">
                Share on X
              </a>
              <a href={links.linkedin} target="_blank" rel="noreferrer" className="btn-ghost">
                LinkedIn
              </a>
            </div>
          </>
        ) : !error ? (
          <p className="muted" style={{ margin: 0 }}>Loading Smile Card...</p>
        ) : null}
      </div>
    </div>
  );
}
