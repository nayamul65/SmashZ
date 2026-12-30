# SmashZ — Project Status (Single Source of Truth)

> **AI Maintenance Rule:** Always read this file before making changes. After completing any prompt, update the relevant sections and append a brief entry to the **Changelog** so future sessions stay accurate and never hallucinate features.

---

## 1. Project Overview & Stack

- **App:** SmashZ — mobile-first, offline-capable PWA for hosting, live-scoring, and following a local badminton tournament ("Courtside Scoreboard" light-only design).
- **Framework & Build:** React `^18.3.1`, TypeScript `~5.6.2`, Vite `^6.0.5`, Vitest `^2.1.8` (`vitest run`).
- **Styling & Fonts:** Tailwind CSS `^3.4.17` with CSS custom properties in `src/index.css` and `tailwind.config.js`; `lucide-react` `^0.469.0` icons; self-hosted `@fontsource/inter` `^5.1.1` and `@fontsource/barlow-condensed` `^5.1.1`.
- **PWA:** `vite-plugin-pwa` `^0.21.1` (`registerType: 'autoUpdate'`, Workbox `generateSW`, precaching `**/*.{js,css,html,woff,woff2,svg,png}`).
- **Deployment Setup:**
  - Vercel project linked in `.vercel/project.json`: `projectName: "smashz"`, `projectId: "prj_t9WIoNT5TA9Rrm3qJ1KOaLmqabap"`.
  - SPA rewrite rule in `vercel.json`: `{ "source": "/(.*)", "destination": "/index.html" }`.
  - Environment config in `.env` and `.env.example`: `VITE_COMMITTEE_PIN=2580`.
- **Cloud Sync (Supabase Realtime):**
  - `src/lib/supabase.ts` initializes `@supabase/supabase-js` from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (gracefully disabled when env vars are missing so tests/offline mode never crash).
  - Syncs `public.tournaments` (`id`, `name`, `data`, `admin_pin`, `updated_at`) with initial fetch, automatic seed push when empty, background upsert on every local change with offline retry queue (`pendingRecordsRef`), and Realtime `postgres_changes` subscription for live spectator updates across devices.
- **Exact Local Persistence Keys (Browser `localStorage` offline cache/fallback):**
  - `smashz-hub-v1` — Multi-Tournament Hub (`TournamentHubState`: `tournaments[]`, `activeTournamentId`), managed in `src/state/useTournamentHub.ts`.
  - `smashz-tournament-v2` — Legacy single-tournament key preserved intact as a non-destructive backup after automatic migration into `idiots-hub`.
  - `smashz-admin-pin` — optional custom 4-digit Admin PIN overriding `VITE_COMMITTEE_PIN` / `'2580'` (`src/utils/adminPin.ts`).
  - `smashz-admin-unlocked` — `'1'` when Admin is unlocked (`src/App.tsx`).

---

## 2. Implemented Features (Verified in Code)

- **Design System & `/styleguide` Route**
  - Route `/styleguide` renders all components with mock data (`src/App.tsx`, `src/styleguide/StyleguidePage.tsx`, `src/styleguide/mockData.ts`).
  - Fixed solid-white 56px top bar (`bg-bg border-b border-line z-40`), 20px top clearance padding on `<main>`, and fixed 64px bottom nav (`Live`, `Schedule`, `Tables`, `Admin`) with 3px emerald top indicator (`src/components/AppShell.tsx`).
  - Signature dark ink scoreboard panel with court center divider line, animated score slide-up, serve bar + S1/S2 dots, and amber `1-Serve Rule (14 pts)` badge (`src/components/LiveScoreboardCard.tsx`, `src/index.css`).
- **4-Digit Committee Admin PIN Gate & Change Admin PIN**
  - Touch PIN pad reading custom PIN from `localStorage` (`smashz-admin-pin`) with fallback to `import.meta.env.VITE_COMMITTEE_PIN || '2580'`, shows red `"Incorrect PIN"` on wrong entry, persists unlock in `localStorage` (`smashz-admin-unlocked`), and provides a `"Lock Admin"` button (`src/components/AdminPinGate.tsx`, `src/utils/adminPin.ts`, `src/App.tsx`, `src/screens/AdminScreen.tsx`).
  - **Change Admin PIN** modal in `AdminScreen.tsx` validates Current PIN, New PIN (4 numeric digits), and Confirm New PIN inline, saves to `localStorage` (`smashz-admin-pin`), displays `"Admin PIN updated"`, defaults to `"Save & Lock Admin"` (toggleable) for clean handover, and notes that the change is local to this device until cloud sync is added.
  - `Live`, `Schedule`, `Tables`, and the Team Drawer require no PIN.
