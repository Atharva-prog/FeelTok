import React, { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { THEME_TOKENS, VIBES } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { useMobileAuthStore } from '../store/authStore.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function OnboardingScreen() {
  const user = useMobileAuthStore((s) => s.user);
  const [currentVibe, setCurrentVibe] = useState(user?.profile?.currentVibe || 'calm');
  const [selected, setSelected] = useState(user?.interests || []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const toggle = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDone = async () => {
    if (selected.length < 3) {
      setError('Select at least 3 vibes to personalize your feed.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await mobileApi.updateMe({ currentVibe });
      await mobileApi.saveInterests(selected);
      const me = await mobileApi.getMe();
      useMobileAuthStore.getState().setUser(me);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save vibes');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: 56 }]}>
        <View style={styles.glassCard}>
          <Text style={styles.title}>Mood Check-In</Text>
          <Text style={styles.mutedText}>Choose your current vibe and 3+ interests.</Text>
          {error ? <Text style={{ color: '#FB7185' }}>{error}</Text> : null}

          <Text style={styles.heading}>Current Mood</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={[styles.chip, currentVibe === v.id && styles.chipActive]}
                onPress={() => setCurrentVibe(v.id)}
              >
                <Text style={styles.bodyText}>
                  {v.emoji} {v.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.heading, { marginTop: 8 }]}>
            Feed Interests ({selected.length}/3+)
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={[styles.chip, selected.includes(v.id) && styles.chipActive]}
                onPress={() => toggle(v.id)}
              >
                <Text style={styles.bodyText}>
                  {v.emoji} {v.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={handleDone} disabled={busy} style={{ marginTop: 12 }}>
            <LinearGradient
              colors={[THEME_TOKENS.accent.gold, THEME_TOKENS.accent.amber]}
              style={styles.primaryBtn}
            >
              <Text style={[styles.primaryBtnText, { color: '#1A0B3A' }]}>
                {busy ? 'Saving...' : 'Feed Ready'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}
