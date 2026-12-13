import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { HI_SIX, HI_SIX_MAP, REACTION_EMOJIS, REACTION_TYPES, VIBES } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function FeedScreen() {
  const [filter, setFilter] = useState('all');
  const [vibe, setVibe] = useState('');
  const [emotion, setEmotion] = useState('');
  const [posts, setPosts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = { filter };
      if (vibe) params.vibe = vibe;
      if (emotion) params.emotion = emotion;
      const res = await mobileApi.getFeed(params);
      setPosts(res.items || []);
    } finally {
      setRefreshing(false);
    }
  }, [filter, vibe, emotion]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReact = async (post, type) => {
    const res =
      post.myReaction === type
        ? await mobileApi.removeReaction(post.id)
        : await mobileApi.reactToPost(post.id, type);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, myReaction: res.myReaction, reactionCounts: res.reactionCounts }
          : p
      )
    );
  };

  return (
    <GradientBackground>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.chip, filter === 'all' && styles.chipActive]}
            onPress={() => setFilter('all')}
          >
            <Text style={styles.bodyText}>For You</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, filter === 'following' && styles.chipActive]}
            onPress={() => setFilter('following')}
          >
            <Text style={styles.bodyText}>Following</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            style={[styles.chip, vibe === '' && styles.chipActive]}
            onPress={() => setVibe('')}
          >
            <Text style={styles.bodyText}>All</Text>
          </TouchableOpacity>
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
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            style={[styles.chip, emotion === '' && styles.chipActive]}
            onPress={() => setEmotion('')}
          >
            <Text style={styles.bodyText}>All Hi Six</Text>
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
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#FACC15" />}
        ListEmptyComponent={
          <View style={styles.glassCard}>
            <Text style={styles.mutedText}>No vibe posts found for this filter yet.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.glassCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={styles.heading}>{item.author?.displayName}</Text>
                <Text style={styles.mutedText}>@{item.author?.handle}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {item.emotion && HI_SIX_MAP[item.emotion] ? (
                  <View style={styles.vibeBadge}>
                    <Text style={styles.vibeBadgeText}>
                      {HI_SIX_MAP[item.emotion].emoji} {HI_SIX_MAP[item.emotion].label}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.vibeBadge}>
                  <Text style={styles.vibeBadgeText}>{item.vibe}</Text>
                </View>
              </View>
            </View>
            <Text style={styles.bodyText}>{item.caption}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {REACTION_TYPES.map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.chip, item.myReaction === type && styles.chipActive]}
                  onPress={() => handleReact(item, type)}
                >
                  <Text style={styles.bodyText}>
                    {REACTION_EMOJIS[type]} {item.reactionCounts?.[type] || ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      />
    </GradientBackground>
  );
}
