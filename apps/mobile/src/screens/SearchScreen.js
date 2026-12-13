import React, { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { mobileApi } from '../api/client.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function SearchScreen({ navigation }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('people');
  const [items, setItems] = useState([]);

  useEffect(() => {
    mobileApi
      .search({ q, type })
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]));
  }, [q, type]);

  return (
    <GradientBackground>
      <View style={styles.container}>
        <TextInput
          style={styles.input}
          placeholder={`Search ${type}...`}
          placeholderTextColor="#C4B5FD88"
          value={q}
          onChangeText={setQ}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['people', 'hashtags', 'vibes'].map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.chip, type === t && styles.chipActive]}
              onPress={() => setType(t)}
            >
              <Text style={styles.bodyText}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item, idx) => item.userId || item.id || String(idx)}
        contentContainerStyle={styles.container}
        renderItem={({ item }) =>
          type === 'people' ? (
            <TouchableOpacity
              style={styles.glassCard}
              onPress={() => navigation.navigate('Profile', { handle: item.handle })}
            >
              <Text style={styles.heading}>{item.displayName}</Text>
              <Text style={styles.mutedText}>
                @{item.handle} · {item.currentVibe}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.glassCard}>
              <Text style={styles.heading}>@{item.author?.handle}</Text>
              <Text style={styles.bodyText}>{item.caption}</Text>
            </View>
          )
        }
      />
    </GradientBackground>
  );
}
