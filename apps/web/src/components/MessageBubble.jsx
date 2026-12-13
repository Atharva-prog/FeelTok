import React from 'react';

export function MessageBubble({ message, isMine }) {
  const statusLabel = isMine
    ? message.status === 'read'
      ? 'Read'
      : message.status === 'delivered' || message.deliveredAt
        ? 'Delivered'
        : message.status === 'sending'
          ? 'Sending...'
          : 'Sent'
    : null;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMine ? 'flex-end' : 'flex-start',
        gap: 4
      }}
    >
      <div
        style={{
          maxWidth: '78%',
          padding: '10px 14px',
          borderRadius: isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
          background: isMine
            ? 'linear-gradient(135deg, #7C3AED, #C026D3)'
            : 'rgba(124, 58, 237, 0.28)',
          border: isMine
            ? '1px solid rgba(250, 204, 21, 0.35)'
            : '1px solid rgba(196, 181, 253, 0.25)',
          color: '#F5F5F5',
          wordBreak: 'break-word',
          lineHeight: 1.4
        }}
      >
        {message.body}
      </div>
      <span className="muted" style={{ fontSize: '0.72rem' }}>
        {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        {statusLabel ? ` · ${statusLabel}` : ''}
      </span>
    </div>
  );
}
