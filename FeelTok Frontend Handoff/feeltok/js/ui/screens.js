'use strict';

// Page templates aligned with @feeltok/shared and server/src/routes/*.
function auth() {
  const login = page === 'login';
  const reset = page === 'reset';
  const signup = page === 'signup';
  return `<main id="main" class="auth">${brand()}<div class="hero stack"><span class="eyebrow">Find your wavelength</span><h1>${
    reset ? 'Reset your password' : login ? 'Welcome back' : 'Share how you feel, not just what you do.'
  }</h1><p class="muted">${
    reset
      ? 'Enter your email address.'
      : login
        ? 'Log in to see how everyone is feeling.'
        : 'Sign up in a minute and find people on your wavelength.'
  }</p></div><form class="card stack" id="authForm">${field('Email', 'email', '', 'email', 'you@example.com', true)}${
    signup ? field('Handle', 'handle', '', 'text', 'maya_glow', true) + field('Display name', 'displayName', '', 'text', 'Maya Lin', true) : ''
  }${reset ? '' : field('Password', 'password', '', 'password', 'At least 8 characters', true)}${
    authError ? `<p class="error">${esc(authError)}</p>` : ''
  }${login ? goBtn('Forgot password?', 'reset', 'plain') : ''}<button class="primary" type="submit">${
    reset ? 'Request reset' : login ? 'Log in' : 'Continue with email'
  }</button>${reset ? '' : btn('Continue with Google', 'oauth', 'Google', 'wide')}</form><div class="center">${
    goBtn(
      reset ? 'Back to log in' : login ? 'New here? Sign up' : 'Already have an account? Log in',
      login ? 'signup' : 'login',
      'plain'
    )
  }<p class="muted mini">Connected mode &amp; offline demo supported</p>${btn('Explore demo', 'demo', '', 'wide')}</div></main>`;
}

function mood() {
  const moods = ['Melancholy', 'Reflective', 'Calm', 'Cozy', 'Hype'];
  const faces = ['🌧️', '🫧', '🌊', '☕', '🔥'];
  return `<main id="main" class="auth center">${brand()}<h1>How do you feel today?</h1><p class="muted">Pick your current mood and at least 3 feed vibes.</p><div class="vibeorb" id="face">${faces[selectedMood]}</div><div class="stack"><h2 id="moodLabel">${moods[selectedMood]}</h2><input aria-label="Mood" id="moodRange" type="range" min="0" max="4" value="${selectedMood}"><div class="scale">${moods.map(x => `<span>${x}</span>`).join('')}</div></div><div class="stack"><h3>Pick 3+ interests (${interests.length}/3+)</h3><div class="chips">${vibes.map(v => btn(`${vibeEmoji(v)} ${vibeLabel(v)}`, 'toggleInterest', v, 'chip ' + (interests.includes(v) ? 'active' : ''))).join('')}</div></div>${btn('Set my vibe', 'setMood', '', 'primary wide')}${goBtn('Skip for now', 'ready', 'plain')}</main>`;
}

function ready() {
  return `<main class="auth" id="main">${brand()}<div class="card stack"><span class="eyebrow">All set</span><h1>Your Feed Is Ready!</h1><p class="muted">Built from your current vibe and ${interests.length} interests. Change them anytime.</p></div><h3>What is included</h3><div class="tilegrid">${[...interests, 'Following'].map(v => `<div class="art"><span class="artword">${esc(vibeLabel(v))}</span></div>`).join('')}</div>${goBtn('Open my feed', 'home', 'primary wide')}</main>`;
}

function home() {
  const me = db.user.profile;
  const posts = db.posts.filter(
    p =>
      !db.blocked.includes(p.author?.handle) &&
      (p.author?.handle === me.handle || p.visibility !== 'private') &&
      (tab === 'all' || (tab === 'following' ? db.following.includes(p.author?.handle) : p.vibe === tab))
  );

  const feedLabel = v => (v === 'all' ? 'For you' : v === 'following' ? 'Following' : vibeLabel(v));

  return `<header class="topbar"><div><h1>Hey, ${esc((me.displayName || 'Friend').split(' ')[0])}</h1><p class="muted">Your vibe today: <b class="gold">${esc(vibeLabel(me.currentVibe))}</b></p></div>${goBtn(icon('Messages'), 'messages', 'plain')}${btn(avatar(me.handle), 'person', me.handle, 'plain')}</header><div class="stack">${chip(['following', 'all', 'calm', 'hype', 'cozy', 'inspired'], tab, 'feedFilter', feedLabel)}<div class="feed">${posts.map(postCard).join('') || '<div class="card empty"><h2>No posts yet</h2><p class="muted">Try another vibe or create a post.</p></div>'}</div></div>`;
}

