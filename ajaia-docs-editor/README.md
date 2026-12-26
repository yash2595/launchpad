# Ajaia Docs — lightweight collaborative document editor

Built by **Yash Mishra** for the Ajaia AI-Native Full Stack Product Engineer take-home.

Documents are easy; sharing them safely is the hard part. Most small teams don't need a giant docs suite — they need to write something, share it with the right people at the right access level, and trust it will still be there tomorrow. That is the slice built here, end to end: rich-text editing with autosave, file upload into editable documents, and a sharing model where who can view vs edit is enforced in the logic, not just hidden in the UI. No build step, no dependencies, no accounts to create for review.

**Live demo:** https://raw.githack.com/yash2595/launchpad/main/ajaia-docs-editor/index.html

## Reviewer quick start (2 minutes)

1. Open the live demo. You start as **Yash Mishra** (`yash@ajaia.demo`) — no password, auth is seeded/mocked as the brief allows.
2. Open **Welcome to Ajaia Docs** — it is already shared with Aanya. Edit it, format text, watch the "Saved ✓" indicator, then refresh: content and formatting persist.
3. Click **Share**, add `kabir@ajaia.demo` with "Can view".
4. Switch **Acting as** (top-right) to **Kabir Teammate** — the document now appears under **Shared with me**, read-only.
5. Switch back to Yash, click **Upload .txt / .md**, pick any Markdown/text file — it becomes a new editable document with headings/lists converted.
6. **Export .md** downloads the open document as Markdown.

Seeded users: `yash@ajaia.demo` · `aanya@ajaia.demo` · `kabir@ajaia.demo` (switcher in the header).

## Run locally

Any static server works — there is no build step:

```bash
cd app
python3 -m http.server 8000
# open http://localhost:8000
```

Or simply open `index.html` in a browser.

## Run the tests

```bash
node --test tests/store.test.js
```

10 tests, zero dependencies (Node ≥ 18). They cover owned-vs-shared separation, create/rename/edit validation, sharing roles and guards (unknown email, self-share, non-owner actor, view-role edit block), persistence round-trip, corrupt-storage fallback, Markdown import/export, HTML-escaping of uploaded content, and XSS sanitisation of stored document HTML (scripts, event handlers and `javascript:` links stripped on every write).

## What works

- **Documents:** create, rename (inline), edit, autosave (450 ms debounce, visible save state), reopen, delete (owner only), search by title.
- **Rich text:** bold, italic, underline, Heading 1–3 / normal text, bulleted and numbered lists, clear formatting. Paste is normalised to plain text so foreign markup cannot corrupt a document.
- **File upload:** `.txt` and `.md` / `.markdown` up to 1 MB become new editable documents (Markdown headings, bold/italic, links and lists are converted). Unsupported type, empty file and oversize file each produce a clear in-UI error. Supported types are stated on the upload button and here.
- **Sharing:** owner grants access by seeded-user email with **Can edit** / **Can view** roles, can change roles and remove access. Owned vs shared documents are separate sections with role badges. View-only users get a read-only editor (toolbar hidden, typing disabled, note shown). Only the owner can share, delete, or change access — enforced in the store, not just hidden in the UI.
- **Persistence:** the full store (documents, formatting HTML, shares, active user) is serialised to `localStorage` on every change and restored on load; corrupt storage falls back to seed data instead of a blank app.
- **Export:** download any open document as Markdown.
- **Reset demo data** button restores the seeded state for a clean review.

## Honest scope cuts

- **Auth is mocked** (seeded users + switcher) and **storage is per-browser localStorage** — the brief explicitly allows seeded/mocked auth and any practical storage. That means sharing is demonstrable in one browser by switching users, but two real people on two machines do not sync. The store API is deliberately shaped like a backend API (see `ARCHITECTURE.md`) so swapping localStorage for a server is a contained change.
- **No real-time co-editing, comments, or version history.** With 4 hours, I prioritised a correct sharing/permission model and persistence over presence features that would have been cosmetic without a server.
- **Upload supports .txt/.md, not .docx.** A reliable .docx parser needs a zip+XML dependency; I chose two formats that convert cleanly and predictably over a fragile third.
- Rich text uses `contentEditable` + `execCommand` — deprecated but universally supported; the right scope call here (rationale in `ARCHITECTURE.md`).

## Next 2–4 hours (if continuing)

1. Real backend (Node + SQLite/Postgres) behind the existing store API: accounts, server-side permission checks, cross-device sync.
2. `.docx` import via a proper parser, plus PDF export.
3. Version history snapshots on save, then comments anchored to selections.
4. Presence indicators over WebSocket once the server exists.

## Project layout

```
app/
  index.html      Page shell (home + editor + share modal)
  styles.css      All styling, no framework
  store.js        Pure document/sharing/permission logic (unit-tested)
  markdown.js     Pure .md/.txt <-> HTML conversion (unit-tested)
  app.js          UI rendering, events, localStorage persistence
  tests/store.test.js
```
