<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# RunAnalytics — Project Guide

## Overview

**RunAnalytics** is a Next.js app that syncs running activities from Strava, stores them in a local SQLite database, and provides a dashboard with analytics and charts.

- **Tech stack:** Next.js 16, React 19, TypeScript, Prisma (SQLite), Recharts, Tailwind CSS 4, date-fns
- **Language:** Spanish UI
- **Data source:** Strava API v3 (OAuth2)
- **Database:** SQLite (`prisma/dev.db`)
- **Runtime:** Server-side cookies for token storage, Next.js App Router

## Quick Start

```bash
# Install dependencies
npm i

# Generate Prisma client
npx prisma generate

# Run dev server
npm run dev          # → http://localhost:3000

# Lint
npm run lint

# Build / start
npm run build
npm start
```

## Environment Variables

Required in `.env`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | SQLite connection string (e.g. `file:/path/to/prisma/dev.db`) |
| `STRAVA_CLIENT_ID` | Strava OAuth client ID |
| `STRAVA_CLIENT_SECRET` | Strava OAuth client secret |
| `STRAVA_REDIRECT_URI` | OAuth callback URL (e.g. `http://localhost:3000/api/strava/callback`) |

## Architecture

```
mystrava/
├── prisma/
│   ├── schema.prisma          # Prisma schema (SQLite, 1 model)
│   └── dev.db                 # Local SQLite database
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout (Navbar + footer, Geist font)
│   │   ├── page.tsx           # Home → DashboardContent
│   │   ├── activities/page.tsx → ActivitiesContent
│   │   ├── globals.css        # Tailwind 4 + dark mode CSS vars
│   │   └── api/
│   │       ├── activities/route.ts           # GET: last 6 months activities
│   │       ├── activities/filtered/route.ts  # GET: filtered by type/date range
│   │       ├── strava/
│   │       │   ├── authorize/route.ts        # GET: redirect to Strava OAuth
│   │       │   ├── callback/route.ts         # GET: OAuth callback, sync activities
│   │       │   └── sync/route.ts            # POST: manual sync (token refresh + fetch)
│   ├── components/
│   │   ├── layout/
│   │   │   └── Navbar.tsx          # Sticky header with nav + sync button
│   │   ├── dashboard/
│   │   │   ├── DashboardContent.tsx  # Main dashboard (stats + charts + list)
│   │   │   └── StatsCards.tsx       # 4 stat cards (activities, distance, avg km, elevation)
│   │   ├── activities/
│   │   │   ├── ActivitiesContent.tsx # Full activity list page
│   │   │   ├── ActivityList.tsx      # Reusable activity card list
│   │   │   └── ActivityFilters.tsx   # Training type filter pills
│   │   ├── charts/
│   │   │   ├── WeeklyKmChart.tsx     # Bar chart: km per week (Recharts)
│   │   │   ├── PaceEvolutionChart.tsx# Line chart: pace evolution (last 30)
│   │   │   ├── TypeDistributionChart.tsx # Donut chart: training type distribution
│   │   │   └── MonthlyVolumeChart.tsx    # Area chart: monthly volume
│   │   ├── strava/
│   │   │   └── StravaSyncButton.tsx  # Sync trigger button
│   │   └── ui/
│   │       ├── LoadingSkeleton.tsx   # Loading placeholders + spinners
│   │       ├── EmptyState.tsx        # Empty data placeholder
│   │       └── ErrorState.tsx        # Error placeholder with retry
│   └── lib/
│       ├── prisma.ts            # Prisma client singleton
│       ├── strava.ts            # Strava API types + OAuth + activity fetch
│       ├── config.ts            # Env validation helpers
│       └── activity-classifier.ts  # Heuristic training type classifier
└── .env
```

## Data Flow

```
Strava API
    │
    ▼
/api/strava/authorize ──→ Strava OAuth page
    │
    ▼
/api/strava/callback ──→ exchange code → tokens stored in cookies
    │                        │
    │                        ├─ fetch all activities (paginated)
    │                        ├─ filter running activities
    │                        ├─ classify training type (heuristic)
    │                        └─ upsert into SQLite
    │
    ▼
/api/strava/sync (POST) ──→ token refresh + incremental sync
    │
    ▼
/api/activities ──→ Prisma query → JSON
/api/activities/filtered ──→ Prisma query with filters → JSON
    │
    ▼
DashboardContent / ActivitiesContent (client-side data processing)
    │
    ▼
Charts (Recharts)
```

## Key Design Decisions

### Token Management
- Access/refresh tokens stored in **httpOnly cookies** (not localStorage)
- Access token expires after 1 hour; auto-refreshed on sync
- `strava_token_expires_at` cookie tracks expiration

### Activity Classification (`lib/activity-classifier.ts`)
Heuristic rules map activities into 4 training types:

| Type | Label | Criteria |
|---|---|---|
| `series` | "Series" | Strava workout_type 3/4, name keywords (interval, fartlek, velocidad, etc.), high speed ratio |
| `suave` | "Suave" | Name keywords (easy, recovery, suave), low speed ratio + slow pace |
| `tirada_larga` | "Tirada Larga" | Distance ≥ 18km (high confidence) or 10-18km (lower confidence) |
| `carrera` | "Carrera" | Default fallback |

### Data Fetching
- **Dashboard** (`/api/activities`): Last 6 months of activities, aggregated on the client
- **Filtered** (`/api/activities/filtered`): By `trainingType` and/or date range
- All aggregation (weekly/monthly km, pace evolution, type distribution) happens **client-side** in `DashboardContent`
- `bigint` → `number` conversion in API responses (Prisma returns `BigInt`)

### Styling
- Tailwind CSS v4 with `@import "tailwindcss"` (no config file)
- Dark mode via `prefers-color-scheme` media query + CSS custom properties
- Geist Sans/Mono fonts from `next/font/google`

## Adding a New Page

1. Create `src/app/<name>/page.tsx` (export default function component)
2. If it needs data, create `src/app/api/<name>/route.ts`
3. Add to `navItems` in `src/components/layout/Navbar.tsx`
4. Use existing UI components from `src/components/ui/` for states

## Adding a New Chart

1. Create `src/components/charts/<Name>Chart.tsx`
2. Use Recharts components (`BarChart`, `LineChart`, `PieChart`, `AreaChart`, etc.)
3. Accept `data` prop as single argument
4. Use `ResponsiveContainer` with fixed height
5. Style axes/tooltips consistently with existing charts (gray-500/400 text, rounded tooltips)

## Prisma Changes

After modifying `prisma/schema.prisma`:

```bash
npx prisma generate   # regenerate client
```

The client is output to `src/generated/prisma/` (not `node_modules/.prisma`).

## Important Notes

- **No server-side data caching**: All data fetched client-side via `fetch()` (no-cache by default)
- **No authentication**: App relies on Strava OAuth cookies; no user accounts
- **Single athlete**: App is designed for one user's Strava data
- **Running-only**: Only Run/Trail Run/Mountain Run activity types are synced
- **3-year fetch window**: Strava API fetches activities from the last 3 years
- **Rate limiting**: Built-in retry with exponential backoff for Strava 429 responses
- **Prisma `bigint` → `number`**: All API routes convert `stravaId` from `BigInt` to `number` for JSON serialization
