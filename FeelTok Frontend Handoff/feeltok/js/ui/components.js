'use strict';

// Shared DOM and rendering helpers. Escape user-provided text before rendering.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const icons = {
  Home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
  Search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  Create: '<path d="M12 5v14M5 12h14"/>',
  Alerts: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  Me: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  Messages: '<path d="M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l1.8-5A9 9 0 1 1 21 11z"/>',
  Heart: '<path d="M20.8 8.6c0 4-8.8 9.4-8.8 9.4S3.2 12.6 3.2 8.6a4.7 4.7 0 0 1 8.8-2 4.7 4.7 0 0 1 8.8 2z"/>',
  More: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};

const icon = n =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n] || icons.More}</svg>`;

const btn = (label, action, value = '', cls = '') =>
  `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}">${label}</button>`;

const goBtn = (label, target, cls = '') => btn(label, 'go', target, cls);

const chip = (list, active, action, labelFn = v => v) =>
  `<div class="chips">${list.map(v => btn(esc(labelFn(v)), action, v, 'chip ' + (v === active ? 'active' : ''))).join('')}</div>`;

const field = (label, name, value = '', type = 'text', placeholder = '', required = false) =>
  `<label class="field">${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''}></label>`;

const avatar = (h, large = false) => {
  const p = getPerson(h);
  const nameText = p.displayName || p.handle || 'F';
  return `<span class="avatar ${large ? 'large' : ''}" aria-hidden="true">${
    p.avatarUrl
      ? `<img src="${esc(p.avatarUrl)}" alt="">`
      : esc(nameText.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase())
  }</span>`;
};

const brand = () => `<div class="brand"><span class="brandmark">✳</span>FeelTok<span class="gold">.</span></div>`;

const toast = msg => {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
};

const top = (title, back = 'home', right = '') =>
  `<header class="topbar">${goBtn('‹ Back', back, 'plain')}<h2>${esc(title)}</h2>${right || '<span style="width:55px"></span>'}</header>`;

const nav = (mobile = false) =>
  `<nav aria-label="${mobile ? 'Mobile' : 'Main'} navigation" class="${mobile ? 'mobile-nav' : 'nav'}">${
    [['Home', 'home'], ['Search', 'search'], ['Create', 'create'], ['Alerts', 'alerts'], ['Me', 'profile'], ...(!mobile ? [['Messages', 'messages']] : [])]
      .map(([n, p]) => goBtn(`${icon(n)}<span>${n === 'Create' ? 'New post' : n}</span>`, p, `${p === page ? 'active' : ''} ${p === 'create' ? 'create' : ''}`))
      .join('')
  }</nav>`;

const shell = content => {
  const me = db.user.profile;
  return `<div class="shell"><aside class="sidebar">${brand()}${nav()}<div class="sidebottom stack"><div class="row">${avatar(me.handle)}<div><b>${esc(me.displayName)}</b><p class="muted mini">@${esc(me.handle)}</p></div></div>${btn('Log out', 'logout', '', 'plain')}</div></aside><main class="main" id="main">${content}</main><aside class="aside"><div class="card stack"><span class="eyebrow">Your vibe today</span><h2>${esc(vibeLabel(me.currentVibe))} <span class="gold">${vibeEmoji(me.currentVibe)}</span></h2><p class="muted mini">Make your feed feel like you.</p>${goBtn('Change my vibe', 'vibe', 'wide')}</div><div class="card stack"><h3>Explore your wavelength</h3>${chip(['calm', 'cozy', 'hype', 'inspired'], tab, 'feedFilter', vibeLabel)}<div class="divider"></div><p class="muted mini">A little kindness goes a long way. Share how you feel, not just what you do.</p></div></aside>${nav(true)}</div>`;
};

const art = p =>
  `<div class="art ${p.filter && p.filter !== 'Original' ? 'filter-' + p.filter.toLowerCase() : ''}" data-vibe="${esc(p.vibe)}">${
    p.mediaUrl ? `<img src="${esc(p.mediaUrl)}" alt="Post image">` : ''
  }${p.text ? `<div class="artword">${esc(p.text)}</div>` : ''}</div>`;

const postCard = p => {
  const authorHandle = p.author?.handle || p.author || myHandle();
  const commentCount = p.commentCount ?? (p.comments ? p.comments.length : 0);
  const reacted = Boolean(p.myReaction);
  const reactionText = p.myReaction ? reactionLabel(p.myReaction) : 'Heart';
  return `<article class="post"><div class="posthead row">${btn(avatar(authorHandle), 'person', authorHandle, 'plain')}<div class="grow"><b>@${esc(handle(authorHandle))}</b><p class="muted mini">Feeling <span class="gold">${esc(vibeLabel(p.vibe))}</span></p></div>${btn(icon('More'), 'postMenu', p.id, 'plain')}</div>${btn(art(p), 'detail', p.id, 'plain wide artbutton')}<div class="postfoot"><div class="row between"><button type="button" class="like-button ${reacted ? 'active' : ''}" data-action="like" data-value="${esc(p.id)}" aria-pressed="${reacted}" aria-label="${reacted ? 'Remove reaction' : 'React to post'}">${icon('Heart')} ${esc(reactionText)}</button>${btn(`${icon('Messages')} ${commentCount} comments`, 'detail', p.id)}<span class="muted mini">${esc(visibilityLabel(p.visibility || 'public'))}</span></div><p>${esc(p.caption)}</p></div></article>`;
};

const personRow = p =>
  `<div class="person row">${btn(avatar(p.handle), 'person', p.handle, 'plain')}<div class="grow">${btn(`<b>${esc(p.displayName)}</b>`, 'person', p.handle, 'plain')}<p class="muted mini">@${esc(p.handle)}</p></div>${btn(db.following.includes(p.handle) ? 'Following' : 'Follow', 'follow', p.handle, 'chip ' + (db.following.includes(p.handle) ? 'active' : ''))}</div>`;
