import React, { useEffect } from 'react';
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

  useSocket(activeId || null);

  useEffect(() => {
    api
      .getConversations()
      .then((res) => useChatStore.getState().setConversations(res.items || []))
      .catch(() => {});
  }, []);

  const activeConversation = conversations.find((c) => c.id === activeId) || null;
  const { messages, typingUsers, loading, hasMore, loadOlder, sendMessage, sendTyping } =
    useMessages(activeId || null);

  return (
    <div className="chat-layout">
      <ConversationList
        conversations={conversations}
        activeId={activeId}
        onlineUsers={onlineUsers}
        onSelect={(convId) => navigate(`/messages/${convId}`)}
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
      />
    </div>
  );
}
