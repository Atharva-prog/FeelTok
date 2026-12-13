'use strict';

// Navigation and event handlers aligned with FeelTok backend schemas & endpoints.
function navigate(p) {
  modal = null;
  authError = '';
  if (p === 'profile') profileTarget = myHandle();
  if (p === 'editProfile') editProfile = clone(db.user.profile);
  page = p;
  render();
  window.scrollTo(0, 0);
}

function commit() {
  save();
  render();
}

async function syncFeedFromApi() {
  if (!apiMode) return;
  try {
    const params = tab === 'all' ? {} : tab === 'following' ? { filter: 'following' } : { vibe: tab };
    const res = await apiClient.getFeed(params);
    if (Array.isArray(res?.items)) {
      db.posts = res.items;
      save();
      render();
    }
  } catch {
    // Keep current view if network unavailable
  }
}

async function publish() {
  if (!draft.caption.trim() && !draft.mediaUrl && !draft.text.trim()) {
    toast('Add a caption, text or photo first.');
    return;
  }
  const combinedCaption = draft.text.trim()
    ? `${draft.text.trim()}\n${draft.caption.trim()}`.trim()
    : draft.caption.trim();

  if (apiMode) {
    try {
      await apiClient.createPost({
        caption: combinedCaption,
        vibe: draft.vibe || 'cozy',
        visibility: draft.visibility || 'public',
        mediaUrl: draft.mediaUrl || null
      });
      await syncFeedFromApi();
    } catch (err) {
      toast(err.message || 'Could not publish post.');
      return;
    }
  } else {
    localService.createPost(db, { ...draft, caption: combinedCaption });
  }

  draft = { caption: '', text: '', vibe: 'cozy', visibility: 'public', mediaUrl: '', filter: 'Original', audio: '' };
  tab = 'all';
  save();
  navigate('home');
  toast(apiMode ? 'Post published!' : 'Post shared in demo mode.');
}

function currentPost() {
  return db.posts.find(p => p.id === postId);
}

