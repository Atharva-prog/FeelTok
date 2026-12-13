'use strict';

// Current view and application state aligned with FeelTok backend schemas.
const db = localStore.load();
const apiClient = createFeelTokClient('http://localhost:4000');
let apiMode = false; // Automatically becomes true when user signs in/registers against live server

let page = db.session ? 'home' : 'signup';
let tab = 'all'; // 'all' | 'following' | <vibe id>
let searchTab = 'people'; // 'people' | 'hashtags' | 'vibes' | 'posts'
let searchQ = '';
let alertTab = 'All';
let selectedMood = 3;
let profileTarget = db.user?.profile?.handle || 'maya_glow';
let followTab = 'Followers';
let postId = db.posts?.[0]?.id || 'post_1';
let chatTarget = 'leo_pulse';
let messageQ = '';
let adminTab = 'Reports';
let modal = null;
let reason = 'Spam';
let draft = db.draft || {
  caption: '',
  text: '',
  vibe: 'cozy',
  visibility: 'public',
  mediaUrl: '',
  filter: 'Original',
  audio: ''
};
let editProfile = null;
let editPost = null;
let authError = '';
let interests = db.user?.interests?.length ? [...db.user.interests] : ['calm', 'inspired', 'cozy'];
let toastTimer;

const vibes = VIBE_OPTIONS.map(v => v.id);
const vibeLabel = id => (VIBE_OPTIONS.find(v => v.id === id)?.label || id);
const vibeEmoji = id => (VIBE_OPTIONS.find(v => v.id === id)?.emoji || '✨');
const reactionLabel = id => {
  const r = REACTION_OPTIONS.find(x => x.id === id);
  return r ? `${r.emoji} ${r.label}` : id;
};
const visibilityLabel = id => (VISIBILITY_OPTIONS.find(v => v.id === id)?.label || id);
const myHandle = () => db.user?.profile?.handle || 'maya_glow';
const isOwnHandle = h => h === myHandle();

const getPerson = h =>
  isOwnHandle(h)
    ? db.user.profile
    : people.find(p => p.handle === h) || {
        userId: h,
        displayName: h,
        handle: h,
        currentVibe: 'calm',
        avatarUrl: ''
      };

const handle = h => (isOwnHandle(h) ? myHandle() : h);

const save = () => {
  if (!localStore.save(db)) toast('Changes could not be saved on this device.');
};
