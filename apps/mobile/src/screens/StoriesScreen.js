import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { HI_SIX, HI_SIX_MAP } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function StoriesScreen() {
  const [emotion, setEmotion] = useState('');
  const [dailyStory, setDailyStory] = useState(null);
  const [stories, setStories] = useState([]);
  const [selectedStory, setSelectedStory] = useState(null);

  const load = useCallback(async () => {
    try {
      const [listRes, dailyRes] = await Promise.all([
        mobileApi.getStories(emotion ? { emotion } : {}),
        mobileApi.getDailyStory()
      ]);
      setStories(listRes.items || []);
      setDailyStory(dailyRes.story || null);
    } catch {
      // Ignore load error
    }
  }, [emotion]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <GradientBackground>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            style={[styles.chip, emotion === '' && styles.chipActive]}
            onPress={() => setEmotion('')}
          >
            <Text style={styles.bodyText}>All</Text>
          </TouchableOpacity>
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
        </ScrollView>
      </View>

      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.container}
        ListHeaderComponent={
          <>
            {selectedStory ? (
              <View style={[styles.glassCard, { marginBottom: 12 }]}>
                <Text style={styles.title}>{selectedStory.title}</Text>
                <Text style={styles.bodyText}>{selectedStory.body}</Text>
                <TouchableOpacity style={styles.chip} onPress={() => setSelectedStory(null)}>
                  <Text style={styles.bodyText}>Close Reader</Text>
                </TouchableOpacity>
              </View>
            ) : null}
            {dailyStory ? (
              <TouchableOpacity style={[styles.glassCard, { marginBottom: 12 }]} onPress={() => setSelectedStory(dailyStory)}>
                <Text style={styles.vibeBadgeText}>Daily Featured Story</Text>
                <Text style={styles.heading}>{dailyStory.title}</Text>
                <Text style={styles.mutedText} numberOfLines={2}>
                  {dailyStory.body}
                </Text>
              </TouchableOpacity>
            ) : null}
          </>
        }
        renderItem={({ item }) => {
          const meta = HI_SIX_MAP[item.emotion];
          return (
            <TouchableOpacity style={styles.glassCard} onPress={() => setSelectedStory(item)}>
              <Text style={styles.vibeBadgeText}>
                {meta?.emoji} {meta?.label || item.emotion}
              </Text>
              <Text style={styles.heading}>{item.title}</Text>
              <Text style={styles.mutedText} numberOfLines={2}>
                {item.body}
              </Text>
              <TouchableOpacity
                style={[styles.chip, { alignSelf: 'flex-start', marginTop: 6 }]}
                onPress={() =>
                  Share.share({
                    message: `${item.title} — ${item.body.slice(0, 140)} (FeelTok Hi Six)`
                  })
                }
              >
                <Text style={styles.bodyText}>Spread Smile</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </GradientBackground>
  );
}
