import { StyleSheet } from 'react-native';
import { THEME_TOKENS } from '@feeltok/shared/constants';

export const COLORS = THEME_TOKENS;

export const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  container: {
    padding: 16,
    gap: 14
  },
  glassCard: {
    backgroundColor: THEME_TOKENS.card.background,
    borderWidth: 1,
    borderColor: THEME_TOKENS.card.border,
    borderRadius: THEME_TOKENS.card.radius,
    padding: 16,
    gap: 10
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME_TOKENS.accent.gold
  },
  heading: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME_TOKENS.text.primary
  },
  bodyText: {
    fontSize: 15,
    color: THEME_TOKENS.text.primary,
    lineHeight: 22
  },
  mutedText: {
    fontSize: 13,
    color: THEME_TOKENS.text.muted
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME_TOKENS.card.border,
    backgroundColor: 'rgba(11, 4, 24, 0.6)',
    color: THEME_TOKENS.text.primary,
    fontSize: 15
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME_TOKENS.card.border,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  chipActive: {
    borderColor: THEME_TOKENS.accent.gold,
    backgroundColor: 'rgba(250, 204, 21, 0.16)'
  },
  vibeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    backgroundColor: 'rgba(250, 204, 21, 0.12)'
  },
  vibeBadgeText: {
    color: THEME_TOKENS.accent.gold,
    fontSize: 12,
    fontWeight: '700'
  }
});
