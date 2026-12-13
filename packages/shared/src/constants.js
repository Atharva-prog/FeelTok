export const VIBES = [
  { id: 'calm', label: 'Calm', emoji: '🌊', color: '#38BDF8' },
  { id: 'energetic', label: 'Energetic', emoji: '⚡', color: '#FACC15' },
  { id: 'happy', label: 'Happy', emoji: '✨', color: '#F59E0B' },
  { id: 'cozy', label: 'Cozy', emoji: '☕', color: '#FB923C' },
  { id: 'inspired', label: 'Inspired', emoji: '🎨', color: '#C084FC' },
  { id: 'focused', label: 'Focused', emoji: '🎯', color: '#34D399' },
  { id: 'melancholy', label: 'Melancholy', emoji: '🌧️', color: '#818CF8' },
  { id: 'hype', label: 'Hype', emoji: '🔥', color: '#F43F5E' },
  { id: 'grateful', label: 'Grateful', emoji: '💛', color: '#FBBF24' },
  { id: 'nostalgic', label: 'Nostalgic', emoji: '📼', color: '#E879F9' },
  { id: 'chill', label: 'Chill', emoji: '🌙', color: '#A78BFA' },
  { id: 'anxious', label: 'Reflective', emoji: '🫧', color: '#94A3B8' }
];

export const VIBE_IDS = VIBES.map((v) => v.id);

export const HI_SIX = [
  { id: 'love', label: 'Love', emoji: '💖', icon: 'Heart', color: '#C026D3', weight: 6 },
  { id: 'gratitude', label: 'Gratitude', emoji: '🙏', icon: 'Sparkles', color: '#FACC15', weight: 5 },
  { id: 'apology', label: 'Apology', emoji: '🕊️', icon: 'Feather', color: '#38BDF8', weight: 5 },
  { id: 'appreciation', label: 'Appreciation', emoji: '🌟', icon: 'Award', color: '#F59E0B', weight: 5 },
  { id: 'mindfulness', label: 'Mindfulness', emoji: '🧘', icon: 'Sun', color: '#34D399', weight: 4 },
  { id: 'thank_you', label: 'Thank You', emoji: '💛', icon: 'Smile', color: '#C4B5FD', weight: 4 }
];

export const HI_SIX_IDS = HI_SIX.map((h) => h.id);

export const HI_SIX_MAP = Object.fromEntries(HI_SIX.map((h) => [h.id, h]));

export const POST_VISIBILITIES = ['public', 'followers', 'private'];

export const REACTION_TYPES = ['heart', 'sparkle', 'fire', 'hug', 'mindblown'];

export const REACTION_EMOJIS = {
  heart: '💜',
  sparkle: '✨',
  fire: '🔥',
  hug: '🫂',
  mindblown: '🤯'
};

export const REPORT_TARGET_TYPES = ['post', 'user', 'message', 'comment'];
export const REPORT_STATUSES = ['pending', 'reviewed', 'dismissed', 'removed'];
export const USER_ROLES = ['user', 'admin', 'super_admin'];

export const RELATIONSHIP_ROLES = [
  'Friend',
  'Family',
  'Mother',
  'Father',
  'Sibling',
  'Partner',
  'Colleague',
  'Teacher',
  'Mentor',
  'Helper',
  'Community'
];

export const LIMITS = {
  MIN_INTERESTS: 3,
  MAX_INTERESTS: 12,
  MAX_MESSAGE_LENGTH: 2000,
  MAX_CAPTION_LENGTH: 1000,
  MAX_COMMENT_LENGTH: 500,
  MAX_BIO_LENGTH: 240,
  MAX_STORY_LENGTH: 500,
  MAX_DISPLAY_NAME_LENGTH: 50,
  MAX_HANDLE_LENGTH: 30,
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  MAX_INVITES_PER_USER: 10,
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
};

export const THEME_TOKENS = {
  background: {
    start: '#2E1065',
    mid: '#1A0B3A',
    end: '#0B0418',
    goldGlow: 'rgba(250, 204, 21, 0.14)'
  },
  primary: {
    start: '#7C3AED',
    end: '#C026D3'
  },
  accent: {
    gold: '#FACC15',
    amber: '#F59E0B'
  },
  text: {
    primary: '#F5F5F5',
    muted: '#C4B5FD'
  },
  card: {
    background: 'rgba(124, 58, 237, 0.18)',
    border: 'rgba(196, 181, 253, 0.25)',
    radius: 20
  },
  font: 'Inter, Arial, sans-serif'
};

export function buildSmileShareLinks({ url, title, text }) {
  const safeUrl = encodeURIComponent(url || '');
  const combined = encodeURIComponent(`${title ? `${title} — ` : ''}${text || ''}`.trim());
  return {
    copyUrl: url || '',
    whatsapp: `https://wa.me/?text=${combined}%20${safeUrl}`,
    x: `https://twitter.com/intent/tweet?text=${combined}&url=${safeUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${safeUrl}`
  };
}
