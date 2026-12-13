import React from 'react';
import { Users } from 'lucide-react';
import { VIBES } from '@feeltok/shared/constants';

export function ConversationList({
  conversations,
  activeId,
  onSelect,
  onlineUsers,
  onOpenNewGroup
}) {
  return (
    <div className="glass-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px 6px' }}>
        <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--gold)' }}>
          Messages
        </h3>
        {onOpenNewGroup && (
          <button
            type="button"
            className="btn-gold"
            style={{ minHeight: 34, padding: '4px 10px', fontSize: '0.78rem' }}
            onClick={onOpenNewGroup}
          >
            <Users size={14} /> New Group
          </button>
        )}
      </div>

      {!conversations.length && (
        <p className="muted" style={{ margin: '8px', fontSize: '0.88rem' }}>
          No conversations yet. Visit someone&apos;s profile or create a group!
        </p>
      )}

      {conversations.map((conv) => {
        const isGroup = conv.type === 'group';
        const peer = conv.participants?.[0];
        const isOnline = !isGroup && peer ? Boolean(onlineUsers?.[peer.id]) : false;
        const vibeMeta = !isGroup ? VIBES.find((v) => v.id === peer?.currentVibe) : null;
        const active = conv.id === activeId;
        const title = isGroup ? conv.name || 'Group Chat' : peer?.displayName || 'FeelTok User';

        return (
          <button
            key={conv.id}
            type="button"
            onClick={() => onSelect(conv.id)}
            className={`nav-item ${active ? 'active' : ''}`}
            style={{
              border: active ? '1px solid rgba(250,204,21,0.45)' : '1px solid transparent',
              background: active ? 'rgba(250,204,21,0.14)' : 'transparent',
              textAlign: 'left',
              width: '100%',
              cursor: 'pointer'
            }}
          >
            <div style={{ position: 'relative' }}>
              <div className="avatar-ring" style={{ width: 40, height: 40 }}>
                {isGroup ? (
                  <Users size={18} color="#FACC15" />
                ) : peer?.avatarUrl ? (
                  <img src={peer.avatarUrl} alt={peer.displayName} />
                ) : (
                  (peer?.displayName?.[0] || 'F').toUpperCase()
                )}
              </div>
              {isOnline && (
                <span
                  title="Online"
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 11,
                    height: 11,
                    borderRadius: 99,
                    background: '#34D399',
                    border: '2px solid #1A0B3A'
                  }}
                />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>{title}</span>
                {vibeMeta && <span style={{ fontSize: '0.8rem' }}>{vibeMeta.emoji}</span>}
              </div>
              <div
                className="muted"
                style={{
                  fontSize: '0.78rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {conv.lastMessage?.body ||
                  (isGroup
                    ? `${(conv.members?.length || conv.participants?.length + 1)} members`
                    : `@${peer?.handle || 'user'}`)}
              </div>
            </div>
            {conv.unreadCount > 0 && <span className="badge-count">{conv.unreadCount}</span>}
          </button>
        );
      })}
    </div>
  );
}
