# Web chat verification

## Broader checks, 8 December 2026

A dedicated local PostgreSQL database, `school_lms_codex_test`, was created for mutation tests; the development `school_lms` database and AWS deployment were not used. Backend coverage passed with 65 tests, one Redis broker test skipped because no local Redis server is available, and 58% statement coverage. Frontend lint, both typechecks, production build, and full coverage passed (20 files, 139 tests; 56.05% statement coverage). Expo Android export and mobile TypeScript checks passed, and the Poco F7 chat flows were verified separately.

The workflow's Alembic offline SQL generation initially failed in `school_structure_order` because it attempted to fetch rows while generating SQL. The migration now emits an equivalent SQL section-order backfill in offline mode and retains the existing Python path for live upgrades. Offline generation passed; a synthetic nine-name ordering check matched the Python natural sort.

The production dependency audit in an earlier GitHub Actions run flagged React Router 7.18.3. Upgrading `react-router-dom` to 7.18.7 cleared the production audit (`0 vulnerabilities`). After the lockfile update, frontend lint, both typechecks, all 139 coverage tests, and the production build passed locally. The latest public Actions run for the previous commit reported a startup failure before jobs began, so remote runner status remains separate from these local results.

The next Actions run exposed a missing optional `@emnapi/wasi-threads` lock entry at `npm ci`. Its registry-verified 1.2.3 entry was added to the lockfile, and `npm ci --dry-run --ignore-scripts --no-audit --no-fund` passed. A full local clean install was interrupted because Windows locked an active native module in the main checkout; a fresh-folder install was too slow to complete here. The GitHub runner will verify a true clean install.

The following Ubuntu runner identified two more missing optional lock entries, `@emnapi/core` and `@emnapi/runtime` at 1.11.3. Their registry metadata was added, and a Linux x64 `npm ci` dry run passed. These entries affect only dependency resolution; the application code and tested Router version are unchanged.

The first milestone is a working web chat before mobile parity work. Review direct messages, groups, broadcasts, message history, send and retry, read receipts, typing and presence, reconnect, and group membership changes.

## Local checks

On 5 December 2026, the focused chat tests passed (3 files, 7 tests), backend chat contract and connection tests passed (6 passed, 1 skipped), frontend lint passed, and a separate Vite production build passed. The two implicit `any` parameters in `src/api/staffService.js:142` were annotated, and the standard frontend typecheck now passes. The production build output was removed after verification.

In a live Playwright browser pass, principal and staff signed in to separate isolated contexts at `http://localhost:5173`. A principal direct message appeared in the staff inbox with an unread count, persisted after a principal page reload, and changed from Delivered to Read after staff opened it. A staff reply appeared in the principal inbox while both contexts were open; opening it cleared the unread count. A subsequent principal session opened the staff-created broadcast and confirmed the recipient sees its history and a read-only notice with no composer. Starting the frontend at `127.0.0.1:5173` produced `Untrusted request origin` on login because the backend is configured for `localhost:5173`; use the configured origin for local web testing. The initial unauthenticated `/auth/me` 401 console entries were expected before sign-in.

The follow-up live pass used a synthetic 52-message group. The web screen loaded the first 50, then "Load older messages" revealed message 01 while retaining message 51. With browser networking disabled, a principal message was sent through the API; after networking was restored, it appeared in the open staff conversation without a page reload. A principal typing event appeared as "is typing..." in the web conversation. Backend socket checks confirmed typing start/stop and online/offline presence, and the group leave endpoint transferred ownership to the remaining member. Mobile group administration and leave were verified separately on the phone. The synthetic web group was removed from both test inboxes after inspection. The repeatable local probe is `scripts/chat-live-acceptance.py` and reads credentials from a path supplied at runtime; it contains no credentials.

The staff web details panel also renamed a synthetic group, added the principal, showed two participants, removed the principal, showed one participant, and completed the "Confirm & Leave" flow. The group then disappeared from the staff inbox. This exercised web group administration and leave in addition to the backend ownership transfer and native transfer flow.

Run frontend checks from `Frontend` using the installed Node dependencies:

```powershell
npm run lint -- --max-warnings=0
npm run typecheck
npm run test -- src/pages/chat/ChatPage.test.jsx src/hooks/useChatSocket.test.jsx src/api/chatService.test.js
npm run build -- --outDir .chat-audit-build
```

