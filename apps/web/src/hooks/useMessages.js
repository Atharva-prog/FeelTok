import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/http.js';
import { getSocket } from '../api/socket.js';
import { useAuthStore } from '../store/authStore.js';
import { useChatStore } from '../store/chatStore.js';

const EMPTY_ARRAY = [];

export function useMessages(conversationId) {
  const user = useAuthStore((s) => s.user);
  const messages = useChatStore((s) => s.messagesByConv[conversationId]) ?? EMPTY_ARRAY;
  const typingUsers = useChatStore((s) => s.typingByConv[conversationId]) ?? EMPTY_ARRAY;
  const [loading, setLoading] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (!conversationId || !user) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const socket = getSocket();
        socket?.emit('join', { conversationId });

        const res = await api.getMessages(conversationId, { limit: 30 });
        if (cancelled) return;
        useChatStore.getState().setMessages(conversationId, res.items || []);
        setNextCursor(res.nextCursor || null);
        setHasMore(Boolean(res.hasMore));

        const last = res.items?.[res.items.length - 1];
        if (last && socket?.connected) {
          socket.emit('message:read', {
            conversationId,
            upToMessageId: last.id
          });
        }
        useChatStore.getState().markConversationReadInStore({
          conversationId,
          upToMessageId: last?.id,
          readerId: user.id,
          myUserId: user.id
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [conversationId, user]);

  const loadOlder = useCallback(async () => {
    if (!conversationId || !nextCursor || loading) return;
    setLoading(true);
    try {
      const res = await api.getMessages(conversationId, { cursor: nextCursor, limit: 30 });
      useChatStore.getState().prependMessages(conversationId, res.items || []);
      setNextCursor(res.nextCursor || null);
      setHasMore(Boolean(res.hasMore));
    } finally {
      setLoading(false);
    }
  }, [conversationId, nextCursor, loading]);

  const sendMessage = useCallback(
    (body) => {
      if (!conversationId || !user || !body.trim()) return;
      const clientMessageId = crypto.randomUUID();
      const optimistic = {
        id: `temp-${clientMessageId}`,
        conversationId,
        senderId: user.id,
        body: body.trim(),
        clientMessageId,
        createdAt: new Date().toISOString(),
        status: 'sending'
      };

      useChatStore.getState().addOptimisticMessage(conversationId, optimistic);

      const emitSend = (attempt = 1) => {
        const socket = getSocket();
        if (!socket || !socket.connected) {
          if (attempt <= 3) {
            setTimeout(() => emitSend(attempt + 1), 1000);
          }
          return;
        }
        socket.emit(
          'message:send',
          { conversationId, clientMessageId, body: body.trim() },
          (ack) => {
            if (ack?.ok && ack.message) {
              useChatStore.getState().reconcileMessage(conversationId, ack.message);
            } else if (!ack?.ok && attempt <= 2) {
              setTimeout(() => emitSend(attempt + 1), 800);
            }
          }
        );
      };

      emitSend();
    },
    [conversationId, user]
  );

  const sendTyping = useCallback(
    (isTyping) => {
      const socket = getSocket();
      if (!socket?.connected || !conversationId) return;
      socket.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId });
    },
    [conversationId]
  );

  return {
    messages,
    typingUsers,
    loading,
    hasMore,
    loadOlder,
    sendMessage,
    sendTyping
  };
}
