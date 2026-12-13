import { describe, expect, it, vi } from 'vitest';
import {
  buildSmileShareLinks,
  HI_SIX,
  RELATIONSHIP_ROLES,
  VIBES
} from '@feeltok/shared/constants';
import { interestsSchema, updateProfileSchema } from '@feeltok/shared/schemas';

const secureMemory = new Map();

vi.mock('expo-secure-store', () => ({
  setItemAsync: vi.fn(async (k, v) => {
    secureMemory.set(k, v);
  }),
  getItemAsync: vi.fn(async (k) => secureMemory.get(k) || null),
  deleteItemAsync: vi.fn(async (k) => {
    secureMemory.delete(k);
  })
}));

describe('@feeltok/mobile stores and Hi Six screen logic', () => {
  it('stores, reads, and clears refresh tokens in SecureStore', async () => {
    const { useMobileAuthStore } = await import('../src/store/authStore.js');

    await useMobileAuthStore.getState().setSession({
      user: { id: 'u1', email: 'maya@feeltok.app' },
      accessToken: 'acc-123',
      refreshToken: 'rt-secret-123'
    });

    expect(useMobileAuthStore.getState().accessToken).toBe('acc-123');
    expect(await useMobileAuthStore.getState().getStoredRefreshToken()).toBe('rt-secret-123');

    await useMobileAuthStore.getState().clearSession();
    expect(useMobileAuthStore.getState().user).toBeNull();
    expect(await useMobileAuthStore.getState().getStoredRefreshToken()).toBeNull();
  });

  it('validates creative story onboarding inputs and Spread Smiles links for mobile screens', () => {
    expect(HI_SIX).toHaveLength(6);
    expect(RELATIONSHIP_ROLES).toContain('Mother');
    expect(VIBES.length).toBeGreaterThanOrEqual(12);

    const profile = updateProfileSchema.parse({
      story: 'Thankful for my students and family.',
      relationshipRole: 'Teacher',
      heroEmotion: 'gratitude'
    });
    expect(profile.heroEmotion).toBe('gratitude');

    expect(() => interestsSchema.parse({ vibes: ['calm', 'cozy'] })).toThrow();
    const links = buildSmileShareLinks({
      url: 'https://feeltok.app/share/story/s1',
      title: 'Smile Forward',
      text: 'Appreciation matters'
    });
    expect(links.whatsapp).toContain('Smile%20Forward');
  });
});
