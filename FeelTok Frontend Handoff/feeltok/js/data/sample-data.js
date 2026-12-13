'use strict';

// Sample records aligned with @feeltok/shared and server/prisma/schema.prisma
const VIBE_OPTIONS = [
  { id: 'calm', label: 'Calm', emoji: '🌊' },
  { id: 'energetic', label: 'Energetic', emoji: '⚡' },
  { id: 'happy', label: 'Happy', emoji: '✨' },
  { id: 'cozy', label: 'Cozy', emoji: '☕' },
  { id: 'inspired', label: 'Inspired', emoji: '🎨' },
  { id: 'focused', label: 'Focused', emoji: '🎯' },
  { id: 'melancholy', label: 'Melancholy', emoji: '🌧️' },
  { id: 'hype', label: 'Hype', emoji: '🔥' },
  { id: 'grateful', label: 'Grateful', emoji: '💛' },
  { id: 'nostalgic', label: 'Nostalgic', emoji: '📼' },
  { id: 'chill', label: 'Chill', emoji: '🌙' },
  { id: 'anxious', label: 'Reflective', emoji: '🫧' }
];

const REACTION_OPTIONS = [
  { id: 'heart', label: 'Heart', emoji: '💜' },
  { id: 'sparkle', label: 'Sparkle', emoji: '✨' },
  { id: 'fire', label: 'Fire', emoji: '🔥' },
  { id: 'hug', label: 'Hug', emoji: '🫂' },
  { id: 'mindblown', label: 'Mindblown', emoji: '🤯' }
];

const VISIBILITY_OPTIONS = [
  { id: 'public', label: 'Public' },
  { id: 'followers', label: 'Followers' },
  { id: 'private', label: 'Private' }
];

const people = [
  { userId: 'u_maya', displayName: 'Maya Lin', handle: 'maya_glow', currentVibe: 'cozy', avatarUrl: '' },
  { userId: 'u_leo', displayName: 'Leo Vance', handle: 'leo_pulse', currentVibe: 'energetic', avatarUrl: '' },
  { userId: 'u_zara', displayName: 'Zara Noor', handle: 'zara_moon', currentVibe: 'inspired', avatarUrl: '' },
  { userId: 'u_arjun', displayName: 'Arjun S.', handle: 'arjun', currentVibe: 'inspired', avatarUrl: '' },
  { userId: 'u_sam', displayName: 'Sam R.', handle: 'sam', currentVibe: 'calm', avatarUrl: '' },
  { userId: 'u_nina', displayName: 'Nina V.', handle: 'nina', currentVibe: 'grateful', avatarUrl: '' }
];

const defaults = {
  user: {
    id: 'u_you',
    email: 'maya@feeltok.app',
    role: 'user',
    profile: {
      userId: 'u_you',
      displayName: 'Maya Lin',
      handle: 'maya_glow',
      bio: 'Golden hour playlists, matcha mornings, and soft purple skies.',
      currentVibe: 'calm',
      avatarUrl: ''
    },
    interests: ['calm', 'cozy', 'inspired']
  },
  posts: [
    {
      id: 'post_1',
      authorId: 'u_maya',
      author: { id: 'u_maya', handle: 'maya_glow', displayName: 'Maya Lin', avatarUrl: '', currentVibe: 'cozy' },
      vibe: 'calm',
      caption: 'A little moment of peace. #sundayreset',
      text: 'Slow down. Breathe.',
      mediaUrl: '',
      filter: 'Original',
      visibility: 'public',
      myReaction: null,
      reactionCounts: { sparkle: 1 },
      totalReactions: 1,
      comments: [
        { id: 'c_1', authorId: 'u_arjun', author: { handle: 'arjun', displayName: 'Arjun S.' }, body: 'Love this vibe.', createdAt: new Date().toISOString() },
        { id: 'c_2', authorId: 'u_sam', author: { handle: 'sam', displayName: 'Sam R.' }, body: 'So peaceful.', createdAt: new Date().toISOString() }
      ],
      commentCount: 2,
      createdAt: new Date().toISOString()
    },
    {
      id: 'post_2',
      authorId: 'u_leo',
      author: { id: 'u_leo', handle: 'leo_pulse', displayName: 'Leo Vance', avatarUrl: '', currentVibe: 'energetic' },
      vibe: 'inspired',
      caption: 'Making space for new ideas. #creative',
      text: 'Create something today.',
      mediaUrl: '',
      filter: 'Original',
      visibility: 'public',
      myReaction: null,
      reactionCounts: {},
      totalReactions: 0,
      comments: [],
      commentCount: 0,
      createdAt: new Date().toISOString()
    },
    {
      id: 'post_3',
      authorId: 'u_zara',
      author: { id: 'u_zara', handle: 'zara_moon', displayName: 'Zara Noor', avatarUrl: '', currentVibe: 'cozy' },
      vibe: 'cozy',
      caption: 'The little things. #cozynights',
      text: 'Soft evenings',
      mediaUrl: '',
      filter: 'Original',
      visibility: 'public',
      myReaction: null,
      reactionCounts: {},
      totalReactions: 0,
      comments: [],
      commentCount: 0,
      createdAt: new Date().toISOString()
    }
  ],
  following: ['leo_pulse', 'zara_moon', 'sam'],
  blocked: [],
  reports: [
    { id: 'rep_1042', targetType: 'post', targetId: 'post_1042', reason: 'Spam', status: 'pending', reporter: { profile: { handle: 'sam' } }, createdAt: new Date().toISOString() },
    { id: 'rep_88', targetType: 'user', targetId: 'user_88', reason: 'Harassment', status: 'pending', reporter: { profile: { handle: 'leo_pulse' } }, createdAt: new Date().toISOString() },
    { id: 'rep_1039', targetType: 'post', targetId: 'post_1039', reason: 'Unsafe content', status: 'pending', reporter: { profile: { handle: 'nina' } }, createdAt: new Date().toISOString() }
  ],
  conversations: {
    leo_pulse: [
      { id: 'm_1', senderId: 'u_leo', body: 'Feeling energetic today, how about you?', mine: false, createdAt: new Date().toISOString(), time: '10:40' },
      { id: 'm_2', senderId: 'u_you', body: 'Same! Calm & golden vibes only.', mine: true, createdAt: new Date().toISOString(), time: '10:41' }
    ],
    zara_moon: [{ id: 'm_3', senderId: 'u_zara', body: 'See you soon', mine: false, createdAt: new Date().toISOString(), time: 'Yesterday' }],
    sam: [{ id: 'm_4', senderId: 'u_sam', body: 'Haha same', mine: false, createdAt: new Date().toISOString(), time: 'Mon' }]
  },
  notifications: [
    { id: 'n_1', type: 'follow', actor: { profile: { handle: 'arjun', displayName: 'Arjun S.' } }, readAt: null, createdAt: new Date().toISOString() },
    { id: 'n_2', type: 'reaction', actor: { profile: { handle: 'leo_pulse', displayName: 'Leo Vance' } }, postId: 'post_1', readAt: null, createdAt: new Date().toISOString() },
    { id: 'n_3', type: 'comment', actor: { profile: { handle: 'sam', displayName: 'Sam R.' } }, postId: 'post_1', readAt: new Date().toISOString(), createdAt: new Date().toISOString() }
  ],
  draft: null,
  session: false
};

const sampleTags = ['#cozynights', '#sundayreset', '#creative'];
