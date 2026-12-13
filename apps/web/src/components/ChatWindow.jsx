import React, { useEffect, useRef, useState } from 'react';
import { Lock, LogOut, Users } from 'lucide-react';
import { api } from '../api/http.js';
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
  onTyping,
  onConversationChanged,
  onLeftGroup
}) {
  const bottomRef = useRef(null);
  const [showMembers, setShowMembers] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [addQuery, setAddQuery] = useState('');
  const [addResults, setAddResults] = useState([]);
  const [groupError, setGroupError] = useState('');

  const isGroup = conversation?.type === 'group';
  const peer = conversation?.participants?.[0];
  const isOwner = conversation?.myRole === 'owner';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    setShowMembers(false);
    setRenameDraft(conversation?.name || '');
    setGroupError('');
  }, [conversation?.id, conversation?.name]);

  useEffect(() => {
    if (!addQuery.trim() || !showMembers) {
      setAddResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .search({ q: addQuery.trim(), type: 'people' })
        .then((res) => setAddResults(res.items || []))
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [addQuery, showMembers]);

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

  const handleRename = async (e) => {
    e.preventDefault();
    if (!renameDraft.trim()) return;
    setGroupError('');
    try {
      await api.renameGroup(conversation.id, renameDraft.trim());
      await onConversationChanged?.();
    } catch (err) {
      setGroupError(err.response?.data?.message || 'Could not rename group');
    }
  };

  const handleAddMember = async (userId) => {
    setGroupError('');
    try {
      await api.addGroupMembers(conversation.id, [userId]);
      setAddQuery('');
      setAddResults([]);
      await onConversationChanged?.();
    } catch (err) {
      setGroupError(err.response?.data?.message || 'Could not add member');
    }
  };

  const handleRemoveMember = async (userId) => {
    setGroupError('');
    try {
      await api.removeGroupMember(conversation.id, userId);
      await onConversationChanged?.();
    } catch (err) {
      setGroupError(err.response?.data?.message || 'Could not remove member');
    }
  };

  const handleLeave = async () => {
    await api.leaveGroup(conversation.id);
    onLeftGroup?.(conversation.id);
  };

  const membersList = conversation.members || conversation.participants || [];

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
          borderBottom: '1px solid var(--card-border)',
          gap: 8,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <div style={{ fontWeight: 700 }}>
            {isGroup ? conversation.name || 'Group Chat' : peer?.displayName || 'Chat'}
          </div>
          <div className="muted" style={{ fontSize: '0.82rem' }}>
            {isGroup ? `${membersList.length} members` : `@${peer?.handle}`}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isGroup && (
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 36, padding: '4px 10px' }}
              onClick={() => setShowMembers((v) => !v)}
            >
              <Users size={14} /> Members
            </button>
          )}
          <span className="vibe-badge">
            <Lock size={13} /> Encrypted
          </span>
        </div>
      </div>

      {isGroup && showMembers && (
        <div
          style={{
            marginTop: 10,
            padding: 12,
            borderRadius: 14,
            background: 'rgba(11, 4, 24, 0.55)',
            border: '1px solid var(--card-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          {groupError && <div className="error-banner">{groupError}</div>}

          {isOwner && (
            <form onSubmit={handleRename} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input-field"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                placeholder="Group name"
                maxLength={60}
              />
              <button type="submit" className="btn-ghost" style={{ minHeight: 38 }}>
                Rename
              </button>
            </form>
          )}

          {isOwner && (
            <div>
              <input
                className="input-field"
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
                placeholder="Add member by @handle..."
              />
              {addResults.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {addResults.slice(0, 5).map((u) => (
                    <button
                      key={u.userId}
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 34, padding: '4px 10px' }}
                      onClick={() => handleAddMember(u.userId)}
                    >
                      + @{u.handle}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {membersList.map((m) => (
              <div
                key={m.id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.86rem' }}
              >
                <span>
                  {m.displayName} (@{m.handle}) {m.role === 'owner' ? '· Owner' : ''}
                </span>
                {isOwner && m.id !== myUserId && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 30, padding: '2px 8px', fontSize: '0.76rem' }}
                    onClick={() => handleRemoveMember(m.id)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn-ghost"
            style={{ alignSelf: 'flex-start', minHeight: 36 }}
            onClick={handleLeave}
          >
            <LogOut size={14} /> Leave Group
          </button>
        </div>
      )}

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
          <MessageBubble
            key={m.id}
            message={m}
            isMine={m.senderId === myUserId}
            isGroup={isGroup}
          />
        ))}

        {typingUsers.length > 0 && (
          <div className="muted" style={{ fontSize: '0.82rem', fontStyle: 'italic' }}>
            {isGroup ? 'Someone is typing...' : `${peer?.displayName || 'Someone'} is typing...`}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput onSend={onSend} onTyping={onTyping} />
    </div>
  );
}
