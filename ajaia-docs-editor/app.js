/*
 * Ajaia Docs — UI layer.
 * Rendering + events only; every rule (ownership, roles, validation) is
 * enforced in store.js so it can be unit-tested without a DOM.
 * Persistence: the whole store is serialised to localStorage on each change,
 * which is what makes documents/formatting/sharing survive a refresh.
 */
(function () {
  'use strict';
  var Store = window.AjaiaStore;
  var MD = window.AjaiaMarkdown;

  var saved = null;
  try { saved = window.localStorage.getItem(Store.STORAGE_KEY); } catch (e) { /* storage unavailable */ }
  var store = saved ? Store.deserialize(saved) : Store.createStore();

  var openDocId = null;
  var saveTimer = null;

  function $(id) { return document.getElementById(id); }
  function persist() {
    try { window.localStorage.setItem(Store.STORAGE_KEY, store.serialize()); } catch (e) { /* quota/private mode */ }
  }
  function esc(s) { return MD.escapeHtml(s); }
  function initials(name) {
    return name.split(/\s+/).map(function (p) { return p[0]; }).slice(0, 2).join('').toUpperCase();
  }
  function timeAgo(ts) {
    var mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + ' min ago';
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    var days = Math.round(hrs / 24);
    return days + (days === 1 ? ' day ago' : ' days ago');
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    window.clearTimeout(toast._t);
    toast._t = window.setTimeout(function () { el.hidden = true; }, 3200);
  }

  /* ---------- header / user switching ---------- */
  function renderUserSwitcher() {
    var select = $('user-select');
    select.innerHTML = store.users().map(function (u) {
      return '<option value="' + u.id + '">' + esc(u.name) + ' (' + esc(u.email) + ')</option>';
    }).join('');
    select.value = store.currentUser().id;
    var avatar = $('current-avatar');
    avatar.textContent = initials(store.currentUser().name);
    avatar.style.background = store.currentUser().color;
  }
  $('user-select').addEventListener('change', function (e) {
    var res = store.switchUser(e.target.value);
    if (!res.ok) { toast(res.error); return; }
    persist();
    renderUserSwitcher();
    // If the open document is not visible to the new user, go home — this is
    // the moment sharing (or its absence) becomes obvious to a reviewer.
    if (openDocId) {
      var doc = store.docById(openDocId);
      if (!doc || !store.canView(doc, store.currentUser().id)) {
        showHome();
        toast('Switched to ' + store.currentUser().name + ' — that document is not shared with them.');
        return;
      }
      renderEditor();
    }
    renderHome();
    toast('Now acting as ' + store.currentUser().name);
  });

  /* ---------- home ---------- */
  function previewText(html) {
    var div = document.createElement('div');
    div.innerHTML = String(html).replace(/<\/(h1|h2|h3|p|li)>/gi, ' ');
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function docCard(doc) {
    var me = store.currentUser().id;
    var role = store.roleOf(doc, me);
    var owner = store.userById(doc.ownerId);
    var badge = role === 'owner'
      ? '<span class="role-badge">Owner</span>'
      : '<span class="role-badge ' + (role === 'view' ? 'view' : 'shared') + '">' +
        (role === 'view' ? 'Shared · can view' : 'Shared · can edit') + '</span>';
    var deleteBtn = role === 'owner'
      ? '<button class="card-delete" data-delete="' + doc.id + '" title="Delete document">Delete</button>' : '';
    return '<article class="doc-card" data-open="' + doc.id + '" tabindex="0">' +
      '<h3>' + esc(doc.title) + '</h3>' +
      '<p class="doc-preview">' + esc(previewText(doc.contentHtml) || 'Empty document') + '</p>' +
      '<div class="doc-card-meta"><span>' + badge + '</span><span>' + deleteBtn + '</span></div>' +
      '<div class="doc-card-meta"><span>' + (role === 'owner' ? 'You own this' : 'Owner: ' + esc(owner ? owner.name : 'Unknown')) +
      '</span><span>Edited ' + timeAgo(doc.updatedAt) + '</span></div></article>';
  }
  function renderHome() {
    var q = $('search-input').value.trim().toLowerCase();
    function matches(d) { return !q || d.title.toLowerCase().indexOf(q) !== -1; }
    var owned = store.ownedDocuments().filter(matches);
    var shared = store.sharedDocuments().filter(matches);
    $('owned-grid').innerHTML = owned.map(docCard).join('');
    $('shared-grid').innerHTML = shared.map(docCard).join('');
    $('owned-count').textContent = owned.length;
    $('shared-count').textContent = shared.length;
    $('owned-empty').hidden = owned.length > 0;
    $('shared-empty').hidden = shared.length > 0;
  }
  function showHome() {
    openDocId = null;
    $('view-editor').hidden = true;
    $('view-home').hidden = false;
    renderHome();
  }
  $('brand-home').addEventListener('click', showHome);
  $('btn-back').addEventListener('click', showHome);
  $('search-input').addEventListener('input', renderHome);

  document.addEventListener('click', function (e) {
    var del = e.target.closest('[data-delete]');
    if (del) {
      e.stopPropagation();
      var doc = store.docById(del.getAttribute('data-delete'));
      if (doc && window.confirm('Delete "' + doc.title + '" permanently?')) {
        var res = store.deleteDocument(doc.id, store.currentUser().id);
        if (res.ok) { persist(); renderHome(); toast('Document deleted.'); }
        else toast(res.error);
      }
      return;
    }
    var card = e.target.closest('[data-open]');
    if (card) openDocument(card.getAttribute('data-open'));
  });

  $('btn-new-doc').addEventListener('click', function () {
    var res = store.createDocument(store.currentUser().id, 'Untitled document');
    if (!res.ok) { toast(res.error); return; }
    persist();
    openDocument(res.document.id);
    $('doc-title').select();
  });

  $('btn-reset-demo').addEventListener('click', function () {
    if (!window.confirm('Reset to the original seeded demo documents? Your changes will be cleared.')) return;
    store.resetDemo();
    persist();
    renderUserSwitcher();
    showHome();
    toast('Demo data reset.');
  });

  /* ---------- upload (.txt / .md -> editable document) ---------- */
  $('file-input').addEventListener('change', function (e) {
    var file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    var errorEl = $('upload-error');
    errorEl.hidden = true;
    var name = file.name || '';
    var isMd = /\.(md|markdown)$/i.test(name);
    var isTxt = /\.txt$/i.test(name);
    if (!isMd && !isTxt) {
      errorEl.textContent = 'Unsupported file type. Please upload a .txt or .md file.';
      errorEl.hidden = false;
      return;
    }
    if (file.size > 1024 * 1024) {
      errorEl.textContent = 'That file is larger than 1 MB. Please upload a smaller .txt or .md file.';
      errorEl.hidden = false;
      return;
    }
    file.text().then(function (text) {
      if (!text.trim()) {
        errorEl.textContent = 'That file is empty, so there is nothing to import.';
        errorEl.hidden = false;
        return;
      }
      var title = name.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Uploaded document';
      var html = isMd ? MD.markdownToHtml(text) : MD.textToHtml(text);
      var res = store.createDocument(store.currentUser().id, title, html);
      if (!res.ok) { toast(res.error); return; }
      persist();
      toast('Imported "' + title + '" as an editable document.');
      openDocument(res.document.id);
    }).catch(function () {
      errorEl.textContent = 'Could not read that file. Please try again.';
      errorEl.hidden = false;
    });
  });

  /* ---------- editor ---------- */
  function openDocument(id) {
    openDocId = id;
    $('view-home').hidden = true;
    $('view-editor').hidden = false;
    renderEditor();
  }
  function renderEditor() {
    var doc = store.docById(openDocId);
    if (!doc) { showHome(); return; }
    var me = store.currentUser().id;
    var role = store.roleOf(doc, me);
    var editable = store.canEdit(doc, me);
    $('doc-title').value = doc.title;
    $('doc-title').disabled = !editable;
    var badge = $('doc-role-badge');
    badge.textContent = role === 'owner' ? 'Owner' : (role === 'view' ? 'Shared · can view' : 'Shared · can edit');
    badge.className = 'role-badge' + (role === 'view' ? ' view' : role === 'edit' ? ' shared' : '');
    $('btn-share').disabled = role !== 'owner';
    $('btn-share').title = role === 'owner' ? 'Share this document' : 'Only the owner can share';
    $('readonly-note').hidden = editable;
    $('toolbar').style.display = editable ? '' : 'none';
    var editor = $('editor');
    editor.contentEditable = editable ? 'true' : 'false';
    if (editor.innerHTML !== doc.contentHtml) editor.innerHTML = doc.contentHtml;
    $('save-status').textContent = editable ? 'Saved' : '';
    updateWordCount(doc);
  }
  function updateWordCount(doc) {
    var text = previewText(doc ? doc.contentHtml : $('editor').innerHTML);
    var words = text ? text.split(/\s+/).length : 0;
    $('word-count').textContent = words + (words === 1 ? ' word' : ' words');
    var owner = doc ? store.userById(doc.ownerId) : null;
    $('doc-meta').textContent = doc
      ? 'Owner: ' + (owner ? owner.name : 'Unknown') + ' · Last edited ' + timeAgo(doc.updatedAt)
      : '';
  }

  function scheduleSave() {
    $('save-status').textContent = 'Saving…';
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      var res = store.updateContent(openDocId, store.currentUser().id, $('editor').innerHTML);
      if (res.ok) {
        persist();
        $('save-status').textContent = 'Saved ✓';
        updateWordCount(res.document);
      } else {
        $('save-status').textContent = res.error;
      }
    }, 450);
  }
  $('editor').addEventListener('input', scheduleSave);

  $('doc-title').addEventListener('change', function (e) {
    var res = store.renameDocument(openDocId, store.currentUser().id, e.target.value);
    if (res.ok) { persist(); toast('Renamed to "' + res.document.title + '"'); }
    else { toast(res.error); renderEditor(); }
  });

  // Rich text via execCommand: deprecated but universally supported and the
  // right scope call for a 4-hour build (see ARCHITECTURE.md).
  document.querySelectorAll('#toolbar [data-cmd]').forEach(function (btn) {
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () {
      document.execCommand(btn.getAttribute('data-cmd'), false, null);
      $('editor').focus();
      scheduleSave();
    });
  });
  $('format-block').addEventListener('change', function (e) {
    document.execCommand('formatBlock', false, e.target.value);
    $('editor').focus();
    scheduleSave();
  });
  $('editor').addEventListener('paste', function (e) {
    // Paste as plain text so foreign markup cannot break the document model.
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text');
    document.execCommand('insertText', false, text);
  });

  $('btn-export').addEventListener('click', function () {
    var doc = store.docById(openDocId);
    if (!doc) return;
    var md = '# ' + doc.title + '\n\n' + MD.htmlToMarkdown(doc.contentHtml);
    var blob = new Blob([md], { type: 'text/markdown' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = doc.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.md';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Exported as Markdown.');
  });

  /* ---------- sharing ---------- */
  function renderShareList() {
    var doc = store.docById(openDocId);
    if (!doc) return;
    $('share-doc-name').textContent = '"' + doc.title + '"';
    var owner = store.userById(doc.ownerId);
    var rows = ['<li><span class="avatar" style="background:' + (owner ? owner.color : '#666') + '">' +
      initials(owner ? owner.name : '?') + '</span><span class="who">' + esc(owner ? owner.name : 'Unknown') +
      '<small>' + esc(owner ? owner.email : '') + '</small></span><span class="role-badge">Owner</span></li>'];
    doc.shares.forEach(function (s) {
      var u = store.userById(s.userId);
      if (!u) return;
      rows.push('<li><span class="avatar" style="background:' + u.color + '">' + initials(u.name) +
        '</span><span class="who">' + esc(u.name) + '<small>' + esc(u.email) + '</small></span>' +
        '<span class="role-badge ' + (s.role === 'view' ? 'view' : 'shared') + '">' +
        (s.role === 'view' ? 'Can view' : 'Can edit') + '</span>' +
        '<button class="card-delete" data-unshare="' + u.id + '">Remove</button></li>');
    });
    $('share-list').innerHTML = rows.join('');
  }
  $('btn-share').addEventListener('click', function () {
    $('share-error').hidden = true;
    $('share-email').value = '';
    renderShareList();
    $('share-modal').hidden = false;
    $('share-email').focus();
  });
  $('share-cancel').addEventListener('click', function () { $('share-modal').hidden = true; });
  $('share-modal').addEventListener('click', function (e) {
    if (e.target === $('share-modal')) $('share-modal').hidden = true;
  });
  $('share-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var res = store.shareDocument(openDocId, store.currentUser().id, $('share-email').value, $('share-role').value);
    if (!res.ok) {
      var err = $('share-error');
      err.textContent = res.error;
      err.hidden = false;
      return;
    }
    persist();
    $('share-error').hidden = true;
    renderShareList();
    toast('Shared with ' + res.sharedWith.name + ' (' + $('share-role').value + ' access).');
  });
  $('share-list').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-unshare]');
    if (!btn) return;
    var res = store.unshareDocument(openDocId, store.currentUser().id, btn.getAttribute('data-unshare'));
    if (res.ok) { persist(); renderShareList(); toast('Access removed.'); }
    else toast(res.error);
  });

  /* ---------- boot ---------- */
  renderUserSwitcher();
  renderHome();
})();
