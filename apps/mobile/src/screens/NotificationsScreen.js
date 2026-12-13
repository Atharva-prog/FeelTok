import React, { useEffect, useState } from 'react';
import { FlatList, Platform, Text, TouchableOpacity, View } from 'react-native';
import { THEME_TOKENS } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function NotificationsScreen() {
  const [items, setItems] = useState([]);
  const [prefs, setPrefs] = useState(null);
  const [pushStatus, setPushStatus] = useState('');

  const load = async () => {
    const [notifRes, prefRes] = await Promise.all([
      mobileApi.getNotifications(),
      mobileApi.getNotificationPreferences().catch(() => ({ preferences: null }))
    ]);
    setItems(notifRes.items || []);
    setPrefs(prefRes.preferences || null);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const markAllRead = async () => {
    await mobileApi.markNotificationsRead();
    await load();
  };

  const togglePref = async (field) => {
    if (!prefs) return;
    const res = await mobileApi.updateNotificationPreferences({ [field]: !prefs[field] });
    setPrefs(res.preferences);
  };

  const registerDevice = async () => {
    try {
      const token = `ExponentPushToken[feeltok-${Platform.OS}-${Date.now()}]`;
      await mobileApi.registerDeviceToken({
        token,
        platform: Platform.OS === 'ios' ? 'ios' : 'android'
      });
      setPushStatus('Push alerts enabled for this device.');
    } catch {
      setPushStatus('Could not register push token.');
    }
  };

  return (
    <GradientBackground>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <TouchableOpacity style={styles.chip} onPress={registerDevice}>
            <Text style={styles.bodyText}>Enable Push</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={markAllRead}>
            <Text style={styles.bodyText}>Mark all read</Text>
          </TouchableOpacity>
        </View>
        {pushStatus ? <Text style={{ color: THEME_TOKENS.accent.gold }}>{pushStatus}</Text> : null}

        {prefs ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[
              ['feelsEnabled', 'Feels'],
              ['messagesEnabled', 'Offline Chat'],
              ['dailyReminderEnabled', 'Daily Reminder'],
              ['pushOptOut', 'Opt Out']
            ].map(([field, label]) => (
              <TouchableOpacity
                key={field}
                style={[styles.chip, prefs[field] && styles.chipActive]}
                onPress={() => togglePref(field)}
              >
                <Text style={styles.bodyText}>
                  {label}: {prefs[field] ? 'On' : 'Off'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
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
