import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api/http.js';

export function AdminPage() {
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setError('');
    try {
      const [statsRes, reportsRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminReports()
      ]);
      setStats(statsRes.stats);
      setAuditLogs(statsRes.recentAuditLogs || []);
      setReports(reportsRes.items || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Admin access required');
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAction = async (reportId, status, removeTarget = false) => {
    await api.updateAdminReport(reportId, { status, removeTarget });
    await loadAdminData();
  };

  if (error) {
    return (
      <div className="glass-card">
        <div className="error-banner">{error}</div>
      </div>
    );
  }

  return (
    <>
      <div className="glass-card">
        <h2 style={{ margin: '0 0 14px', color: 'var(--gold)' }}>Admin Control Panel</h2>
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
            {[
              ['Users', stats.users],
              ['Posts', stats.posts],
              ['Pending Reports', stats.pendingReports],
              ['Messages', stats.messages]
            ].map(([label, val]) => (
              <div
                key={label}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'rgba(11, 4, 24, 0.5)',
                  border: '1px solid var(--card-border)',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--gold)' }}>{val}</div>
                <div className="muted" style={{ fontSize: '0.8rem' }}>{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Reports Queue</h3>
        {reports.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No reports found.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {reports.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  border: '1px solid var(--card-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span>
                    <strong>{r.targetType.toUpperCase()}</strong> ({r.targetId.slice(0, 8)}...) · by @
                    {r.reporter?.profile?.handle || 'user'}
                  </span>
                  <span className="vibe-badge">{r.status}</span>
                </div>
                <p style={{ margin: 0 }}>{r.reason}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'reviewed', false)}
                  >
                    Review
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'dismissed', false)}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ minHeight: 36 }}
                    onClick={() => handleAction(r.id, 'removed', true)}
                  >
                    Remove Content
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h3 style={{ margin: 0, color: 'var(--gold)' }}>Audit Logs</h3>
        {auditLogs.map((log) => (
          <div key={log.id} className="muted" style={{ fontSize: '0.82rem' }}>
            [{new Date(log.createdAt).toLocaleString()}] <strong>{log.action}</strong> by @
            {log.actor?.profile?.handle || 'system'}
          </div>
        ))}
      </div>
    </>
  );
}
