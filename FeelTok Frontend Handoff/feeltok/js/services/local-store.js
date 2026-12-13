'use strict';

// Browser-only persistence for offline/demo mode. Never store credentials here.
const storageKey = 'feeltok-demo-v2';
const clone = value => JSON.parse(JSON.stringify(value));

const localStore = {
  load() {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : clone(defaults);
    } catch {
      return clone(defaults);
    }
  },
  save(state) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }
};

// Local data adapter aligned with backend schema names.
const localService = {
  startSession(state) { state.session = true; },
  endSession(state) { state.session = false; },
  updateProfile(state, profile) {
    state.user.profile = clone(profile);
  },
  setVibe(state, currentVibe) {
    state.user.profile.currentVibe = currentVibe;
  },
  saveInterests(state, vibes) {
    state.user.interests = clone(vibes);
  },
  toggleFollow(state, handleValue) {
    state.following = state.following.includes(handleValue)
      ? state.following.filter(item => item !== handleValue)
      : [...state.following, handleValue];
  },
  setReaction(state, postIdValue, type) {
    const post = state.posts.find(item => item.id === postIdValue);
    if (!post) return;
    const prev = post.myReaction;
    if (prev && post.reactionCounts[prev]) {
      post.reactionCounts[prev] = Math.max(0, post.reactionCounts[prev] - 1);
    }
    post.myReaction = type || null;
    if (type) {
      post.reactionCounts[type] = (post.reactionCounts[type] || 0) + 1;
    }
    post.totalReactions = Object.values(post.reactionCounts).reduce((a, b) => a + b, 0);
  },
  createPost(state, draftData) {
    const profile = state.user.profile;
    state.posts.unshift({
      id: 'post_' + Date.now(),
      authorId: state.user.id,
      author: {
        id: state.user.id,
        handle: profile.handle,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        currentVibe: profile.currentVibe
      },
      caption: draftData.caption,
      text: draftData.text || '',
      mediaUrl: draftData.mediaUrl || '',
      filter: draftData.filter || 'Original',
      vibe: draftData.vibe || 'cozy',
      visibility: draftData.visibility || 'public',
      myReaction: null,
      reactionCounts: {},
      totalReactions: 0,
      comments: [],
      commentCount: 0,
      createdAt: new Date().toISOString()
    });
    state.draft = null;
  },
  updatePost(state, postIdValue, changes) {
    const post = state.posts.find(
      item => item.id === postIdValue && item.author?.handle === state.user.profile.handle
    );
    if (post) Object.assign(post, changes);
  },
  deletePost(state, postIdValue) {
    state.posts = state.posts.filter(
      item => item.id !== postIdValue || item.author?.handle !== state.user.profile.handle
    );
  },
  saveDraft(state, draftData) { state.draft = clone(draftData); },
  addComment(state, postIdValue, body) {
    const post = state.posts.find(item => item.id === postIdValue);
    if (!post) return;
    const profile = state.user.profile;
    post.comments.push({
      id: 'c_' + Date.now(),
      authorId: state.user.id,
      author: { handle: profile.handle, displayName: profile.displayName },
      body,
      createdAt: new Date().toISOString()
    });
    post.commentCount = post.comments.length;
  },
  deleteComment(state, postIdValue, commentId) {
    const post = state.posts.find(item => item.id === postIdValue);
    if (!post) return;
    post.comments = post.comments.filter(
      item => item.id !== commentId || item.authorId !== state.user.id
    );
    post.commentCount = post.comments.length;
  },
  openConversation(state, handleValue) {
    state.conversations[handleValue] ??= [];
  },
  sendMessage(state, handleValue, message) {
    this.openConversation(state, handleValue);
    state.conversations[handleValue].push({
      id: 'm_' + Date.now(),
      senderId: state.user.id,
      body: message.body || '[Attachment]',
      mediaUrl: message.mediaUrl || '',
      mine: true,
      createdAt: new Date().toISOString(),
      time: 'Just now'
    });
  },
  addReport(state, report) { state.reports.unshift(report); },
  blockUser(state, handleValue) {
    if (!state.blocked.includes(handleValue)) state.blocked.push(handleValue);
    state.following = state.following.filter(item => item !== handleValue);
  },
  unblockUser(state, handleValue) {
    state.blocked = state.blocked.filter(item => item !== handleValue);
  },
  resolveReport(state, id, status = 'reviewed') {
    const rep = state.reports.find(item => item.id === id);
    if (rep) rep.status = status;
  }
};
