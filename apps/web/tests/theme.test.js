import { describe, expect, it } from 'vitest';
import { HI_SIX, THEME_TOKENS, VIBES } from '@feeltok/shared/constants';

describe('@feeltok/web design tokens and config', () => {
  it('uses purple gradient and gold accent tokens from Section 8', () => {
    expect(THEME_TOKENS.background.start).toBe('#2E1065');
    expect(THEME_TOKENS.background.mid).toBe('#1A0B3A');
    expect(THEME_TOKENS.background.end).toBe('#0B0418');
    expect(THEME_TOKENS.accent.gold).toBe('#FACC15');
    expect(THEME_TOKENS.accent.amber).toBe('#F59E0B');
    expect(VIBES.length).toBeGreaterThanOrEqual(8);
    expect(HI_SIX.map((h) => h.id)).toEqual([
      'love',
      'gratitude',
      'apology',
      'appreciation',
      'mindfulness',
      'thank_you'
    ]);
  });
});
