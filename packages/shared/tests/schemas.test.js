import { describe, expect, it } from 'vitest';
import {
  addGroupMembersSchema,
  adminUserStatusSchema,
  buildSmileShareLinks,
  createEmotionActivitySchema,
  createGroupSchema,
  createInviteSchema,
  registerDeviceTokenSchema,
  updateNotificationPreferencesSchema,
  createPostSchema,
  createStorySchema,
  dailyCheckinSchema,
  HI_SIX,
  interestsSchema,
  registerSchema,
  sendMessageSchema,
  updateProfileSchema,
  uploadSignSchema,
  VIBES
} from '../src/index.js';

describe('@feeltok/shared schemas', () => {
  it('validates registration payload and normalizes handle/email', () => {
    const parsed = registerSchema.parse({
      email: 'Alice@Example.com ',
      password: 'StrongPassword123!',
      handle: 'Alice_Vibes',
      displayName: 'Alice'
    });
    expect(parsed.email).toBe('alice@example.com');
    expect(parsed.handle).toBe('alice_vibes');
  });

  it('requires at least 3 unique vibes for interests', () => {
    expect(() => interestsSchema.parse({ vibes: ['calm', 'calm', 'happy'] })).toThrow();
    const ok = interestsSchema.parse({ vibes: ['calm', 'happy', 'cozy'] });
    expect(ok.vibes).toHaveLength(3);
  });

  it('enforces max message length of 2000 chars', () => {
    expect(() =>
      sendMessageSchema.parse({
        conversationId: 'conv-1',
        clientMessageId: 'cm-1',
        body: 'x'.repeat(2001)
      })
    ).toThrow();
  });

  it('enforces 5MB upload limit and allowed image types', () => {
    expect(() =>
      uploadSignSchema.parse({ contentType: 'application/pdf', sizeBytes: 1024 })
    ).toThrow();
    expect(() =>
      uploadSignSchema.parse({ contentType: 'image/png', sizeBytes: 6 * 1024 * 1024 })
    ).toThrow();
    expect(VIBES.length).toBeGreaterThanOrEqual(8);
  });

  it('defines all 6 Hi Six emotions and validates optional post emotion', () => {
    expect(HI_SIX.map((h) => h.id)).toEqual([
      'love',
      'gratitude',
      'apology',
      'appreciation',
      'mindfulness',
      'thank_you'
    ]);
    const valid = createPostSchema.parse({
      caption: 'Thank you for helping today!',
      vibe: 'calm',
      emotion: 'thank_you'
    });
    expect(valid.emotion).toBe('thank_you');
    expect(() =>
      createPostSchema.parse({
        caption: 'Invalid emotion test',
        vibe: 'calm',
        emotion: 'anger'
      })
    ).toThrow();
  });

  it('validates emotion activity payloads for Hi Six Feels', () => {
    const ok = createEmotionActivitySchema.parse({
      emotion: 'appreciation',
      recipientId: 'user-2',
      message: 'Thanks for mentoring me!'
    });
    expect(ok.emotion).toBe('appreciation');
    expect(() =>
      createEmotionActivitySchema.parse({ emotion: 'envy', message: 'nope' })
    ).toThrow();
  });

  it('validates daily check-in schema date format and emotion', () => {
    const ok = dailyCheckinSchema.parse({
      date: '2026-12-13',
      emotion: 'mindfulness',
      note: 'Peaceful morning'
    });
    expect(ok.date).toBe('2026-12-13');
    expect(() =>
      dailyCheckinSchema.parse({ date: '13-12-2026', emotion: 'mindfulness' })
    ).toThrow();
  });

  it('validates invite creation email and phone fields', () => {
    const ok = createInviteSchema.parse({ email: 'Friend@Example.com', phone: '+15551234' });
    expect(ok.email).toBe('friend@example.com');
    expect(() => createInviteSchema.parse({ email: 'not-an-email' })).toThrow();
  });

  it('validates story-based profile fields and 500-char story limit', () => {
    const ok = updateProfileSchema.parse({
      story: 'Grateful for my family every single day.',
      relationshipRole: 'Mother',
      heroEmotion: 'love'
    });
    expect(ok.relationshipRole).toBe('Mother');
    expect(() => updateProfileSchema.parse({ story: 'x'.repeat(501) })).toThrow();
  });

  it('validates group creation and member addition schemas', () => {
    const grp = createGroupSchema.parse({
      name: 'Family Gratitude Circle',
      memberIds: ['u2', 'u3']
    });
    expect(grp.name).toBe('Family Gratitude Circle');
    expect(() => createGroupSchema.parse({ name: '', memberIds: [] })).toThrow();
    expect(addGroupMembersSchema.parse({ memberIds: ['u4'] }).memberIds).toHaveLength(1);
  });

  it('validates push device tokens and notification preferences', () => {
    const dev = registerDeviceTokenSchema.parse({
      token: 'ExponentPushToken[abc123456789]',
      platform: 'ios'
    });
    expect(dev.platform).toBe('ios');
    expect(() => registerDeviceTokenSchema.parse({ token: 'short' })).toThrow();

    const pref = updateNotificationPreferencesSchema.parse({
      dailyReminderEnabled: false,
      pushOptOut: true
    });
    expect(pref.pushOptOut).toBe(true);
  });

  it('validates curated Hi Six Story creation payloads', () => {
    const story = createStorySchema.parse({
      title: 'Kindness Everyday',
      body: 'Saying thank you makes every neighborhood warmer.',
      emotion: 'thank_you',
      status: 'published'
    });
    expect(story.emotion).toBe('thank_you');
    expect(() => createStorySchema.parse({ title: 'Hi', body: 'Short', emotion: 'love' })).toThrow();
  });

  it('validates admin user suspension and ban status payloads', () => {
    const ok = adminUserStatusSchema.parse({
      status: 'suspended',
      reason: 'Policy review',
      durationHours: 48
    });
    expect(ok.durationHours).toBe(48);
    expect(() => adminUserStatusSchema.parse({ status: 'deleted' })).toThrow();
  });

  it('builds external Spread Smiles share URLs cleanly', () => {
    const links = buildSmileShareLinks({
      url: 'https://feeltok.app/share/post/123',
      title: 'Gratitude',
      text: 'Thank you!'
    });
    expect(links.whatsapp).toContain('https://wa.me/');
    expect(links.x).toContain('https://twitter.com/intent/tweet');
    expect(links.linkedin).toContain('linkedin.com');
  });
});