- **15-Point Side-Out Scoring Engine & 14-Point Rule**
  - Pure TypeScript functions in `src/domain/scoring.ts`: `startMatch`, `scorePoint`, `sideOut`, `undoLastAction`, `setDirectFinalScore`, `declareEarlyWinner`, `isOneServeRuleActive`, `takeSnapshot`.
  - Opening phase (`firstPointScored = false`): 1 serve per turn, `serverNumber` stays `1`.
  - Normal phase: 2 serves per turn (`S1` → `S2` → opponent `S1`).
  - Opponent drop rule: if opponent is at `14` and their `dropUsed` is `false`, scoring drops them to `13` and sets `dropUsed = true` (once per team per match).
  - Exact 14-point 1-serve rule via `turnStartedAt14`: reaching `14` on an existing turn keeps `turnStartedAt14 = false` (team keeps `S2`); starting a new turn via side-out while already at `14` sets `turnStartedAt14 = true` (capped at 1 serve, shows amber badge).
  - Win at `15` completes the match; snapshot-based `Undo`; validated Direct Final Score; Declare Winner Early (`Walkover / Forfeit`, `Injury / Retired`, `Committee Decision`).
  - Covered by 9 passing unit tests in `src/domain/scoring.test.ts`.
- **Seeded Default Round 1 Teams & 10-Match Schedule**
  - Initializes directly in `currentStage: 'round1'` (`createDefaultSeedState` in `src/state/useTournament.ts`).
  - 5 default teams: `Shakil & Player 1B`, `Rishad & Player 2B`, `Tamim & Player 3B`, `Nirov & Player 4B`, `Brinto & Player 5B`.
  - 10 matches in exact no-back-to-back order (`matchOrder` 1–10), all `status: 'scheduled'`.
  - **Edit Team / Players** bottom sheet in Admin updates display name/players across `teams` and archived `round1Snapshot` (`src/screens/AdminScreen.tsx`, `src/state/useTournament.ts`).
  - **Start New Tournament** setup wizard (Single Add or Bulk Paste, auto-defaulting blank names to `Team 1`–`5` and `Player 1A`–`5A`) shown after resetting (`src/screens/AdminScreen.tsx`).
- **Top 4 Round 2 Qualification Logic & Standings UI**
  - Automatic Round 1 end progression saves `round1Snapshot` and advances **Top 4** (`rows.slice(0, 4)`), eliminating only Rank 5 (`rows.slice(4)`) (`src/state/useTournament.ts`).
  - Round 1 `StandingsTable` defaults to `qualifyingCount = 4` with cutoff dashed line after row 4 and caption `"Top 4 teams qualify for Round 2. Rank 5 is eliminated."` (`src/components/StandingsTable.tsx`, `src/App.tsx`).
  - Round 1 all-5-tied detection triggers `lottery_playin` and shows the `"Run Digital Lottery"` alert card in Admin (`src/domain/scheduling.ts`, `src/screens/AdminScreen.tsx`).
  - Covered by 5 passing unit tests in `src/domain/scheduling.test.ts`.
- **Flexible / Out-of-Order Match Scheduling**
  - Schedule tab shows `"Start Now"` (or `"Resume"` if a match was paused with points) on unplayed matches when Admin is unlocked (`src/components/ScheduleRow.tsx`, `src/App.tsx`).
  - Admin scoring console includes a `"Select / Switch Match"` button and bottom sheet (`src/screens/AdminScreen.tsx`).
  - Starting another match while one is already `live` prompts a confirmation sheet showing the live match's score; confirming pauses the old match (preserving score, server, and `undoStack`) as `scheduled` and starts/resumes the new match (`src/state/useTournament.ts`).
- **Synchronous Local Persistence, JSON Backup/Restore & Reset Confirmation**
  - `commitState` writes every mutation synchronously to `localStorage` (`src/state/useTournament.ts`).
  - **Export Backup** (downloads `smashz-backup-YYYY-MM-DD.json`) and **Import Backup** (validates JSON shape and restores state) live in Admin (`src/screens/AdminScreen.tsx`, `src/state/useTournament.ts`).
  - **Reset / Archive Tournament?** confirmation bottom sheet required before clearing state (`src/screens/AdminScreen.tsx`).
