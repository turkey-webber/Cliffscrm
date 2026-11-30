# CliffsCRM

Mobile-first Express Montgomery desk app (Today · Map · Calls · Book · More).

## Run

```bash
npm install
npm run dev
```

## Features

- Blitz scoring, 10-min claim lock, 10s undo (undo reverses the wrap-up, score and daily counts)
- Daily call / visit goals reset at midnight Central
- Note: the book, claim locks and scores live in **this browser only** (localStorage). Phone and
  laptop keep separate books, and teammates do not see your locks. Use More → Export / Import
  book JSON to move a book between devices.
- Q4 smart-copy for hand entry into Q4
- CSV import (Contact summary / Planner-style columns)
- Google / Apple Maps deep links
- Dialer setting: iPhone / Aircall stub / Google Voice
- Empty book until you **Load starter desk** (territory phones on file) or import Contact Summary — phones never invented

## Test

```bash
npm test        # unit tests (import, queue, dates, persistence, tools)
npm run lint
npm run build   # also type-checks api/ and server/
```

## Google secrets (Cursor-hosted APIs)

Drive sync, the cliffsgrokbox resume inbox and newsletter prefs call Google. Set:

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | **Preferred.** The app mints a fresh access token as needed (scopes: Drive + `gmail.readonly`). |
| `GOOGLE_DRIVE_ACCESS_TOKEN` / `GOOGLE_GMAIL_ACCESS_TOKEN` | Fallback only — plain access tokens expire after about an hour. |
| `GOOGLE_DROP_FOLDER_ID` | Optional; otherwise the Drop folder is found by name. |
| `GROK_API_KEY` | Optional AI rewrite of openers / dossiers. |

On a team app, only admins can pull the resume inbox or prune Drop files.

## Open the desk (company-safe)

**Always use GitHub Pages when apps.grok.bot is blocked:**

**https://turkey-webber.github.io/Cliffscrm/**

That URL redeploys automatically on every merge to `main` (workflow: Deploy GitHub Pages). Source repo: https://github.com/turkey-webber/Cliffscrm

## Hosting

| Host | URL | What runs |
| --- | --- | --- |
| **GitHub Pages** (static desk · always latest `main`) | https://turkey-webber.github.io/Cliffscrm/ | Vite SPA; book stays in the browser |
| **Cursor app** | https://cliffscrm.apps.grok.bot | Same UI + `/api/drop-sync` and morning-newsletter helpers |

GitHub Pages cannot run the Drive sync or Gmail newsletter APIs. Pages source is **GitHub Actions** on `main` with `GITHUB_PAGES=true` so asset paths use `/Cliffscrm/`.

## Publish (Cursor)

Merge to `main` (updates GitHub Pages), then republish the Cursor app when you want the API host updated.