function refocus(id, position) {
  const el = document.getElementById(id);
  if (el) {
    el.focus();
    el.setSelectionRange(position, position);
  }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const a = b.dataset.action;
  const v = b.dataset.value;

  switch (a) {
    case 'go':
      navigate(v);
      break;

    case 'demo':
      apiMode = false;
      localService.startSession(db);
      save();
      navigate('home');
      break;

    case 'logout':
      if (apiMode) {
        apiClient.logout().catch(() => {});
        apiClient.http.setAccessToken(null);
      }
      apiMode = false;
      localService.endSession(db);
      save();
      navigate('login');
      break;

    case 'oauth':
      window.location.href = 'http://localhost:4000/api/auth/google';
      break;

    case 'toggleInterest':
      interests = interests.includes(v) ? interests.filter(x => x !== v) : [...interests, v];
      render();
      break;

    case 'setMood': {
      const selectedVibe = ['melancholy', 'anxious', 'calm', 'cozy', 'hype'][selectedMood];
      if (interests.length < 3) {
        toast('Choose at least 3 vibe interests.');
        break;
      }
      localService.setVibe(db, selectedVibe);
      localService.saveInterests(db, interests);
      if (apiMode) {
        try {
          await apiClient.updateMe({ currentVibe: selectedVibe });
          await apiClient.saveInterests(interests);
        } catch {
          // Ignore sync error
        }
      }
      save();
      navigate('ready');
      break;
    }

    case 'feedFilter':
      tab = v;
      navigate('home');
      syncFeedFromApi();
      break;

    case 'searchTab':
      searchTab = v;
      render();
      break;

    case 'alertTab':
      alertTab = v;
      render();
      break;

    case 'person':
      profileTarget = v;
      page = 'profile';
      modal = null;
      render();
      window.scrollTo(0, 0);
      break;

    case 'follow': {
      const targetPerson = getPerson(v);
      if (apiMode && targetPerson.userId) {
        try {
          if (db.following.includes(v)) await apiClient.unfollow(targetPerson.userId);
          else await apiClient.follow(targetPerson.userId);
        } catch {
          // Fallback to local toggle
        }
      }
      localService.toggleFollow(db, v);
      commit();
      break;
    }

    case 'followers':
      followTab = v;
      navigate('followers');
      break;

    case 'followTab':
      followTab = v;
      render();
      break;

    case 'detail':
      postId = v;
      navigate('detail');
      break;

    case 'like': {
      const p = db.posts.find(item => item.id === v);
      if (!p) break;
      const nextReaction = p.myReaction ? '' : 'heart';
      if (apiMode) {
        try {
          if (nextReaction) await apiClient.reactToPost(p.id, nextReaction);
          else await apiClient.removeReaction(p.id);
        } catch {
          // Continue local optimistic update
        }
      }
      localService.setReaction(db, p.id, nextReaction);
      commit();
      break;
    }

    case 'react': {
      const p = currentPost();
      if (!p) break;
      const nextReaction = p.myReaction === v ? '' : v;
      if (apiMode) {
        try {
          if (nextReaction) await apiClient.reactToPost(p.id, nextReaction);
          else await apiClient.removeReaction(p.id);
        } catch {
          // Continue local optimistic update
        }
      }
      localService.setReaction(db, p.id, nextReaction);
      commit();
      break;
    }

    case 'deleteComment':
      localService.deleteComment(db, postId, v);
      commit();
      break;

    case 'draftVibe':
      draft.vibe = v;
      render();
      break;

    case 'filter':
      draft.filter = v;
      render();
      break;

    case 'pick':
      document.getElementById(v)?.click();
      break;

    case 'saveDraft':
      localService.saveDraft(db, draft);
      save();
      navigate('home');
      toast('Draft saved. Open New post to continue.');
      break;

    case 'publish':
      publish();
      break;

    case 'profileVibe':
      editProfile.currentVibe = v;
      render();
      break;

    case 'saveProfile':
      if (!editProfile.displayName.trim() || !editProfile.handle.trim() || !/^[a-zA-Z0-9_]{3,30}$/.test(editProfile.handle)) {
        toast('Enter a display name and valid handle (3–30 letters, numbers, or underscores).');
        break;
      }
      editProfile.handle = editProfile.handle.toLowerCase();
      if (people.some(p => p.handle === editProfile.handle && p.userId !== db.user.id)) {
        toast('That handle is already in use.');
        break;
      }
      if (apiMode) {
        try {
          await apiClient.updateMe({
            displayName: editProfile.displayName,
            bio: editProfile.bio,
            avatarUrl: editProfile.avatarUrl,
            currentVibe: editProfile.currentVibe
          });
        } catch (err) {
          toast(err.message || 'Could not update profile.');
          break;
        }
      }
      localService.updateProfile(db, editProfile);
      save();
      navigate('profile');
      toast('Profile updated.');
      break;

    case 'postMenu': {
      postId = v;
      const p = currentPost();
      if (!p) break;
      const authorHandle = p.author?.handle || myHandle();
      modal = authorHandle === myHandle()
        ? { type: 'postMenu' }
        : { type: 'report', target: authorHandle, postId: p.id };
      reason = 'Spam';
      render();
      break;
    }

    case 'editCurrent':
      if ((currentPost()?.author?.handle || myHandle()) === myHandle()) {
        editPost = clone(currentPost());
        navigate('editPost');
      }
      break;

    case 'editVibe':
      editPost.vibe = v;
      render();
      break;

    case 'editVisibility':
      editPost.visibility = v;
      render();
      break;

    case 'savePost':
      if (apiMode) {
        try {
          await apiClient.updatePost(postId, {
            caption: editPost.caption,
            vibe: editPost.vibe,
            visibility: editPost.visibility
          });
        } catch (err) {
          toast(err.message || 'Could not update post.');
          break;
        }
      }
      localService.updatePost(db, postId, editPost);
      save();
      navigate('detail');
      toast('Post updated.');
      break;

    case 'deletePost':
      modal = { type: 'confirm', target: v };
      render();
      break;

    case 'confirmDelete':
      if (apiMode) {
        try {
          await apiClient.deletePost(v);
        } catch {
          // Ignore error in demo fallback
        }
      }
      localService.deletePost(db, v);
      save();
      navigate('home');
      toast('Post deleted.');
      break;

    case 'tag':
      searchQ = v;
      searchTab = 'posts';
      render();
      break;

    case 'chat':
      if (db.blocked.includes(v)) {
        toast('This user is blocked.');
        break;
      }
      chatTarget = v;
      localService.openConversation(db, v);
      navigate('chat');
      break;

    case 'newChat':
      modal = { type: 'newChat' };
      render();
      break;

    case 'reportUser':
      modal = { type: 'report', target: v };
      reason = 'Spam';
      render();
      break;

    case 'reason':
      reason = v;
      render();
      break;

    case 'submitReport': {
      const targetType = modal.postId ? 'post' : 'user';
      const targetId = modal.postId || getPerson(modal.target).userId || modal.target;
      if (apiMode) {
        try {
          await apiClient.submitReport({ targetType, targetId, reason });
        } catch {
          // Fallback to local
        }
      }
      localService.addReport(db, {
        id: 'rep_' + Date.now(),
        targetType,
        targetId,
        reason,
        status: 'pending',
        reporter: { profile: { handle: myHandle() } },
        createdAt: new Date().toISOString()
      });
      modal = null;
      commit();
      toast('Report submitted.');
      break;
    }

    case 'block': {
      const targetPerson = getPerson(modal.target);
      if (apiMode && targetPerson.userId) {
        apiClient.blockUser(targetPerson.userId).catch(() => {});
      }
      localService.blockUser(db, modal.target);
      save();
      navigate('home');
      toast('User blocked.');
      break;
    }

    case 'close':
      modal = null;
      render();
      break;

    case 'audio':
      modal = { type: 'audio' };
      render();
      break;

    case 'selectAudio':
      draft.audio = v === 'No audio' ? '' : v;
      modal = null;
      render();
      break;

    case 'adminTab':
      adminTab = v;
      render();
      break;

    case 'review':
      modal = { type: 'review', target: v };
      render();
      break;

    case 'resolve': {
      const status = v || 'reviewed';
      if (apiMode) {
        apiClient.updateAdminReport(modal.target, {
          status,
          removeTarget: status === 'removed'
        }).catch(() => {});
      }
      localService.resolveReport(db, modal.target, status);
      modal = null;
      commit();
      toast(`Report marked ${status}.`);
      break;
    }
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  switch (t.id) {
    case 'moodRange':
      selectedMood = Number(t.value);
      $('#face').textContent = ['🌧️', '🫧', '🌊', '☕', '🔥'][selectedMood];
      $('#moodLabel').textContent = ['Melancholy', 'Reflective', 'Calm', 'Cozy', 'Hype'][selectedMood];
      break;

    case 'searchQ':
      searchQ = t.value;
      {
        const pos = t.selectionStart;
        render();
        refocus(t.id, pos);
      }
      break;

    case 'messageQ':
      messageQ = t.value;
      {
        const pos = t.selectionStart;
        render();
        refocus(t.id, pos);
      }
      break;

    case 'draftCaption':
      draft.caption = t.value;
      break;

    case 'draftText':
      draft.text = t.value;
      {
        const a = $('.artword');
        if (a) a.textContent = t.value || 'Your text here';
        else render();
      }
      break;

    case 'profileBio':
      editProfile.bio = t.value;
      break;

    case 'editCaption':
      editPost.caption = t.value;
      break;

    case 'visibility':
      draft.visibility = t.value;
      break;

    default:
      if (page === 'editProfile' && t.name === 'displayName') editProfile.displayName = t.value;
      if (page === 'editProfile' && t.name === 'handle') editProfile.handle = t.value.replace(/^@/, '');
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'visibility') {
    draft.visibility = t.value;
    return;
  }
  if (t.type !== 'file' || !t.files?.length) return;
  const file = t.files[0];
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    toast('Choose a JPEG, PNG, WebP, or GIF image under 5 MB.');
    return;
  }
  if (t.id === 'profilePhoto' && !['image/jpeg', 'image/png'].includes(file.type)) {
    toast('Choose a JPG or PNG.');
    return;
  }
  const originalPage = page;
  const originalChat = chatTarget;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', 0.75);
      if (page !== originalPage) return;
      if (t.id === 'profilePhoto') editProfile.avatarUrl = data;
      else if (t.id === 'chatMedia') {
        if (chatTarget !== originalChat) return;
        localService.sendMessage(db, chatTarget, { mediaUrl: data });
        save();
      } else {
        draft.mediaUrl = data;
      }
      render();
    };
    img.onerror = () => toast('This image could not be opened.');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const data = new FormData(form);

  if (form.id === 'authForm') {
    if (page === 'reset') {
      toast('Password reset is not available yet. No email was sent.');
      return;
    }
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    if (password.length < 8) {
      authError = 'Use at least 8 characters.';
      render();
      return;
    }

    try {
      const payload = page === 'signup'
        ? {
            email,
            password,
            handle: String(data.get('handle') || '').trim().toLowerCase(),
            displayName: String(data.get('displayName') || '').trim()
          }
        : { email, password };

      const res = page === 'signup' ? await apiClient.register(payload) : await apiClient.login(payload);
      apiClient.http.setAccessToken(res.accessToken);
      apiMode = true;
      db.user = res.user;
      db.session = true;
      await syncFeedFromApi();
      save();
      navigate(page === 'signup' || (res.user?.interests || []).length < 3 ? 'vibe' : 'home');
      toast('Signed in to FeelTok server.');
      return;
    } catch (err) {
      if (err.status) {
        authError = err.message || 'Authentication failed.';
        render();
        return;
      }
      // Server offline -> allow offline demo session
      apiMode = false;
      localService.startSession(db);
      save();
      navigate(page === 'signup' ? 'vibe' : 'home');
      toast('Server offline — started local demo session.');
      return;
    }
  }

  if (form.id === 'commentForm') {
    const body = String(data.get('comment') || '').trim();
    if (!body) return;
    if (apiMode) {
      apiClient.addComment(postId, body).catch(() => {});
    }
    localService.addComment(db, postId, body);
    commit();
  }

  if (form.id === 'chatForm') {
    const body = String(data.get('message') || '').trim();
    if (!body) return;
    localService.sendMessage(db, chatTarget, { body });
    commit();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal) {
    modal = null;
    render();
  }
});

// Direct access to reference screens for team review; no admin privileges implied.
const initialScreen = new URLSearchParams(window.location.search).get('screen');
if (['admin', 'offline'].includes(initialScreen)) page = initialScreen;
render();
