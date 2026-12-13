import { useEffect } from 'react';
import { api } from '../api/http.js';
import { connectSocket, disconnectSocket } from '../api/socket.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';

export function useSocket(activeConversationId = null) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (!user || !accessToken) {
      disconnectSocket();
      useChatStore.getState().setConnected(false);
      return;
    }

    const socket = connectSocket();
    if (!socket) return;

    const handleConnect = async () => {
      useChatStore.getState().setConnected(true);
      // Sync conversations & missed messages on (re)connect
      try {
        const [{ items }, notifRes] = await Promise.all([
          api.getConversations(),
          api.getNotifications()
        ]);
        useChatStore.getState().setConversations(items || []);
        useChatStore.getState().setUnreadNotifications(notifRes.unreadCount || 0);

        if (activeConversationId) {
          socket.emit('join', { conversationId: activeConversationId });
          const hist = await api.getMessages(activeConversationId);
          useChatStore.getState().setMessages(activeConversationId, hist.items || []);
        }
      } catch {
        // Ignore initial sync errors
      }
    };

    const handleDisconnect = () => {
      useChatStore.getState().setConnected(false);
    };

    const handleNewMessage = (msg) => {
      const store = useChatStore.getState();
      store.reconcileMessage(msg.conversationId, msg);

      if (msg.senderId !== user.id) {
        socket.emit('message:delivered', { messageId: msg.id });
        if (activeConversationId === msg.conversationId) {
          socket.emit('message:read', {
            conversationId: msg.conversationId,
            upToMessageId: msg.id
          });
        } else {
          store.incrementUnread(msg.conversationId);
        }
      }
    };

    const handleStatus = (payload) => {
      useChatStore.getState().markMessageDeliveredInStore(payload);
    };

    const handleRead = (payload) => {
      useChatStore.getState().markConversationReadInStore({
        conversationId: payload.conversationId,
        upToMessageId: payload.upToMessageId,
        readerId: payload.userId,
        myUserId: user.id
      });
    };

    const handleTypingStart = ({ conversationId, userId }) => {
      if (userId !== user.id) {
        useChatStore.getState().setTyping(conversationId, userId, true);
      }
    };

    const handleTypingStop = ({ conversationId, userId }) => {
      useChatStore.getState().setTyping(conversationId, userId, false);
    };

    const handlePresence = ({ userId, online }) => {
      useChatStore.getState().setOnlineUser(userId, online);
    };

    const handleNotification = () => {
      useChatStore.getState().incrementUnreadNotifications();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('message:new', handleNewMessage);
    socket.on('message:status', handleStatus);
    socket.on('message:read', handleRead);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('presence:update', handlePresence);
    socket.on('notification:new', handleNotification);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('message:new', handleNewMessage);
      socket.off('message:status', handleStatus);
      socket.off('message:read', handleRead);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('presence:update', handlePresence);
      socket.off('notification:new', handleNotification);
    };
  }, [user, accessToken, activeConversationId]);
}
