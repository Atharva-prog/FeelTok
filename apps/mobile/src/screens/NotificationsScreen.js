import React, { useEffect, useState } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function NotificationsScreen() {
  const [items, setItems] = useState([]);

  const load = async () => {
    const res = await mobileApi.getNotifications();
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const markAllRead = async () => {
    await mobileApi.markNotificationsRead();
    await load();
  };

  return (
    <GradientBackground>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <TouchableOpacity style={[styles.chip, { alignSelf: 'flex-end' }]} onPress={markAllRead}>
          <Text style={styles.bodyText}>Mark all read</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.container}
        ListEmptyComponent={
          <View style={styles.glassCard}>
            <Text style={styles.mutedText}>No notifications yet.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.glassCard}>
            <Text style={styles.bodyText}>
              @{item.actor?.profile?.handle || 'someone'} — {item.type}
            </Text>
            <Text style={styles.mutedText}>
              {new Date(item.createdAt).toLocaleDateString()}
            </Text>
          </View>
        )}
      />
    </GradientBackground>
  );
}
