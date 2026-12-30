# SmashZ

Mobile-first, offline-capable PWA for hosting, live-scoring, and following local badminton tournaments with real-time spectator updates powered by **Supabase Realtime**.

- **Live Production URL:** https://smashz.vercel.app
- **Design System Preview:** `/styleguide`

## Folder Structure

```text
├── public/                 # Static assets (e.g. sponsor logo learnplus-logo.jpeg)
├── src/
│   ├── components/         # Reusable Courtside Scoreboard UI components
│   ├── domain/             # Pure TypeScript scoring, scheduling & playoff engines + Vitest tests
│   ├── lib/                # Supabase client & cloud serialization helpers
│   ├── screens/            # Top-level screens (TournamentHubScreen, AdminScreen)
│   ├── state/              # React state hooks & localStorage/Supabase sync (useTournamentHub)
│   ├── styleguide/         # Design system showcase route & mock data
│   ├── utils/              # View adapters & Admin PIN storage helpers
│   ├── App.tsx             # Root router, tab navigation, live playoff console integration
│   ├── index.css           # Self-hosted fonts, CSS variables & scoreboard animations
│   └── main.tsx            # Entry point
├── .env.example            # Environment variable template
├── PROJECT_STATUS.md       # Single source-of-truth status & changelog
├── vercel.json             # SPA rewrite rules for Vercel
└── vite.config.ts          # Vite + React + vite-plugin-pwa configuration
```

## Environment Variables

Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

| Variable | Description | Default / Example |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL | `https://your-project.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon/public key | `eyJ...` |
| `VITE_COMMITTEE_PIN` | Default 4-digit Admin PIN (can be changed in-app) | `2580` |

## Commands

```bash
# Install dependencies
npm install

# Run local dev server
npm run dev

# Run unit tests (Vitest)
npx vitest run

# Type-check & build production bundle
npm run build

# Deploy to Vercel production
vercel --prod --yes
```
