import React, { useState } from 'react';
import { api } from '../api/http.js';

export function ReportSheet({ target, onClose, onSubmitted }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!target) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please describe why you are reporting this.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.submitReport({
        targetType: target.targetType,
        targetId: target.targetId,
        reason: reason.trim()
      });
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit report');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Submit Report"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(15, 23, 42, 0.66)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div className="glass-card" style={{ width: '100%', maxWidth: 440 }}>
        <h3 style={{ marginTop: 0, color: 'var(--gold)' }}>Report {target.targetType}</h3>
        <p className="muted" style={{ fontSize: '0.88rem' }}>
          Reports are reviewed by FeelTok moderators and logged securely.
        </p>
        {error && <div className="error-banner">{error}</div>}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
          <textarea
            className="input-field"
            rows={4}
            placeholder="Describe the issue (harassment, spam, unsafe content...)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
          />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Sending...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