- **Multi-Tournament Hub & Safe Migration**
  - Root `/` (without `?t=`) renders `TournamentHubScreen` listing all tournaments with `Active` / `Archived` badges, team counts, match progress, and sponsor badges (`src/screens/TournamentHubScreen.tsx`, `src/state/useTournamentHub.ts`).
  - Automatic first-load migration copies legacy `smashz-tournament-v2` (without deleting it) into `"Idiots Hub Badminton Tournament"` (`id: 'idiots-hub'`, `slug: 'idiots-hub'`, `status: 'active'`, `sponsor: { label: 'Sponsored by', name: 'Learnplus', logoUrl: '/learnplus-logo.jpeg' }`).
  - Admin-only `"+ New Tournament"` modal creates tournaments with unique slugs and optional sponsor metadata; Admin can archive/unarchive tournaments without overwriting history.
- **Sponsor Branding (`SponsorBadge`)**
  - Compact `"Sponsored by"` badge with white pill background (`src/components/SponsorBadge.tsx`) displayed in the Tournament Hub card, Tournament Header, and Page Playoff Final / Champion card. Falls back cleanly to a text badge if `/learnplus-logo.jpeg` fails to load.
- **Login-Free Shareable Links & Spectator View**
  - Query routing `/?t=<slug-or-id>` lands directly inside that tournament in read-only spectator mode with no PIN prompt and all Admin buttons hidden (`src/App.tsx`).
  - `"Copy Share Link"` button in Admin and share icon in the tournament header copy the full `?t=<slug>` URL.
  - Schedule tab includes a prominent **Live Now** scoreboard when a match is live and filter pills **`All` | `Remaining` | `Done`**.
- **Round 2: 4-Team IPL-Style Page Playoff Bracket ("Map to Final")**
  - Pure playoff engine in `src/domain/playoff.ts` with 5 passing Vitest tests in `src/domain/playoff.test.ts`.
  - Auto-seeding tiebreaker order: wins/points → head-to-head → game/set difference → point difference.
  - Best-of-3 sets to 21 (rally scoring, win by 2, hard cap at 30).
  - Dependency locks: `Q2` locked (`Waiting for Q1 & E`) until both `Q1` and `E` finish; `Final` locked (`Waiting for Q1 & Q2`) until both `Q1` and `Q2` finish.
  - Admin controls (`src/components/PlayoffControlsModal.tsx`, `src/screens/AdminScreen.tsx`): Auto-Generate Playoff Bracket, Manual Seed Override (`#1`–`#4` with overwrite warning if playoff scores exist), live `+1` / direct set editor, Walkover advancement, and Canceled Match (higher original seed advances automatically).
  - Visual bracket rendered in `src/components/PlayoffBracketView.tsx` showing seed badges, `Double Chance` / `Single Chance` labels, set scores, final placements (`1st Champion`–`4th Place`), and sponsor badge on Final.
- **Team History Drawer & Champion View**
  - Every team name on Live, Schedule, Tables, and Scoring Console opens `TeamDrawer` showing status badge, players, `P W L PF PA PD`, and match history (`src/components/TeamDrawer.tsx`, `src/utils/adapters.ts`).
  - Final match completion renders `ChampionCard` on the Live tab (`src/components/ChampionCard.tsx`, `src/App.tsx`).

---

## 3. Current Known Gaps / Bugs / Missing Features

