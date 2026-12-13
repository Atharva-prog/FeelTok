import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { THEME_TOKENS } from '@feeltok/shared/constants';
import { mobileApi } from '../api/client.js';
import { useMobileAuthStore } from '../store/authStore.js';
import { GradientBackground } from '../components/GradientBackground.js';
import { styles } from '../theme/styles.js';

export function AuthScreen() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setBusy(true);
    try {
      const res = isSignup
        ? await mobileApi.register({ email, password, handle, displayName, inviteCode })
        : await mobileApi.login({ email, password });

      await useMobileAuthStore.getState().setSession({
        user: res.user,
        accessToken: res.accessToken,
        refreshToken: res.refreshToken
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: 72 }]}>
        <View style={styles.glassCard}>
          <Text style={styles.title}>FeelTok</Text>
          <Text style={styles.mutedText}>
            {isSignup ? 'Create your mood-based social profile' : 'Sign in to tune into today’s vibes'}
          </Text>

          {error ? (
            <Text style={{ color: '#FB7185', fontWeight: '600' }}>{error}</Text>
          ) : null}

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#C4B5FD88"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          {isSignup && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Handle (e.g. maya_glow)"
                placeholderTextColor="#C4B5FD88"
                autoCapitalize="none"
                value={handle}
                onChangeText={setHandle}
              />
              <TextInput
                style={styles.input}
                placeholder="Display Name"
                placeholderTextColor="#C4B5FD88"
                value={displayName}
                onChangeText={setDisplayName}
              />
              <TextInput
                style={styles.input}
                placeholder="Invite Code (e.g. FEELTOK-WELCOME-1)"
                placeholderTextColor="#C4B5FD88"
                autoCapitalize="characters"
                value={inviteCode}
                onChangeText={setInviteCode}
              />
            </>
          )}

          <TextInput
            style={styles.input}
            placeholder="Password (min 8 chars)"
            placeholderTextColor="#C4B5FD88"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity onPress={handleSubmit} disabled={busy} activeOpacity={0.85}>
            <LinearGradient
              colors={[THEME_TOKENS.primary.start, THEME_TOKENS.primary.end]}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>
                {busy ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setIsSignup((v) => !v)} style={{ paddingTop: 8 }}>
            <Text style={[styles.mutedText, { textAlign: 'center' }]}>
              {isSignup ? 'Already have an account? Sign In' : 'New to FeelTok? Sign Up'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}
