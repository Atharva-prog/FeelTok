'use strict';

// Render the current page, then any active dialog.
function render() {
  const views = {
    signup: auth,
    login: auth,
    reset: auth,
    vibe: mood,
    ready,
    home,
    create,
    editor,
    profile,
    editProfile: editProfileView,
    editPost: editPostView,
    search,
    alerts,
    followers,
    detail,
    messages,
    chat,
    offline,
    admin
  };
  const view = (views[page] || home)();
  $('#app').innerHTML =
    (['signup', 'login', 'reset', 'vibe', 'ready', 'admin'].includes(page) ? view : shell(view)) +
    (modal ? modalView() : '');
}

function modalView() {
  const m = modal;
  let content = '';
  if (m.type === 'report') {
    content = `<h2>Report or block @${esc(m.target)}</h2><h3>Reason</h3>${chip(['Spam', 'Harassment', 'Nudity', 'Hate', 'Other'], reason, 'reason')}${btn('Submit report', 'submitReport', '', 'primary wide')}<p class="muted mini">Blocking hides their content and stops interaction.</p>${btn('Block @' + esc(m.target), 'block', '', 'danger wide')}`;
  }
  if (m.type === 'postMenu') {
    content = `<h2>Post options</h2>${btn('Edit post', 'editCurrent', '', 'wide')}`;
  }
  if (m.type === 'newChat') {
    content = `<h2>New message</h2>${people.filter(p => !db.blocked.includes(p.handle)).map(p => btn('@' + esc(p.handle), 'chat', p.handle, 'wide')).join('')}`;
  }
  if (m.type === 'audio') {
    content = `<h2>Choose a sound</h2><p class="muted mini">Audio playback is not available yet.</p>${['Ambient', 'Soft piano', 'Lo-fi', 'No audio'].map(a => btn(a, 'selectAudio', a, 'wide')).join('')}`;
  }
  if (m.type === 'review') {
    const rep = db.reports.find(r => r.id === m.target);
    content = `<h2>Review report</h2><p>${esc(rep?.targetType || '')} · ${esc(rep?.reason || '')}</p><div class="row">${btn('Review', 'resolve', 'reviewed', 'grow')}${btn('Dismiss', 'resolve', 'dismissed', 'grow')}${btn('Remove', 'resolve', 'removed', 'danger grow')}</div>`;
  }
  if (m.type === 'confirm') {
    content = `<h2>Delete this post?</h2><p class="muted">This removes the post.</p>${btn('Delete post', 'confirmDelete', m.target, 'danger wide')}`;
  }
  return `<div class="overlay"><section class="modal stack" role="dialog" aria-modal="true" aria-label="${esc(m.type)}">${content}${btn('Cancel', 'close', '', 'wide')}</section></div>`;
}
