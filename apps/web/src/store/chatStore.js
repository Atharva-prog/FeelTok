import { create } from 'zustand';

export const useChatStore = create((set, get) => ({
  conversations: [],
  messagesByConv: {},
  typingByConv: {},
  onlineUsers: {},
  unreadNotifications: 0,
  connected: false,

  setConnected: (connected) => set({ connected }),

  setConversations: (conversations) => set({ conversations }),

  setMessages: (conversationId, messages) =>
    set((state) => ({
      messagesByConv: {
        ...state.messagesByConv,
        [conversationId]: messages
      }
    })),

  prependMessages: (conversationId, olderMessages) =>
    set((state) => {
      const existing = state.messagesByConv[conversationId] || [];
      const existingIds = new Set(existing.map((m) => m.id));
      const merged = [...olderMessages.filter((m) => !existingIds.has(m.id)), ...existing];
      return {
        messagesByConv: {
          ...state.messagesByConv,
          [conversationId]: merged
        }
      };
    }),

  addOptimisticMessage: (conversationId, msg) =>
    set((state) => ({
      messagesByConv: {
        ...state.messagesByConv,
        [conversationId]: [...(state.messagesByConv[conversationId] || []), msg]
      }
    })),

  reconcileMessage: (conversationId, serverMsg) =>
    set((state) => {
      const current = state.messagesByConv[conversationId] || [];
      const idx = current.findIndex(
        (m) =>
          m.id === serverMsg.id ||
          (serverMsg.clientMessageId && m.clientMessageId === serverMsg.clientMessageId)
      );
      let nextList;
      if (idx >= 0) {
        nextList = current.map((m, i) => (i === idx ? { ...m, ...serverMsg, status: serverMsg.deliveredAt ? 'delivered' : 'sent' } : m));
      } else {
        nextList = [...current, { ...serverMsg, status: serverMsg.deliveredAt ? 'delivered' : 'sent' }];
      }

      const nextConvs = state.conversations.map((c) =>
        c.id === conversationId ? { ...c, lastMessage: serverMsg } : c
      );

      return {
        messagesByConv: { ...state.messagesByConv, [conversationId]: nextList },
        conversations: nextConvs
      };
    }),

  markMessageDeliveredInStore: ({ conversationId, messageId, deliveredAt }) =>
    set((state) => {
      const current = state.messagesByConv[conversationId] || [];
      return {
        messagesByConv: {
          ...state.messagesByConv,
          [conversationId]: current.map((m) =>
            m.id === messageId ? { ...m, deliveredAt, status: 'delivered' } : m
          )
        }
      };
    }),

  markConversationReadInStore: ({ conversationId, upToMessageId, readerId, myUserId }) =>
    set((state) => {
      if (readerId === myUserId) {
        return {
          conversations: state.conversations.map((c) =>
            c.id === conversationId ? { ...c, unreadCount: 0, myLastReadMessageId: upToMessageId } : c
          )
        };
      }
      const current = state.messagesByConv[conversationId] || [];
      let reached = false;
      const updated = current.map((m) => {
        if (m.id === upToMessageId) reached = true;
        return m;
      });
      // Mark messages up to upToMessageId as read
      let passed = false;
      const marked = updated.map((m) => {
        if (passed) return m;
        if (m.id === upToMessageId) passed = true;
        return m.senderId === myUserId ? { ...m, status: 'read' } : m;
      });
      return {
        messagesByConv: {
          ...state.messagesByConv,
          [conversationId]: reached ? marked : updated
        }
      };
    }),

  incrementUnread: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: (c.unreadCount || 0) + 1 } : c
      )
    })),

  setTyping: (conversationId, userId, isTyping) =>
    set((state) => {
      const current = new Set(state.typingByConv[conversationId] || []);
      if (isTyping) current.add(userId);
      else current.delete(userId);
      return {
        typingByConv: {
          ...state.typingByConv,
          [conversationId]: [...current]
        }
      };
    }),

  setOnlineUser: (userId, online) =>
    set((state) => ({
      onlineUsers: { ...state.onlineUsers, [userId]: online }
    })),

  setUnreadNotifications: (count) => set({ unreadNotifications: count }),
  incrementUnreadNotifications: () =>
    set((state) => ({ unreadNotifications: state.unreadNotifications + 1 })),

  getTotalUnreadMessages: () =>
    get().conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
}));
