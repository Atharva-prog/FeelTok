import React, { useEffect, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HI_SIX_MAP, THEME_TOKENS } from '@feeltok/shared/constants';
import { disconnectMobileSocket, mobileApi } from '../api/client.js';
import { useMobileAuthStore } from '../store/authStore.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function ProfileScreen({ route, navigation }) {
  const me = useMobileAuthStore((s) => s.user);
  const handle = route?.params?.handle || me?.profile?.handle;
  const [profile, setProfile] = useState(null);
  const [inviteCode, setInviteCode] = useState('');

  useEffect(() => {
    if (!handle) return;
    mobileApi.getProfile(handle).then(setProfile).catch(() => {});
  }, [handle]);

  const handleCreateInvite = async () => {
    try {
      const res = await mobileApi.createInvite({});
      setInviteCode(res.invite?.code || '');
    } catch {
      // Ignore error
    }
  };

  const handleToggleFollow = async () => {
    if (!profile) return;
    const res = profile.isFollowing
      ? await mobileApi.unfollow(profile.userId)
      : await mobileApi.follow(profile.userId);
    setProfile((prev) => ({
      ...prev,
      isFollowing: res.following,
      counts: { ...prev.counts, followers: res.followersCount }
    }));
  };

  const handleMessage = async () => {
    if (!profile) return;
    const res = await mobileApi.createConversation(profile.userId);
    navigation.navigate('Chat', {
      conversationId: res.conversation.id,
      title: profile.displayName
    });
  };

  const handleLogout = async () => {
    try {
      const rt = await useMobileAuthStore.getState().getStoredRefreshToken();
      await mobileApi.logout({ refreshToken: rt });
    } catch {
      // Ignore error
    }
    disconnectMobileSocket();
    await useMobileAuthStore.getState().clearSession();
  };

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={styles.container}>
        {profile ? (
          <View style={styles.glassCard}>
            <Text style={styles.title}>{profile.displayName}</Text>
            <Text style={styles.mutedText}>
              @{profile.handle} · Current Vibe: {profile.currentVibe}
              {profile.relationshipRole ? ` · ${profile.relationshipRole}` : ''}
              {profile.heroEmotion && HI_SIX_MAP[profile.heroEmotion]
                ? ` · ${HI_SIX_MAP[profile.heroEmotion].emoji} ${HI_SIX_MAP[profile.heroEmotion].label}`
                : ''}
            </Text>
            {profile.bio ? <Text style={styles.bodyText}>{profile.bio}</Text> : null}
            {profile.story ? (
              <Text style={[styles.bodyText, { fontStyle: 'italic' }]}>
                My Story: &quot;{profile.story}&quot;
              </Text>
            ) : null}
            <Text style={styles.mutedText}>
              {profile.counts.posts} Posts · {profile.counts.followers} Followers ·{' '}
              {profile.counts.following} Following
            </Text>

            {profile.isOwnProfile ? (
              <View style={{ gap: 8 }}>
                <TouchableOpacity onPress={handleCreateInvite} style={[styles.chip, { alignSelf: 'flex-start' }]}>
                  <Text style={styles.bodyText}>Invite a Friend</Text>
                </TouchableOpacity>
                {inviteCode ? (
                  <Text style={{ color: THEME_TOKENS.accent.gold }}>Invite Code: {inviteCode}</Text>
                ) : null}
                <TouchableOpacity onPress={handleLogout} style={[styles.chip, { alignSelf: 'flex-start' }]}>
                  <Text style={styles.bodyText}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={handleToggleFollow}>
                  <LinearGradient
                    colors={[THEME_TOKENS.primary.start, THEME_TOKENS.primary.end]}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>
                      {profile.isFollowing ? 'Following' : 'Follow'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleMessage}>
                  <LinearGradient
                    colors={[THEME_TOKENS.accent.gold, THEME_TOKENS.accent.amber]}
                    style={styles.primaryBtn}
                  >
                    <Text style={[styles.primaryBtnText, { color: '#1A0B3A' }]}>Message</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.glassCard}>
            <Text style={styles.mutedText}>Loading profile...</Text>
          </View>
        )}
      </ScrollView>
    </GradientBackground>
  );
}
