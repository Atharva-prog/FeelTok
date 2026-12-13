import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HI_SIX, RELATIONSHIP_ROLES, THEME_TOKENS, VIBES } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { useMobileAuthStore } from '../store/authStore.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function OnboardingScreen() {
  const user = useMobileAuthStore((s) => s.user);
  const [relationshipRole, setRelationshipRole] = useState(
    user?.profile?.relationshipRole || 'Friend'
  );
  const [heroEmotion, setHeroEmotion] = useState(user?.profile?.heroEmotion || 'gratitude');
  const [story, setStory] = useState(user?.profile?.story || '');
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
      await mobileApi.updateMe({
        currentVibe,
        relationshipRole,
        heroEmotion,
        story: story.trim()
      });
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
          <Text style={styles.title}>Your FeelTok Story</Text>
          <Text style={styles.mutedText}>
            Pick your relationship role, Hero Hi Six emotion, one-line story, and 3+ vibes.
          </Text>
          {error ? <Text style={{ color: '#FB7185' }}>{error}</Text> : null}

          <Text style={styles.heading}>Relationship Role</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {RELATIONSHIP_ROLES.slice(0, 8).map((role) => (
              <TouchableOpacity
                key={role}
                style={[styles.chip, relationshipRole === role && styles.chipActive]}
                onPress={() => setRelationshipRole(role)}
              >
                <Text style={styles.bodyText}>{role}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.heading}>Hero Hi Six Emotion</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {HI_SIX.map((h) => (
              <TouchableOpacity
                key={h.id}
                style={[styles.chip, heroEmotion === h.id && styles.chipActive]}
                onPress={() => setHeroEmotion(h.id)}
              >
                <Text style={styles.bodyText}>
                  {h.emoji} {h.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.heading}>My Story (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="A short line about kindness you want to share..."
            placeholderTextColor="#C4B5FD88"
            value={story}
            onChangeText={setStory}
            maxLength={500}
          />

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
