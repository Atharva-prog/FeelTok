import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HI_SIX, HI_SIX_MAP, THEME_TOKENS } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function EmotionsScreen() {
  const [emotion, setEmotion] = useState('gratitude');
  const [message, setMessage] = useState('');
  const [indexData, setIndexData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const loadIndex = useCallback(async () => {
    try {
      const res = await mobileApi.getMyEmotionIndex();
      setIndexData(res.index);
    } catch {
      // Ignore error
    }
  }, []);

  useEffect(() => {
    loadIndex();
  }, [loadIndex]);

  const handleSend = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      await mobileApi.sendFeel({ emotion, message: message.trim() });
      setMessage('');
      setStatusMsg(`Logged ${HI_SIX_MAP[emotion]?.label || emotion} Feel!`);
      await loadIndex();
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Could not send Feel');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.glassCard}>
          <Text style={styles.title}>Send a Feel</Text>
          {statusMsg ? <Text style={{ color: THEME_TOKENS.accent.gold }}>{statusMsg}</Text> : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {HI_SIX.map((h) => (
              <TouchableOpacity
                key={h.id}
                style={[styles.chip, emotion === h.id && styles.chipActive]}
                onPress={() => setEmotion(h.id)}
              >
                <Text style={styles.bodyText}>
                  {h.emoji} {h.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Write a note of gratitude or mindfulness..."
            placeholderTextColor="#C4B5FD88"
            value={message}
            onChangeText={setMessage}
            maxLength={500}
          />

          <TouchableOpacity onPress={handleSend} disabled={busy}>
            <LinearGradient
              colors={[THEME_TOKENS.accent.gold, THEME_TOKENS.accent.amber]}
              style={styles.primaryBtn}
            >
              <Text style={[styles.primaryBtnText, { color: '#1A0B3A' }]}>
                {busy ? 'Sending...' : 'Send Feel'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {indexData ? (
          <View style={styles.glassCard}>
            <Text style={styles.title}>Emotions Index: {indexData.score}</Text>
            <Text style={styles.mutedText}>
              7-Day: {indexData.trends?.days7?.score || 0} pts · 30-Day:{' '}
              {indexData.trends?.days30?.score || 0} pts
            </Text>
            {indexData.breakdown.map((b) => (
              <View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={styles.bodyText}>
                  {b.emoji} {b.label}
                </Text>
                <Text style={styles.mutedText}>
                  {b.total} ({b.points} pts)
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </GradientBackground>
  );
}
