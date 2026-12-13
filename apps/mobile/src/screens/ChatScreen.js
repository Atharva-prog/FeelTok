import React, { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { THEME_TOKENS } from '@feeltok/shared/constants';
import { connectMobileSocket, mobileApi } from '../api/client.js';
import { useMobileAuthStore } from '../store/authStore.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function ChatScreen({ route, navigation }) {
  const { conversationId, isGroup = false } = route.params;
  const user = useMobileAuthStore((s) => s.user);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  useEffect(() => {
    const socket = connectMobileSocket();
    mobileApi.getMessages(conversationId).then((res) => setMessages(res.items || []));

    if (!socket) return undefined;
    socket.emit('join', { conversationId });

    const onNew = (msg) => {
      if (msg.conversationId !== conversationId) return;
      setMessages((prev) => {
        const exists = prev.some(
          (m) => m.id === msg.id || (msg.clientMessageId && m.clientMessageId === msg.clientMessageId)
        );
        if (exists) {
          return prev.map((m) =>
            m.clientMessageId === msg.clientMessageId ? { ...msg, status: 'sent' } : m
          );
        }
        return [...prev, msg];
      });
    };

    socket.on('message:new', onNew);
    return () => {
      socket.off('message:new', onNew);
    };
  }, [conversationId]);

  const handleSend = () => {
    if (!text.trim()) return;
    const clientMessageId = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const body = text.trim();
    setText('');

    setMessages((prev) => [
      ...prev,
      {
        id: clientMessageId,
        conversationId,
        senderId: user?.id,
        body,
        clientMessageId,
        createdAt: new Date().toISOString(),
        status: 'sending'
      }
    ]);

    const socket = connectMobileSocket();
    socket?.emit('message:send', { conversationId, clientMessageId, body }, (ack) => {
      if (ack?.ok && ack.message) {
        setMessages((prev) =>
          prev.map((m) => (m.clientMessageId === clientMessageId ? { ...ack.message, status: 'sent' } : m))
        );
      }
    });
  };

  return (
    <GradientBackground>
      {isGroup ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingTop: 8 }}>
          <TouchableOpacity
            style={styles.chip}
            onPress={async () => {
              await mobileApi.leaveGroup(conversationId);
              navigation.goBack();
            }}
          >
            <Text style={styles.bodyText}>Leave Group</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.container}
        renderItem={({ item }) => {
          if (item.type === 'system') {
            return (
              <View style={{ alignItems: 'center', marginVertical: 4 }}>
                <Text style={styles.mutedText}>{item.body}</Text>
              </View>
            );
          }
          const mine = item.senderId === user?.id;
          return (
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
              {isGroup && !mine && item.sender?.handle ? (
                <Text style={[styles.mutedText, { fontSize: 11 }]}>@{item.sender.handle}</Text>
              ) : null}
              <View
                style={[
                  styles.glassCard,
                  {
                    maxWidth: '80%',
                    padding: 12,
                    backgroundColor: mine ? '#7C3AED' : 'rgba(124, 58, 237, 0.25)'
                  }
                ]}
              >
                <Text style={styles.bodyText}>{item.body}</Text>
              </View>
            </View>
          );
        }}
      />

      <View style={{ flexDirection: 'row', gap: 10, padding: 12, backgroundColor: '#0B0418' }}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          value={text}
          onChangeText={setText}
          placeholder="Encrypted message..."
          placeholderTextColor="#C4B5FD88"
        />
        <TouchableOpacity onPress={handleSend}>
          <LinearGradient
            colors={[THEME_TOKENS.primary.start, THEME_TOKENS.primary.end]}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Send</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </GradientBackground>
  );
}
