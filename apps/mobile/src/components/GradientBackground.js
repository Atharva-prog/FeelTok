import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { THEME_TOKENS } from '@feeltok/shared/constants';
import { styles } from '../theme/styles.js';

export function GradientBackground({ children }) {
  return (
    <LinearGradient
      colors={[
        THEME_TOKENS.background.start,
        THEME_TOKENS.background.mid,
        THEME_TOKENS.background.end
      ]}
      style={styles.screen}
    >
      {children}
    </LinearGradient>
  );
}
