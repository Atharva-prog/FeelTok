import React from 'react';

export function MessageBubble({ message, isMine, isGroup = false }) {
  if (message.type === 'system') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
        <span
          className="muted"
          style={{
            fontSize: '0.78rem',
            padding: '4px 12px',
            borderRadius: 999,
            background: 'rgba(11, 4, 24, 0.5)',
            border: '1px solid rgba(196, 181, 253, 0.2)'
          }}
        >
          {message.body}
        </span>
      </div>
    );
  }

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
      {isGroup && !isMine && message.sender?.handle && (
        <span className="muted" style={{ fontSize: '0.74rem', paddingLeft: 4 }}>
          @{message.sender.handle}
        </span>
      )}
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