- **Missing `public/learnplus-logo.jpeg` Asset:** ~~Missing~~ **Resolved:** renamed `public/learnplus-logo.jpeg.jpeg` to `public/learnplus-logo.jpeg` (verified JPEG header `FF-D8-FF-E0`). `SponsorBadge` now renders it at `h-4 w-auto object-contain` with vertical centering.
- **No Cloud Database or Realtime Sync:** ~~Missing~~ **Resolved:** Supabase Realtime sync (`src/lib/supabase.ts`, `src/state/useTournamentHub.ts`) now syncs Multi-Tournament Hub data, live scores, brackets, and Admin PIN across devices while keeping `localStorage` as offline cache/fallback.
- **No IndexedDB / Persistent `syncQueue`:** `pendingCount` in `src/state/useTournament.ts` is an in-memory React state counter that increments while offline, resets to `0` on `online`, and does not flush to any server.
- **Tiebreaker UI Not Wired Up:** `generateTiebreakerMatch` (`src/domain/scheduling.ts`) and `addTiebreaker` (`src/state/useTournament.ts`) exist, but neither `src/App.tsx` nor `src/screens/AdminScreen.tsx` exposes a button/modal to schedule a tiebreaker match.
- **No Manual Override UI for Digital Lottery:** `runDigitalLottery(override?)` accepts a manual pairing argument, but Admin only calls `runDigitalLottery()` (random pairing only).
- **No Edit Completed Match Result / Stage Rebuild UI:** Editing a completed match score after the next stage has been generated (warning + rebuilding Round 2 / Final) is not implemented in the UI.
- **Missing PWA Manifest Icons:** `vite.config.ts` sets `icons: []` in the web app manifest; mobile home-screen installability icons (192×192, 512×512) are not yet added.
- **Client-Side 4-Digit PIN Only:** Current gate is a client-side `localStorage` lock (`VITE_COMMITTEE_PIN=2580`), not authenticated backend security (no Firebase Auth / Supabase Auth).
- **No Automated Browser / Component Tests:** Only pure domain logic is tested in Vitest (`14` unit tests). No Playwright/E2E or automated 390×844 screenshot verification has been run in this environment (Chrome DevTools remote debugging was unavailable).
- **Production Vercel Deploy Pending Login:** `.vercel/project.json` is linked to `smashz`, and `vercel.json` is created, but CLI production deploy from this session was blocked by missing/expired Vercel credentials (`login_required`).

---

## 4. Business Rules & Constraints

- **Format:** 5-team Round 1 single round-robin (10 matches, fixed no-back-to-back order: `1-2, 3-4, 1-5, 2-3, 4-5, 1-3, 2-4, 3-5, 1-4, 2-5`).
- **Qualification:** **Top 4 teams** (ranks 1–4) qualify for Round 2; **Rank 5** is eliminated.
  - All-5-tied edge case on table points triggers the Digital Lottery Knockout (2 play-in, 3 byes → 4-team Round 2).
- **Ranking Order:** Tiebreaker winner (if any, without adding to table stats) → Table Points (`2` per win) → PD → PF → 2-way Head-to-Head.
- **Scoring Rules:**
  - Single game, first to **15** wins, no deuce.
  - Side-out scoring (only the serving team can score).
  - Opening phase (`firstPointScored = false`): 1 serve per turn (`S1` only).
  - Normal phase: 2 serves per turn (`S1` → `S2` → side-out).
  - 14→13 opponent drop occurs **once per team per match**.
  - **14-point 1-serve rule:** reaching `14` during an existing turn keeps `S2`; starting a new turn via side-out while already at `14` sets `turnStartedAt14 = true` and forces a 1-serve cap (`S1` only).
- **Scheduling Flexibility:** Committee can start or resume **any unplayed match in any order** while keeping match numbers and fixed opponents intact. Switching away from a `live` match requires confirmation and preserves its in-progress score.
- **Design Constraints:** Light mode only, Courtside Scoreboard tokens only (no raw hex in components), no gradients/glassmorphism/purple/indigo/emoji icons/browser `alert()`/`confirm()`.

---

## 5. Key File Map