Delete `.chat-audit-build` after reviewing the build result. The repository's tracked `Frontend/dist` has unrelated working changes; do not overwrite it for an audit.

Run backend connection tests from `Backend` with the project environment:

```powershell
.\venv\Scripts\python.exe -m pytest tests/test_chat_connection_manager.py -q
```

The Redis broker test requires an isolated loopback `LMS_TEST_REDIS_URL`. Database tests require an isolated `LMS_TEST_DATABASE_URL`; do not point mutation tests at live data.

## AWS web acceptance, 7 December 2026

At `https://3-104-157-30.sslip.io`, separate principal and staff browser sessions exchanged direct messages without reloading. The staff message persisted after a full reload; opening it as principal changed the sender's status to Read. A later staff message changed to Read live. Typing appeared in the other account's open conversation and cleared when the draft was emptied.

The principal created a group with staff, and messages moved in both directions. A broadcast announcement reached staff live, while the recipient saw the read-only notice and no composer. Removing staff from group and broadcast removed each conversation from the staff list live. All temporary test groups and broadcasts were left by the owner; neither account lists them now. One new group did not appear in the staff list until reload, but a repeated group creation and the broadcast creation appeared live. This is an intermittent observation, not a consistently reproduced failure.

On the Poco F7 in Chrome, opening the old deployed web composer with the Android keyboard left the conversation area blank while the composer stayed above the keyboard. The `h-screen` chat shell did not track the visual viewport height. `AppLayout` now adjusts that shell on mobile `visualViewport` resize; a focused regression test covers the shrink and recovery. After deploying commit `59f2d6f` to Lightsail, the phone displayed the header, messages, composer, and Android keyboard together while typing. Dismissing the keyboard returned the composer to the bottom. HTTPS `/health/ready` and the deployed `AppLayout` asset both returned HTTP 200. The previous Caddy image is tagged `school-lms-caddy:pre-chat-20261207` for rollback.

A further phone check exposed a focus scroll case: Chrome moved the visual viewport down while keeping the document at scroll position zero, which placed the composer above the keyboard with a large blank area below it. The layout now tracks both `visualViewport.height` and `visualViewport.offsetTop`, including viewport scroll events. The regression test covers keyboard opening, movement, closing, and desktop width.

Commit `dd3196b` was deployed to Lightsail as a frontend-only Caddy image after the focused test, lint, both typechecks, and production build passed. The Caddy service became healthy and HTTPS `/health/ready` returned 200; the prior image is tagged `school-lms-caddy:pre-viewport-offset-20261207`. On the Poco F7, opening the principal-to-staff chat, focusing the composer, typing, dismissing the keyboard, and refocusing kept messages, composer, and keyboard aligned. The draft was cleared without sending.

After the local fixes, frontend lint, both typechecks, the production build, `test_chat_date.js`, and the focused chat/layout tests passed. The full coverage run passed with one worker (20 files, 139 tests); the first parallel run failed while starting workers on Windows. The headless Antigravity review could not produce a result because it requested an MCP permission denied by the read-only session settings.

## Antigravity review

The installed CLI can review without taking control of the IDE window:

```powershell
.\scripts\verify-with-antigravity.ps1 -Check "Review the current web chat changes against the backend API and report concrete issues." -DiffPaths Backend/app/api/v1/endpoints/chat.py,Backend/app/services/chat_service.py,Backend/app/repositories/chat_repository.py,Frontend/src/pages/chat,Frontend/src/components/chat,Frontend/src/api/chatService.js,Frontend/src/hooks/useChatSocket.js -Timeout 10m
```

The script uses plan mode and a session-only settings file that denies commands and file writes. `-DiffPaths` embeds the selected tracked diff in the prompt, so Antigravity can review without local tool permissions or desktop control. It fails if a headless permission denial leaves the response empty. It requires an authenticated CLI session and network access. If the CLI reports an expired login, authenticate the CLI once in a normal terminal; the IDE sign in is a separate session. In a restricted Codex shell, run the review with approved network access. The sandbox placeholder proxy at `127.0.0.1:9` cannot reach Antigravity. The CLI settings stay in the repository and do not change your global Antigravity preferences.

## Live acceptance

Use synthetic staff and principal accounts in one isolated school. Verify send, receive, refresh persistence, same sender in two tabs, unread counts and read receipts, group and broadcast permissions, add/remove/leave, older history beyond 50 messages, reconnect, and error recovery. Record what was exercised; source review and unit tests alone do not establish live readiness.
