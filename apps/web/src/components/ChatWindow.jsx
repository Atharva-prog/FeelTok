import React, { useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';
import { MessageBubble } from './MessageBubble.jsx';
import { MessageInput } from './MessageInput.jsx';

export function ChatWindow({
  conversation,
  messages,
  typingUsers,
  myUserId,
  loading,
  hasMore,
  onLoadOlder,
  onSend,
  onTyping
}) {
  const bottomRef = useRef(null);
  const peer = conversation?.participants?.[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!conversation) {
    return (
      <div
        className="glass-card"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 360 }}
      >
        <p className="muted">Select a conversation to start chatting securely.</p>
      </div>
    );
  }

  return (
    <div
      className="glass-card"
      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 480 }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 12,
          borderBottom: '1px solid var(--card-border)'
        }}
      >
        <div>
          <div style={{ fontWeight: 700 }}>{peer?.displayName || 'Chat'}</div>
          <div className="muted" style={{ fontSize: '0.82rem' }}>
            @{peer?.handle}
          </div>
        </div>
        <span className="vibe-badge">
          <Lock size={13} /> Encrypted
        </span>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          maxHeight: '52vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: '14px 4px'
        }}
      >
        {hasMore && (
          <button
            type="button"
            className="btn-ghost"
            onClick={onLoadOlder}
            disabled={loading}
            style={{ alignSelf: 'center' }}
          >
            {loading ? 'Loading...' : 'Load older messages'}
          </button>
        )}

        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} isMine={m.senderId === myUserId} />
        ))}

        {typingUsers.length > 0 && (
          <div className="muted" style={{ fontSize: '0.82rem', fontStyle: 'italic' }}>
            {peer?.displayName || 'Someone'} is typing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput onSend={onSend} onTyping={onTyping} />
    </div>
  );
}
