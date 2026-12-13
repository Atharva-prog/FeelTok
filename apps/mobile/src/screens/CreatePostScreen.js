import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HI_SIX, POST_VISIBILITIES, THEME_TOKENS, VIBES } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function CreatePostScreen({ navigation }) {
  const [caption, setCaption] = useState('');
  const [vibe, setVibe] = useState('calm');
  const [emotion, setEmotion] = useState('gratitude');
  const [visibility, setVisibility] = useState('public');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handlePublish = async () => {
    if (!caption.trim()) {
      setError('Write a caption first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await mobileApi.createPost({
        caption: caption.trim(),
        vibe,
        emotion: emotion || null,
        visibility
      });
      setCaption('');
      navigation.navigate('Feed');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create post');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.glassCard}>
          <Text style={styles.title}>Share a Vibe</Text>
          {error ? <Text style={{ color: '#FB7185' }}>{error}</Text> : null}

          <Text style={styles.heading}>Mood Tag</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {VIBES.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={[styles.chip, vibe === v.id && styles.chipActive]}
                onPress={() => setVibe(v.id)}
              >
                <Text style={styles.bodyText}>
                  {v.emoji} {v.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.heading}>Hi Six Emotion</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {HI_SIX.map((h) => (
              <TouchableOpacity
                key={h.id}
                style={[styles.chip, emotion === h.id && styles.chipActive]}
                onPress={() => setEmotion(emotion === h.id ? '' : h.id)}
              >
                <Text style={styles.bodyText}>
                  {h.emoji} {h.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.heading}>Caption</Text>
          <TextInput
            style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
            multiline
            maxLength={1000}
            placeholder="Share your vibe..."
            placeholderTextColor="#C4B5FD88"
            value={caption}
            onChangeText={setCaption}
          />

          <Text style={styles.heading}>Visibility</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {POST_VISIBILITIES.map((vis) => (
              <TouchableOpacity
                key={vis}
                style={[styles.chip, visibility === vis && styles.chipActive]}
                onPress={() => setVisibility(vis)}
              >
                <Text style={styles.bodyText}>{vis}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={handlePublish} disabled={busy} style={{ marginTop: 8 }}>
            <LinearGradient
              colors={[THEME_TOKENS.primary.start, THEME_TOKENS.primary.end]}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>{busy ? 'Publishing...' : 'Publish'}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}