- `PROJECT_STATUS.md` — This single source-of-truth status doc.
- `vercel.json` — SPA rewrite config for Vercel.
- `vite.config.ts` — Vite + React + `vite-plugin-pwa` config.
- `.env` / `.env.example` — `VITE_COMMITTEE_PIN` (`2580`).
- `src/index.css` / `tailwind.config.js` — Fonts, CSS variables, theme tokens, scoreboard animations.
- `src/domain/types.ts` — Core TypeScript interfaces (`TournamentState`, `Match`, `Team`, `StandingsRow`, etc.).
- `src/domain/scoring.ts` & `src/domain/scoring.test.ts` — Pure scoring engine & 9 Vitest tests.
- `src/domain/scheduling.ts` & `src/domain/scheduling.test.ts` — Schedule generation, standings ranking, lottery, status helpers & 5 Vitest tests.
- `src/domain/playoff.ts` & `src/domain/playoff.test.ts` — 4-team Page Playoff engine (best-of-3 to 21, cap 30, Q1/E/Q2/F progression, locks, walkover, cancel) & 5 Vitest tests.
- `src/state/useTournamentHub.ts` — Multi-Tournament Hub hook persisted in `smashz-hub-v1` with non-destructive migration from `smashz-tournament-v2`, sponsor support, and playoff actions.
- `src/state/useTournament.ts` — Legacy/default Round 1 seed generator (`createDefaultSeedState`, `createEmptyState`).
- `src/screens/TournamentHubScreen.tsx` — Root Tournament Hub listing, `+ New Tournament` modal, archive/unarchive controls.
- `src/components/SponsorBadge.tsx` — `"Sponsored by"` pill with logo and fallback.
- `src/components/PlayoffBracketView.tsx` & `src/components/PlayoffControlsModal.tsx` — Visual **Map to Final** bracket, Manual Seed Override modal, and Best-of-3 Playoff Scoring / Walkover / Cancel sheet.
- `src/lib/supabase.ts` — Safe Supabase client initialization, cloud serialization/deserialization helpers, fetch/upsert/PIN update helpers.
- `src/utils/adminPin.ts` — Dynamic Admin PIN helper reading/writing `smashz-admin-pin` with fallback to `VITE_COMMITTEE_PIN || '2580'`.
- `src/utils/adapters.ts` — Maps domain types to view component props and Team Drawer history.
- `src/App.tsx` — App routing (`/` vs `/styleguide`), tab navigation, Admin PIN unlock persistence (`smashz-admin-unlocked`), Schedule `"Start Now"` confirmation sheet.
- `src/screens/AdminScreen.tsx` — Setup wizard, live scoring console, `"Select / Switch Match"` sheet, Digital Lottery trigger, Edit Team/Players sheet, JSON Export/Import, Reset confirmation, Match Overrides (`More`).
- `src/components/` — `AppShell`, `Wordmark`, `StatusPill`, `LiveScoreboardCard`, `ScheduleRow`, `StandingsTable`, `TeamDrawer`, `ScoringConsole`, `ChampionCard`, `AdminPinGate`, `StateViews`.
- `src/styleguide/` — Design system showcase route (`/styleguide`) and mock data.

---

## 6. Next Planned Work

- Add cloud database & realtime sync (e.g., Supabase Realtime or Firebase Firestore) with a persistent offline queue so spectators on other devices receive live updates.
- Add PWA app icons (`192×192`, `512×512`) to `vite.config.ts` / `public/`.
- Wire up the **Tiebreaker** scheduling UI (`addTiebreaker`), **Digital Lottery manual pairing override** UI, and **Edit Completed Match Result** (with stage-rebuild warning) in `AdminScreen.tsx`.
- Complete Vercel authentication and run production deploy (`vercel deploy --prod`).
- Verify mobile UI screenshots at `390×844` across all tabs (`Live`, `Schedule`, `Tables`, `Admin`, PIN gate, Team Drawer).

---

## 7. Changelog (Update After Every Prompt)

