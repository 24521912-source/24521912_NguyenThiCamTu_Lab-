# S3T Pulse: Verified Civic and Media Hub

Lab 6 Mini Project. One web app with two demo storylines:

- **Evidence hub** (`/`, `/reels`, `/dossier/:id`): incident stories, evidence posts, short clips and a petition counter.
- **Match day** (`/matchday`): losing streak, results, league table and live fan reactions for the fictional club Man Dan FC.

All seeded content is invented and labelled as demo content. The petition is a counter test, not a measure of public support.

**Status:** the code is complete, but the app is not deployed yet and some live checks are still open. See [Verification](#verification).

## Architecture

```text
apps/web                    React 19, React Router 7, Vite, Firebase Auth, Pusher JS, WebMCP tools, Sentry
apps/api                    Express 5, Mongoose 8, Firebase Admin, Cloudinary, Pusher, Change Streams
packages/contracts          Zod schemas and the streak and standings rules, used by both apps
packages/mcp-audit-server   Developer MCP server (STDIO)
packages/audit-agent        ToolLoopAgent with a 15-step limit and the approval CLI
tests/e2e                   Playwright
```

In production one Node process serves the API and the built web app from the same origin.

**Changing data.** The browser sends a Firebase ID token. The API verifies it, takes the author from the token, validates the body with Zod and writes to MongoDB. New posts, reels and reactions carry a `clientRequestId`, so a retry does not create a second record. The petition adds a signature and increments the counter in one transaction, and each account counts once.

**Uploading media.** The API signs Cloudinary parameters, and the browser uploads the file straight to Cloudinary with `XMLHttpRequest` for real progress. The browser then sends only the asset ID. The API checks that the ID belongs to this user and reads the stored format and size from Cloudinary before it saves the reference. No media passes through Express.

**Live updates.** A MongoDB Change Stream feeds one publisher, which validates the records and sends them to Pusher in batches. The page loads one snapshot and then merges updates by record ID and version, so duplicates and late events have no effect. It loads a new snapshot only after a reconnect.

**Results and tables** have no write route. Only the owner's scripts change them.

## Setup

Requires Node.js 24 and npm.

```powershell
npm ci
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
# Fill in both files, then use one terminal for the database and one for the app:
npm run dev:db
npm run seed
npm run dev
```

Open http://localhost:5273. `npm run dev:db` downloads MongoDB on first use and starts a local replica set, which Change Streams and transactions need.

| Service | Needed for | Variables |
| --- | --- | --- |
| Firebase, with Email/Password sign-in enabled | Sign-in | `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_*` |
| MongoDB replica set or Atlas | All data | `MONGODB_URI` |
| Pusher Channels | Live updates (optional) | `PUSHER_*`, `VITE_PUSHER_*` |
| Cloudinary | Uploads (optional) | `CLOUDINARY_*` |
| Sentry | Errors and Web Vitals (optional) | `VITE_SENTRY_*` |
| Gemini | Live audit agent (optional) | `GEMINI_API_KEY`, `GEMINI_MODEL` in `packages/audit-agent/.env` |

`VITE_*` values are public because they are part of the browser bundle. Everything else stays on the server. To allow an account to moderate posts, add its Firebase UID to `MODERATOR_UIDS`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` | Quality checks |
| `npm run test:e2e` | Playwright tests of the production build. Uses installed Chrome; set `CI=1` to use Playwright's Chromium |
| `npm run matchday -- loss` | Publishes the next demo result to open pages; then `correction` and `win` |
| `npm run agent:demo` | Audit agent on a temporary faulty page, with a scripted model |
| `npm run agent -- --url <page> --source <file>` | Audit agent with Gemini, or with `--scripted` |
| `npm run agent:smoke` | One real model run |

Tests need no credentials. Before the first `npm test`, run `npx playwright install chromium`, because the audit tests use that browser.

## Two agent systems

**Browser WebMCP** is for a visitor's own agent. The page registers `get_team_status`, `list_evidence`, `sign_petition` and `add_reaction`; [llms.txt](apps/web/public/llms.txt) describes them. The last two show the exact action in a dialog and send nothing until the user approves. The API still checks the ID token.

**The MCP audit server** is for developers. It works on one project folder and a list of allowed origins:

- `scan_env_secrets` finds possible credentials and returns them redacted.
- `audit_wcag_route` checks a running page with axe in headless Chromium.
- `propose_a11y_patch` previews a small patch. It writes only with a single-use grant from the approval CLI, tied to the path, the exact diff and the source revision.

To use the server from another MCP client, start `node packages/mcp-audit-server/src/index.ts` with `QA_PROJECT_ROOT` and `QA_ALLOWED_ORIGINS`. Without the CLI's grant key it cannot write.

## Deployment

[render.yaml](render.yaml) describes one Render web service. It needs a long-lived process, because serverless functions cannot keep a Change Stream open.

1. Create a MongoDB Atlas database. Set `MONGODB_URI` to it in `apps/api/.env` and run `npm run seed` once.
2. In Render, create a Blueprint from this repository with the Blueprint Path `LAB6/MiniProject/render.yaml`, and enter the requested values.
3. In Firebase, add the Render domain under Authentication > Settings > Authorized domains.
4. Check on the live URL: reload `/dossier/library-staircase`, sign in, upload an image, sign the petition with a second window open, run `npm run matchday -- loss`, and measure Lighthouse accessibility on all four page types.

A free Render service sleeps after 15 minutes without traffic. The first visit then takes about a minute, and changes made while it sleeps appear after the page loads its snapshot.

## Verification

Results from 2026-12-24 on a Windows development machine.

| Check | Result |
| --- | --- |
| Typecheck, lint, build | Pass |
| `npm test` | 272 pass, 1 skipped (the Windows account cannot create file symlinks) |
| `npm run test:e2e` | 26 pass. Real API, MongoDB and Change Stream; Firebase, Cloudinary, Pusher and Sentry are replaced |
| Live sign-in, petition and match updates | Pass with real Firebase and Pusher and a local MongoDB, in two Chrome sessions |
| WebMCP in Chrome 159 | Pass: tool discovery, approve, deny, cancel, and refusal of a forged token |
| MCP server over STDIO | Pass: project scan and four audited pages with 0 violations |
| Lighthouse 13, mobile, local production build | Accessibility 100 on four pages, performance 95 to 100 |
| Render start command | Pass locally with a temporary database: page reload, 404 and 401 answers |
| Upload to Cloudinary | **Not run**: no credentials |
| Audit agent with a real model | **Not run**: no Gemini key. Tests use a mocked model |
| Sentry event in a real project | **Not run**: no DSN. Payloads were checked with a fake DSN |
| GitHub Actions | **Not run**: the commits are not pushed |
| Live URL and its Lighthouse score | **Not run**: no hosting or Atlas database |

## Differences from the lecture

- **Recoil:** version 0.7.7 crashes with React 19. The telemetry panel uses a small store on `useSyncExternalStore` instead, approved by the project owner.
- **`requestUserInteraction`:** it is not in Chrome 159 or the current WebMCP draft. The consent dialog runs through it when a browser offers it, and works on its own otherwise.
- **Roles:** they come from `MODERATOR_UIDS`, because Firebase custom claims need a service-account key.

## Known limitations

- WebMCP needs Chrome with the origin trial or `chrome://flags/#enable-webmcp-testing`. Other browsers get the normal pages without the tools.
- `npm audit` reports two critical entries for the MongoDB driver used by Mongoose 8. The fix needs Mongoose 9, but the assignment asks for version 8.
- The API has no rate limit. Add one before opening the app to the public.
- The API must run as a single instance: each instance would publish every change again. Pages ignore the duplicates, but they use up the Pusher quota.
- Automated accessibility checks do not prove full WCAG 2.2 AA conformance.
