'use strict';
/* Run: node --test tests/store.test.js   (no dependencies, Node >= 18) */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Store = require('../store.js');
const MD = require('../markdown.js');

test('seed data: owned vs shared distinction for Yash', () => {
  const store = Store.createStore();
  const owned = store.ownedDocuments('yash').map(d => d.title);
  const shared = store.sharedDocuments('yash').map(d => d.title);
  assert.ok(owned.includes('Welcome to Ajaia Docs'));
  assert.ok(shared.includes('Team roadmap (shared with Yash)'));
  assert.ok(!owned.includes('Team roadmap (shared with Yash)'));
});

test('create, rename, edit round-trip with validation', () => {
  const store = Store.createStore();
  const created = store.createDocument('yash', '  Spec draft  ');
  assert.equal(created.ok, true);
  assert.equal(created.document.title, 'Spec draft');

  assert.equal(store.renameDocument(created.document.id, 'yash', '   ').ok, false);
  assert.equal(store.renameDocument(created.document.id, 'yash', 'Final spec').document.title, 'Final spec');

  const edited = store.updateContent(created.document.id, 'yash', '<h1>Hi</h1><p><b>bold</b></p>');
  assert.equal(edited.ok, true);
  assert.match(store.docById(created.document.id).contentHtml, /<b>bold<\/b>/);
});

test('sharing: grant edit, recipient sees it, can edit; view role cannot edit', () => {
  const store = Store.createStore();
  const doc = store.createDocument('yash', 'Share me').document;

  assert.equal(store.canView(doc, 'aanya'), false);
  const granted = store.shareDocument(doc.id, 'yash', 'Aanya@Ajaia.Demo', 'edit');
  assert.equal(granted.ok, true);
  assert.equal(store.roleOf(doc, 'aanya'), 'edit');
  assert.ok(store.sharedDocuments('aanya').some(d => d.id === doc.id));
  assert.equal(store.updateContent(doc.id, 'aanya', '<p>edited by Aanya</p>').ok, true);

  // Downgrade to view: visible but not editable.
  assert.equal(store.shareDocument(doc.id, 'yash', 'aanya@ajaia.demo', 'view').ok, true);
  assert.equal(store.canView(doc, 'aanya'), true);
  assert.equal(store.canEdit(doc, 'aanya'), false);
  assert.equal(store.updateContent(doc.id, 'aanya', '<p>nope</p>').ok, false);

  // Unshare removes visibility entirely.
  assert.equal(store.unshareDocument(doc.id, 'yash', 'aanya').ok, true);
  assert.equal(store.canView(doc, 'aanya'), false);
});

test('sharing guards: unknown email, owner self-share, non-owner actor, bad role', () => {
  const store = Store.createStore();
  const doc = store.createDocument('yash', 'Guarded').document;
  assert.equal(store.shareDocument(doc.id, 'yash', 'nobody@example.com', 'edit').ok, false);
  assert.equal(store.shareDocument(doc.id, 'yash', 'yash@ajaia.demo', 'edit').ok, false);
  assert.equal(store.shareDocument(doc.id, 'aanya', 'kabir@ajaia.demo', 'edit').ok, false);
  assert.equal(store.shareDocument(doc.id, 'yash', 'kabir@ajaia.demo', 'admin').ok, false);
  assert.equal(store.deleteDocument(doc.id, 'aanya').ok, false);
});

test('persistence: serialize -> deserialize preserves docs, formatting and shares', () => {
  const store = Store.createStore();
  const doc = store.createDocument('yash', 'Persist me', '<h2>Head</h2><ul><li>one</li></ul>').document;
  store.shareDocument(doc.id, 'yash', 'kabir@ajaia.demo', 'view');
  store.switchUser('kabir');

  const restored = Store.deserialize(store.serialize());
  const restoredDoc = restored.docById(doc.id);
  assert.equal(restoredDoc.title, 'Persist me');
  assert.match(restoredDoc.contentHtml, /<h2>Head<\/h2>/);
  assert.equal(restored.roleOf(restoredDoc, 'kabir'), 'view');
  assert.equal(restored.currentUser().id, 'kabir');
});

test('deserialize falls back to seed data on corrupt input', () => {
  const store = Store.deserialize('{not json');
  assert.ok(store.ownedDocuments('yash').length > 0);
});

test('markdown import: headings, bold, lists become editable HTML', () => {
  const html = MD.markdownToHtml('# Title\n\nSome **bold** text.\n\n- one\n- two\n\n1. first\n2. second');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<b>bold<\/b>/);
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
});

test('markdown import escapes raw HTML (no script injection from upload)', () => {
  const html = MD.markdownToHtml('<script>alert(1)</script>');
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('text import and markdown export round-trip basics', () => {
  const html = MD.textToHtml('Para one.\n\nPara two.');
  assert.equal(html, '<p>Para one.</p><p>Para two.</p>');
  const md = MD.htmlToMarkdown('<h1>Title</h1><p>Some <b>bold</b></p><ul><li>item</li></ul>');
  assert.match(md, /# Title/);
  assert.match(md, /\*\*bold\*\*/);
  assert.match(md, /- item/);
});

test('sanitiser strips scripts, event handlers and javascript: links on write', () => {
  const store = Store.createStore();
  const doc = store.createDocument('yash', 'Evil',
    '<p onclick="alert(1)">hi</p><script>alert(2)</script>' +
    '<a href="javascript:alert(3)">x</a><img src=x onerror=alert(4)>').document;
  assert.ok(!/script|onclick|onerror|javascript:/i.test(doc.contentHtml));
  assert.match(doc.contentHtml, /<p>hi<\/p>/);
  const edited = store.updateContent(doc.id, 'yash', '<h1 onmouseover="x()">Title</h1>');
  assert.equal(edited.document.contentHtml, '<h1>Title</h1>');
});