- **2026-12-30 (Cleanup & README):** Removed unused `PlayoffMatchModal` dead code from `src/components/PlayoffControlsModal.tsx` (now using unified `ScoringConsole`), verified zero `console.log` calls in `src/` and proper `.gitignore` coverage (`.env`, `node_modules/`, `dist/`, `.vercel/`), added `README.md` with folder structure, env vars, and commands. Verified `npx vitest run` (`20/20`) and `npm run build`.
- **2026-12-30 (Full-tournament Team Drawer & Schedule):** Updated `toDrawerTeam()` (`src/utils/adapters.ts`) and `TeamDrawer.tsx` to include all stages (Round 1 + `Qualifier 1`, `Eliminator`, `Qualifier 2`, `Final`) with `Overall Stats • All Stages` and accurate playoff badges (`Champion`, `Finalist`, `Round 2`, `Eliminated`). Updated the **Schedule** tab (`src/App.tsx`, `ScheduleRow.tsx`) to show all Round 1 and playoff matches (`All (14)`, `Remaining`, `Done`) with `Q1` / `E` / `Q2` / `FINAL` badges, `TBD` placeholders, and Admin **`Start Now` / `Re-open / Edit`** buttons. Round 1 standings table calculations remain untouched.
- **2026-12-30 (Reset Match for Playoffs):** Added `resetPlayoffMatch()` in `useTournamentHub.ts` and a **`Reset Match (0–0, Scheduled)`** button with confirmation dialog inside the playoff **`RE-OPEN / EDIT`** view and **`More Options`** sheet (`App.tsx`). Clears score to `0–0`, resets status to `scheduled`, clears winner/serve/drop flags and `undoStack`, restores `currentStage` from `completed` to `round2` when resetting Final, and upserts to Supabase immediately.
- **2026-12-30 (Unified Round 1 & Playoff live scoring):** Replaced the separate `PlayoffMatchModal` manual form with the exact same `ScoringConsole` + `scoring.ts` engine used in Round 1 (`playoffMatchToMatch`, `applyMatchToPlayoffBracket` in `src/domain/playoff.ts`, `beginPlayoffScoring` / `updatePlayoffScoring` in `useTournamentHub.ts`). All playoff matches (`Q1`, `E`, `Q2`, `F`) now support serving team selection, `S1`/`S2` dots, `1-Serve Rule (14 pts)` amber badge, opponent drop rule, `Undo` stack, live spectator scoreboard on the `Live` tab, and automatic winner advancement.
- **2026-12-30 (Single-game playoff fix + Header Lock Admin):** Switched Round 2 playoffs (`Q1`, `E`, `Q2`, `F`) from Best-of-3 to 21 to the exact same single game to `15` as Round 1 (`src/domain/playoff.ts`, `PlayoffBracketView.tsx`, `PlayoffControlsModal.tsx`), added `normalizePlayoffBracket()` to convert legacy multi-set / false `Walkover / Withdrawal` records (`10–15`, `15–8`) into clean `Final` match scores, and added a persistent **`Lock`** button in the top header (`AppShell.tsx`) whenever Admin is unlocked. Verified `npx vitest run` (`20/20`) and `npm run build`.
- **2026-12-26 (Supabase sync root-cause fix):** Fixed React 18 batching bug in `useTournamentHub.ts` (`commitActiveData`, `createTournament`, `toggleArchiveTournament`) where `updatedRecord` was read before `setHub`'s updater ran so cloud upserts never fired. Added `isDefaultPlaceholderState()` so cloud data always overrides untouched placeholders (`Shakil & Player 1B`) on spectator devices and spectators never seed placeholders into Supabase. Added console warning logs in `src/lib/supabase.ts` on Supabase errors. Diagnosed Supabase `401 / 42501` (`permission denied for table tournaments` for `anon` role — requires `GRANT SELECT, INSERT, UPDATE ON public.tournaments TO anon;`).
- **2026-12-25 (Supabase Realtime sync):** Added `src/lib/supabase.ts` (safe env-var guard) and wired `useTournamentHub.ts` + `App.tsx` to sync Multi-Tournament Hub records, live scores, Page Playoff brackets, and Admin PIN with `public.tournaments` via `postgres_changes` Realtime while preserving `localStorage` offline cache and retry queue.
- **2026-12-25 (Change Admin PIN):** Added `src/utils/adminPin.ts` (`smashz-admin-pin` overriding `VITE_COMMITTEE_PIN || '2580'`) and the `"Change Admin PIN"` modal in `AdminScreen.tsx` with inline validation, `"Save & Lock Admin"` handover toggle, success notice, and local-device helper note. Verified `npx vitest run` (`19/19`), `npm run build`, and `dist/learnplus-logo.jpeg`.
- **2026-12-25 (Logo fix):** Found `public/learnplus-logo.jpeg.jpeg` (genuine JPEG) causing the `/learnplus-logo.jpeg` `<img>` fallback to plain `LEARNPLUS` text. Renamed it to `public/learnplus-logo.jpeg`, aligned `SponsorBadge.tsx` to `h-4 w-auto object-contain` with vertical centering and `imgFailed` reset on `logoUrl` change, and verified `npm run build`.
- **2026-12-25:** Added Multi-Tournament Hub (`smashz-hub-v1`) with non-destructive migration of `smashz-tournament-v2` into `"Idiots Hub Badminton Tournament"`, sponsor branding field (`Sponsored by Learnplus`, `/learnplus-logo.jpeg` with text fallback since `public/` does not exist yet), login-free `?t=<slug>` shareable spectator links, Schedule `Live Now` + `All | Remaining | Done` filter pills, and full 4-team IPL-style Page Playoff bracket (`Q1`, `E`, `Q2`, `F`, best-of-3 to 21 cap 30, auto + manual seed override, walkover, canceled higher-seed advancement). Verified `npx vitest run` (`19/19` tests passing) and `npm run build` (zero errors).
- **2026-12-24:** Initial repository audit and created `PROJECT_STATUS.md`. Verified all source files, localStorage keys (`smashz-tournament-v2`, `smashz-admin-unlocked`), `.vercel/project.json` (`smashz`), Top 4 qualification, out-of-order match start UI, 14-point `turnStartedAt14` scoring rule, JSON backup/restore, and documented remaining gaps (no cloud sync, tiebreaker/lottery-override UI unwired, missing PWA icons, Vercel deploy awaiting login).
