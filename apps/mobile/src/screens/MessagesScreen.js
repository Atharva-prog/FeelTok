import React, { useEffect, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function MessagesScreen({ navigation }) {
  const [conversations, setConversations] = useState([]);

  useEffect(() => {
    mobileApi
      .getConversations()
      .then((res) => setConversations(res.items || []))
      .catch(() => {});
  }, []);

  return (
    <GradientBackground>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.container}
        ListEmptyComponent={
          <View style={styles.glassCard}>
            <Text style={styles.mutedText}>No direct messages yet.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isGroup = item.type === 'group';
          const peer = item.participants?.[0];
          const title = isGroup ? item.name || 'Group Chat' : peer?.displayName || 'FeelTok User';
          return (
            <TouchableOpacity
              style={styles.glassCard}
              onPress={() =>
                navigation.navigate('Chat', {
                  conversationId: item.id,
                  title,
                  isGroup
                })
              }
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.heading}>{title}</Text>
                {item.unreadCount > 0 ? (
                  <View style={styles.vibeBadge}>
                    <Text style={styles.vibeBadgeText}>{item.unreadCount} new</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.mutedText} numberOfLines={1}>
                {item.lastMessage?.body ||
                  (isGroup ? `${(item.members?.length || item.participants?.length + 1)} members` : `@${peer?.handle}`)}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </GradientBackground>
  );
}
