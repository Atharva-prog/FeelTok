import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/http.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';
import { useMessages } from '../hooks/useMessages.js';
import { useSocket } from '../hooks/useSocket.js';
import { ConversationList } from '../components/ConversationList.jsx';
import { ChatWindow } from '../components/ChatWindow.jsx';

export function MessagesPage() {
  const { id: activeId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const conversations = useChatStore((s) => s.conversations);
  const onlineUsers = useChatStore((s) => s.onlineUsers);

  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupError, setGroupError] = useState('');

  useSocket(activeId || null);

  const reloadConversations = useCallback(async () => {
    try {
      const res = await api.getConversations();
      useChatStore.getState().setConversations(res.items || []);
    } catch {
      // Ignore load error
    }
  }, []);

  useEffect(() => {
    reloadConversations();
  }, [reloadConversations]);

  useEffect(() => {
    if (!showNewGroup || !memberQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .search({ q: memberQuery.trim(), type: 'people' })
        .then((res) => setSearchResults(res.items || []))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [showNewGroup, memberQuery]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMembers.length === 0) {
      setGroupError('Enter a group name and select at least 1 member.');
      return;
    }
    setGroupError('');
    try {
      const res = await api.createGroupConversation({
        name: groupName.trim(),
        memberIds: selectedMembers.map((m) => m.userId)
      });
      setShowNewGroup(false);
      setGroupName('');
      setSelectedMembers([]);
      await reloadConversations();
      navigate(`/messages/${res.conversation.id}`);
    } catch (err) {
      setGroupError(err.response?.data?.message || 'Could not create group');
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeId) || null;
  const { messages, typingUsers, loading, hasMore, loadOlder, sendMessage, sendTyping } =
    useMessages(activeId || null);

  return (
    <>
      {showNewGroup && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>Create Group Chat</h3>
            <button type="button" className="btn-ghost" onClick={() => setShowNewGroup(false)}>
              Close
            </button>
          </div>
          {groupError && <div className="error-banner">{groupError}</div>}
          <form onSubmit={handleCreateGroup} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input-field"
              placeholder="Group name (e.g. Family Gratitude Circle)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              maxLength={60}
              required
            />
            <input
              className="input-field"
              placeholder="Search people by @handle to add..."
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
            />
            {searchResults.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {searchResults
                  .filter((p) => p.userId !== user?.id && !selectedMembers.some((m) => m.userId === p.userId))
                  .slice(0, 6)
                  .map((p) => (
                    <button
                      key={p.userId}
                      type="button"
                      className="btn-ghost"
                      style={{ minHeight: 34, padding: '4px 10px' }}
                      onClick={() => {
                        setSelectedMembers((prev) => [...prev, p]);
                        setMemberQuery('');
                        setSearchResults([]);
                      }}
                    >
                      + {p.displayName} (@{p.handle})
                    </button>
                  ))}
              </div>
            )}
            {selectedMembers.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {selectedMembers.map((m) => (
                  <button
                    key={m.userId}
                    type="button"
                    className="vibe-badge"
                    onClick={() =>
                      setSelectedMembers((prev) => prev.filter((x) => x.userId !== m.userId))
                    }
                  >
                    @{m.handle} ×
                  </button>
                ))}
              </div>
            )}
            <button type="submit" className="btn-gold">
              Create Group
            </button>
          </form>
        </div>
      )}

      <div className="chat-layout">
        <ConversationList
          conversations={conversations}
          activeId={activeId}
          onlineUsers={onlineUsers}
          onSelect={(convId) => navigate(`/messages/${convId}`)}
          onOpenNewGroup={() => setShowNewGroup((v) => !v)}
        />
        <ChatWindow
          conversation={activeConversation}
          messages={messages}
          typingUsers={typingUsers}
          myUserId={user?.id}
          loading={loading}
          hasMore={hasMore}
          onLoadOlder={loadOlder}
          onSend={sendMessage}
          onTyping={sendTyping}
          onConversationChanged={reloadConversations}
          onLeftGroup={async () => {
            await reloadConversations();
            navigate('/messages');
          }}
        />
      </div>
    </>
  );
}