function create() {
  return `${top('New post', 'home', btn('Post', 'publish', '', 'primary'))}<div class="stack"><div class="upload">${
    draft.mediaUrl
      ? `<img src="${esc(draft.mediaUrl)}" alt="Selected media">`
      : '<div class="stack"><span style="font-size:36px">＋</span><b>Camera / gallery pick</b><small>Choose an image (max 5 MB) to share your vibe</small></div>'
  }</div><div class="row">${btn('Camera', 'pick', 'camera')}${btn('Gallery', 'pick', 'media')}${btn('Edit media', 'go', 'editor')}</div><input type="file" id="media" accept="image/jpeg,image/png,image/webp,image/gif"><input type="file" id="camera" accept="image/jpeg,image/png,image/webp,image/gif" capture="environment"><label class="field">Caption<textarea id="draftCaption" placeholder="Write a caption…">${esc(draft.caption)}</textarea></label><h3>How are you feeling?</h3>${chip(vibes, draft.vibe, 'draftVibe', vibeLabel)}<label class="field">Visibility<select id="visibility">${VISIBILITY_OPTIONS.map(v => `<option value="${v.id}" ${draft.visibility === v.id ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>${goBtn('Next: edit post', 'editor', 'primary wide')}${btn('Save draft', 'saveDraft')}</div>`;
}

function editor() {
  return `${top('Edit', 'create', goBtn('Next', 'create', 'primary'))}<div class="stack">${art({ ...draft, text: draft.text || 'Your text here' })}<label class="field">Text overlay<input id="draftText" value="${esc(draft.text)}" placeholder="Your text here"></label><h3>Filters</h3>${chip(['Original', 'Mono', 'Violet', 'Warm'], draft.filter, 'filter')}<div class="card row"><div class="grow"><h3>Add background audio</h3><small>${esc(draft.audio || 'Choose a sound')}</small></div>${btn('Browse', 'audio')}</div><label class="field">Caption<textarea id="draftCaption">${esc(draft.caption)}</textarea></label><div class="row">${btn('Save draft', 'saveDraft', '', 'grow')}${btn('Post', 'publish', '', 'primary grow')}</div></div>`;
}

function profile() {
  const p = getPerson(profileTarget);
  const self = isOwnHandle(profileTarget);
  const posts = db.posts.filter(x => (x.author?.handle || x.author) === profileTarget);
  return `<div class="stack"><div class="row between"><h1>Profile</h1>${self ? goBtn('Edit profile', 'editProfile') : goBtn('Back', 'search', 'plain')}</div><div class="card stack"><div class="row">${avatar(profileTarget, true)}<div class="grow"><h2>${esc(p.displayName)}</h2><p class="muted">@${esc(p.handle)}</p><p class="gold mini">Feeling ${esc(vibeLabel(p.currentVibe))}</p></div>${self ? '' : btn(icon('More'), 'reportUser', profileTarget, 'plain')}</div><p>${esc(p.bio || 'Sharing little moments and good energy.')}</p><div class="stats"><div><strong>${posts.length}</strong><small>Posts</small></div>${btn(`<strong>${self ? 0 : '2.4k'}</strong><small>Followers</small>`, 'followers', 'Followers')}${btn(`<strong>${self ? db.following.length : 310}</strong><small>Following</small>`, 'followers', 'Following')}</div><div class="row">${self ? goBtn('Edit profile', 'editProfile', 'primary grow') : btn(db.following.includes(profileTarget) ? 'Following' : 'Follow', 'follow', profileTarget, 'primary grow')}${self ? goBtn('Messages', 'messages', 'grow') : btn('Message', 'chat', profileTarget, 'grow')}</div></div><h3>Posts</h3><div class="tilegrid">${posts.map(x => btn(art(x), 'detail', x.id, 'plain artbutton')).join('') || '<p class="muted">No posts yet.</p>'}</div>${self ? `<div class="row wrap">${btn('Log out', 'logout', '', 'plain')}</div>` : ''}</div>`;
}

function editProfileView() {
  const p = editProfile;
  return `${top('Edit profile', 'profile', btn('Save', 'saveProfile', '', 'primary'))}<div class="stack"><div class="center">${
    p.avatarUrl ? `<span class="avatar large" style="margin:auto"><img src="${esc(p.avatarUrl)}" alt="Profile preview"></span>` : avatar(myHandle(), true)
  }<p>${btn('Change photo', 'pick', 'profilePhoto', 'plain')}</p><small>JPG or PNG, up to 5 MB</small></div><input type="file" id="profilePhoto" accept="image/png,image/jpeg">${field('Display name', 'displayName', p.displayName)}${field('Handle', 'handle', p.handle)}<small>3–30 letters, numbers, or underscores.</small><label class="field">Bio<textarea id="profileBio">${esc(p.bio)}</textarea></label><h3>Current vibe</h3>${chip(vibes, p.currentVibe, 'profileVibe', vibeLabel)}${btn('Save changes', 'saveProfile', '', 'primary wide')}</div>`;
}

function editPostView() {
  const p = editPost;
  return `${top('Edit post', 'detail', btn('Save', 'savePost', '', 'primary'))}<div class="stack">${art(p)}<label class="field">Caption<textarea id="editCaption">${esc(p.caption)}</textarea></label><h3>Vibe</h3>${chip(vibes, p.vibe, 'editVibe', vibeLabel)}<h3>Who can see this?</h3>${chip(VISIBILITY_OPTIONS.map(v => v.id), p.visibility || 'public', 'editVisibility', visibilityLabel)}${btn('Save changes', 'savePost', '', 'primary wide')}${btn('Delete post', 'deletePost', p.id, 'danger wide')}</div>`;
}

function search() {
  const q = searchQ.trim().toLowerCase();
  const match = s => String(s || '').toLowerCase().includes(q);
  const sections = [];
  const tabLabel = t => t.charAt(0).toUpperCase() + t.slice(1);

  if (['top', 'people'].includes(searchTab)) {
    sections.push(`<h3>People</h3><div class="card">${people.filter(p => !db.blocked.includes(p.handle) && match(p.displayName + ' ' + p.handle)).map(personRow).join('') || '<p class="muted">No people found.</p>'}</div>`);
  }
  if (['top', 'hashtags'].includes(searchTab)) {
    sections.push(`<h3>Hashtags</h3>${sampleTags.filter(match).map(t => btn(`<b>${t}</b><p class="muted mini">Hashtag</p>`, 'tag', t, 'card wide')).join('')}`);
  }
  if (['top', 'vibes'].includes(searchTab)) {
    sections.push(`<h3>Vibes</h3>${chip(vibes.filter(v => match(v) || match(vibeLabel(v))), '', 'feedFilter', vibeLabel)}`);
  }
  if (searchTab === 'posts' || (searchTab === 'top' && q)) {
    sections.push(`<h3>Posts</h3>${db.posts.filter(p => !db.blocked.includes(p.author?.handle) && match(p.caption + ' ' + p.vibe + ' ' + p.text)).map(postCard).join('') || '<p class="muted">No matching posts.</p>'}`);
  }
  return `<div class="stack"><h1>Search</h1><input id="searchQ" aria-label="Search people, hashtags, vibes" placeholder="Search people, #hashtags, vibes" value="${esc(searchQ)}">${chip(['top', 'people', 'hashtags', 'vibes', 'posts'], searchTab, 'searchTab', tabLabel)}<div class="stack" id="results">${sections.join('')}</div></div>`;
}

function alerts() {
  const mapType = t => (t === 'follow' ? 'Follows' : t === 'reaction' ? 'Likes' : 'Comments');
  const actionText = n =>
    n.type === 'follow'
      ? 'started following you'
      : n.type === 'reaction'
        ? 'reacted to your post'
        : 'commented on your post';

  return `<div class="stack"><h1>Alerts</h1>${chip(['All', 'Follows', 'Likes', 'Comments'], alertTab, 'alertTab')}${
    db.notifications
      .filter(n => !db.blocked.includes(n.actor?.profile?.handle) && (alertTab === 'All' || mapType(n.type) === alertTab))
      .map(n => {
        const actorHandle = n.actor?.profile?.handle || 'someone';
        return `<div class="card row">${btn(avatar(actorHandle), 'person', actorHandle, 'plain')}<div class="grow"><b>@${esc(actorHandle)}</b><p class="muted mini">${esc(actionText(n))}</p></div>${!n.readAt ? '<b class="gold mini">New</b>' : ''}</div>`;
      })
      .join('') || '<p class="muted">No alerts yet.</p>'
  }</div>`;
}

function followers() {
  return `${top('@' + handle(profileTarget), 'profile')}<div class="stack">${chip(['Followers', 'Following'], followTab, 'followTab')}<div class="card">${people.filter(p => !db.blocked.includes(p.handle) && (followTab === 'Followers' || db.following.includes(p.handle))).map(personRow).join('')}</div></div>`;
}

function detail() {
  const p = db.posts.find(x => x.id === postId);
  if (!p) return '<div class="empty">Post unavailable.</div>';
  const authorHandle = p.author?.handle || myHandle();
  return `${top('Post', 'home', btn(icon('More'), 'postMenu', p.id, 'plain'))}<div class="stack"><article class="post">${art(p)}<div class="postfoot"><b>@${esc(handle(authorHandle))} <span class="gold">Feeling ${esc(vibeLabel(p.vibe))}</span></b><p>${esc(p.caption)}</p></div></article>${chip(REACTION_OPTIONS.map(r => r.id), p.myReaction, 'react', reactionLabel)}<h3>Comments</h3><div class="card stack">${
    p.comments
      .map(c => {
        const cHandle = c.author?.handle || myHandle();
        return `<div class="row">${avatar(cHandle)}<div class="grow"><b>@${esc(handle(cHandle))}</b><p class="muted">${esc(c.body)}</p></div>${c.authorId === db.user.id ? btn('Delete', 'deleteComment', c.id, 'danger plain') : ''}</div>`;
      })
      .join('') || '<p class="muted">Be the first to comment.</p>'
  }</div><form id="commentForm" class="composer"><input name="comment" aria-label="Add a comment" placeholder="Add a comment…" required><button class="primary">Send</button></form></div>`;
}

function messages() {
  return `${top('Messages', 'home', btn('New', 'newChat', '', 'primary'))}<div class="stack"><input id="messageQ" aria-label="Search messages" placeholder="Search messages" value="${esc(messageQ)}"><div class="card" id="messageList">${
    Object.entries(db.conversations)
      .filter(([h]) => !db.blocked.includes(h) && h.includes(messageQ.toLowerCase()))
      .map(([h, ms]) => `<button class="person row wide plain" data-action="chat" data-value="${esc(h)}">${avatar(h)}<span class="grow" style="text-align:left"><b>@${esc(h)}</b><p class="muted mini">${esc(ms[ms.length - 1]?.body || 'Photo')}</p></span><small>${esc(ms[ms.length - 1]?.time || '')}</small></button>`)
      .join('') || '<p class="muted">No conversations found.</p>'
  }</div></div>`;
}

function chat() {
  const ms = db.conversations[chatTarget] || [];
  return `${top('@' + chatTarget, 'messages', btn(icon('More'), 'reportUser', chatTarget, 'plain'))}<div class="chat card"><p class="center muted mini">Today</p>${
    ms.map(m => `<div class="bubble ${m.mine ? 'mine' : ''}">${m.mediaUrl ? `<img src="${esc(m.mediaUrl)}" alt="Message attachment">` : esc(m.body)}<p class="mini muted">${esc(m.time || '')}</p></div>`).join('')
  }</div><input id="chatMedia" type="file" accept="image/*"><form id="chatForm" class="composer">${btn('+', 'pick', 'chatMedia')}<input name="message" aria-label="Message" placeholder="Message…" required><button class="primary">Send</button></form>`;
}

function offline() {
  return `<div class="stack"><h1>FeelTok</h1>${chip(['following', 'all', 'calm'], 'all', 'feedFilter', v => (v === 'all' ? 'For you' : v === 'following' ? 'Following' : vibeLabel(v)))}<div class="empty"><div class="vibeorb" style="width:110px;font-size:32px">⌁</div><h2>Cannot load your feed</h2><p class="muted">Check your connection and try again.</p>${goBtn('Retry', 'home', 'primary')}</div></div>`;
}

function admin() {
  return `<main id="main" class="admin"><div class="row between">${brand()}${goBtn('Back to app', 'home')}</div><div class="adminlayout"><nav class="nav" aria-label="Admin preview">${['Dashboard', 'Reports', 'Users', 'Posts', 'AuditLogs'].map(t => btn(t, 'adminTab', t, t === adminTab ? 'active' : '')).join('')}</nav><div class="stack"><div class="row between"><h1>${adminTab}</h1><span class="gold mini">${apiMode ? 'Connected to /api/admin' : 'PROTOTYPE · demo data'}</span></div><div class="metrics">${[['Users', people.length], ['Pending reports', db.reports.filter(r => r.status === 'pending').length], ['Posts', db.posts.length], ['Role', db.user.role]].map(([n, v]) => `<div class="card"><small>${n}</small><strong>${v}</strong></div>`).join('')}</div>${
    ['Dashboard', 'Reports'].includes(adminTab)
      ? `<div class="card tablewrap"><table><thead><tr>${['Target', 'Reason', 'Reporter', 'Status', 'Action'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${db.reports.map(r => `<tr><td>${esc(r.targetType)}: ${esc(r.targetId)}</td><td>${esc(r.reason)}</td><td>@${esc(r.reporter?.profile?.handle || 'user')}</td><td>${esc(r.status)}</td><td>${btn('Review', 'review', r.id)}</td></tr>`).join('')}</tbody></table></div>`
      : adminTab === 'Users'
        ? `<div class="card">${people.map(p => `<div class="person row">${avatar(p.handle)}<b>${esc(p.displayName)}</b><small>@${esc(p.handle)}</small></div>`).join('')}</div>`
        : adminTab === 'Posts'
          ? `<div class="card">${db.posts.map(p => `<div class="person">${esc(p.caption)} · @${esc(handle(p.author?.handle))}</div>`).join('')}</div>`
          : '<div class="card"><p class="muted">Audit logs appear from GET /api/admin/stats when connected as an admin user.</p></div>'
  }</div></div></main>`;
}
