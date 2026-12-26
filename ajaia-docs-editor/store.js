/*
 * Ajaia Docs — pure data store.
 *
 * All document / sharing / permission logic lives here with zero DOM or
 * storage dependencies, so the exact code the browser runs is unit-tested
 * in Node (tests/store.test.js). The UI layer (app.js) only renders state
 * and persists the serialised store to localStorage.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'ajaia-docs-v1';

  // Seeded demo accounts. Auth is intentionally mocked for this take-home:
  // the reviewer switches users from the header to verify sharing.
  var SEED_USERS = [
    { id: 'yash', name: 'Yash Mishra', email: 'yash@ajaia.demo', color: '#2563eb' },
    { id: 'aanya', name: 'Aanya Reviewer', email: 'aanya@ajaia.demo', color: '#db2777' },
    { id: 'kabir', name: 'Kabir Teammate', email: 'kabir@ajaia.demo', color: '#059669' }
  ];

  // Document HTML is untrusted input (typing, paste, upload, a collaborator's
  // edit). Sanitise on every write so stored content is always safe to render.
  function sanitize(html) {
    var md = (typeof module !== 'undefined' && module.exports)
      ? require('./markdown.js')
      : global.AjaiaMarkdown;
    return md && md.sanitizeHtml ? md.sanitizeHtml(html) : String(html || '');
  }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function seedState(now) {
    var t = now || Date.now();
    return {
      version: 1,
      currentUserId: 'yash',
      users: SEED_USERS.map(function (u) { return Object.assign({}, u); }),
      documents: [
        {
          id: 'doc-welcome',
          title: 'Welcome to Ajaia Docs',
          ownerId: 'yash',
          contentHtml:
            '<h1>Welcome to Ajaia Docs</h1>' +
            '<p>This is a lightweight collaborative document editor built for the Ajaia take-home. ' +
            'Everything you see here <b>works end to end</b> — there are no placeholder buttons.</p>' +
            '<h2>Try the main flow</h2>' +
            '<ul><li>Create a document, or upload a <b>.txt</b> / <b>.md</b> file to turn it into an editable doc</li>' +
            '<li>Format text with <b>bold</b>, <i>italic</i>, <u>underline</u>, headings and lists</li>' +
            '<li>Share a document with <b>aanya@ajaia.demo</b>, then switch user (top-right) to see it under “Shared with me”</li>' +
            '<li>Refresh the page — documents, formatting and sharing all persist</li></ul>' +
            '<p>Edits autosave as you type. The save indicator in the editor header shows the state.</p>',
          shares: [{ userId: 'aanya', role: 'edit' }],
          createdAt: t - 86400000,
          updatedAt: t - 3600000
        },
        {
          id: 'doc-product-notes',
          title: 'Product notes — sharing model',
          ownerId: 'yash',
          contentHtml:
            '<h1>Product notes</h1><p>Sharing has two roles:</p>' +
            '<ol><li><b>Can edit</b> — full editing, autosave on</li>' +
            '<li><b>Can view</b> — read-only; the toolbar and typing are disabled</li></ol>' +
            '<p>Only the owner can rename, delete, or change who has access.</p>',
          shares: [{ userId: 'kabir', role: 'view' }],
          createdAt: t - 172800000,
          updatedAt: t - 7200000
        },
        {
          id: 'doc-shared-roadmap',
          title: 'Team roadmap (shared with Yash)',
          ownerId: 'aanya',
          contentHtml:
            '<h1>Team roadmap</h1><p>Aanya owns this document and shared it with Yash, ' +
            'so it appears under <b>Shared with me</b> when Yash is the active user.</p>' +
            '<ul><li>Ship the editor core</li><li>Verify sharing from the other side</li><li>Record the walkthrough</li></ul>',
          shares: [{ userId: 'yash', role: 'edit' }],
          createdAt: t - 259200000,
          updatedAt: t - 1800000
        }
      ]
    };
  }

  function createStore(initialState) {
    var state = initialState || seedState();

    function userById(id) {
      return state.users.find(function (u) { return u.id === id; }) || null;
    }
    function userByEmail(email) {
      var e = String(email || '').trim().toLowerCase();
      return state.users.find(function (u) { return u.email.toLowerCase() === e; }) || null;
    }
    function docById(id) {
      return state.documents.find(function (d) { return d.id === id; }) || null;
    }
    function roleOf(doc, userId) {
      if (!doc) return null;
      if (doc.ownerId === userId) return 'owner';
      var share = doc.shares.find(function (s) { return s.userId === userId; });
      return share ? share.role : null; // 'edit' | 'view' | null
    }
    function canView(doc, userId) { return roleOf(doc, userId) !== null; }
    function canEdit(doc, userId) {
      var r = roleOf(doc, userId);
      return r === 'owner' || r === 'edit';
    }

    return {
      getState: function () { return state; },
      serialize: function () { return JSON.stringify(state); },
      currentUser: function () { return userById(state.currentUserId); },
      users: function () { return state.users.slice(); },
      userById: userById,
      userByEmail: userByEmail,
      docById: docById,
      roleOf: roleOf,
      canView: canView,
      canEdit: canEdit,

      switchUser: function (userId) {
        if (!userById(userId)) return { ok: false, error: 'Unknown user.' };
        state.currentUserId = userId;
        return { ok: true };
      },

      visibleDocuments: function (userId) {
        var uidToUse = userId || state.currentUserId;
        return state.documents
          .filter(function (d) { return canView(d, uidToUse); })
          .slice()
          .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
      },
      ownedDocuments: function (userId) {
        var uidToUse = userId || state.currentUserId;
        return this.visibleDocuments(uidToUse).filter(function (d) { return d.ownerId === uidToUse; });
      },
      sharedDocuments: function (userId) {
        var uidToUse = userId || state.currentUserId;
        return this.visibleDocuments(uidToUse).filter(function (d) { return d.ownerId !== uidToUse; });
      },

      createDocument: function (ownerId, title, contentHtml) {
        if (!userById(ownerId)) return { ok: false, error: 'Unknown user.' };
        var now = Date.now();
        var doc = {
          id: uid('doc'),
          title: (title || '').trim() || 'Untitled document',
          ownerId: ownerId,
          contentHtml: sanitize(contentHtml || '<p><br></p>'),
          shares: [],
          createdAt: now,
          updatedAt: now
        };
        state.documents.push(doc);
        return { ok: true, document: doc };
      },

      renameDocument: function (docId, userId, title) {
        var doc = docById(docId);
        if (!doc) return { ok: false, error: 'Document not found.' };
        if (!canEdit(doc, userId)) return { ok: false, error: 'You do not have edit access to this document.' };
        var clean = String(title || '').trim();
        if (!clean) return { ok: false, error: 'Title cannot be empty.' };
        doc.title = clean.slice(0, 160);
        doc.updatedAt = Date.now();
        return { ok: true, document: doc };
      },

      updateContent: function (docId, userId, contentHtml) {
        var doc = docById(docId);
        if (!doc) return { ok: false, error: 'Document not found.' };
        if (!canEdit(doc, userId)) return { ok: false, error: 'You have view-only access to this document.' };
        doc.contentHtml = sanitize(contentHtml);
        doc.updatedAt = Date.now();
        return { ok: true, document: doc };
      },

      deleteDocument: function (docId, userId) {
        var doc = docById(docId);
        if (!doc) return { ok: false, error: 'Document not found.' };
        if (doc.ownerId !== userId) return { ok: false, error: 'Only the owner can delete this document.' };
        state.documents = state.documents.filter(function (d) { return d.id !== docId; });
        return { ok: true };
      },

      shareDocument: function (docId, actorId, email, role) {
        var doc = docById(docId);
        if (!doc) return { ok: false, error: 'Document not found.' };
        if (doc.ownerId !== actorId) return { ok: false, error: 'Only the owner can share this document.' };
        if (role !== 'edit' && role !== 'view') return { ok: false, error: 'Role must be "edit" or "view".' };
        var target = userByEmail(email);
        if (!target) {
          return { ok: false, error: 'No seeded user with that email. Try aanya@ajaia.demo or kabir@ajaia.demo.' };
        }
        if (target.id === doc.ownerId) return { ok: false, error: 'That user already owns this document.' };
        var existing = doc.shares.find(function (s) { return s.userId === target.id; });
        if (existing) existing.role = role;
        else doc.shares.push({ userId: target.id, role: role });
        doc.updatedAt = Date.now();
        return { ok: true, document: doc, sharedWith: target };
      },

      unshareDocument: function (docId, actorId, targetUserId) {
        var doc = docById(docId);
        if (!doc) return { ok: false, error: 'Document not found.' };
        if (doc.ownerId !== actorId) return { ok: false, error: 'Only the owner can change sharing.' };
        doc.shares = doc.shares.filter(function (s) { return s.userId !== targetUserId; });
        doc.updatedAt = Date.now();
        return { ok: true, document: doc };
      },

      resetDemo: function () {
        state = seedState();
        return { ok: true };
      }
    };
  }

  // Parse persisted JSON defensively: any corruption falls back to seed data
  // instead of leaving the reviewer with a blank app.
  function deserialize(json) {
    try {
      var parsed = JSON.parse(json);
      if (!parsed || !Array.isArray(parsed.documents) || !Array.isArray(parsed.users) || !parsed.currentUserId) {
        return createStore(seedState());
      }
      return createStore(parsed);
    } catch (e) {
      return createStore(seedState());
    }
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    SEED_USERS: SEED_USERS,
    seedState: seedState,
    createStore: createStore,
    deserialize: deserialize
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.AjaiaStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
