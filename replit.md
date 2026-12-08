# Masjid Zakat Screens

Turns any masjid TV into a display of verified local zakat needs from LaunchGood. No user accounts. Hackathon project: judges open a public link and scan QR codes on a phone; working beats polished.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9; Express 5 API; PostgreSQL + Drizzle; Orval codegen; React + Vite frontend (`artifacts/zakat-screens`, served at `/`)

## Where things live

- API contract: `lib/api-spec/openapi.yaml`
- DB schema (boards, geocode cache): `lib/db/src/schema/boards.ts`
- Campaign data source (single swap point: sample → CSV → LaunchGood API): `artifacts/api-server/src/lib/campaigns/`
- Geocoding: `artifacts/api-server/src/lib/geocode.ts`; screen assembly: `artifacts/api-server/src/lib/screen.ts`
- Frontend pages: `artifacts/zakat-screens/src/pages/setup.tsx` (`/`), `screen.tsx` (`/b/:boardId`)

## Milestone plan (agreed with user)

- M1 (done): setup page + both layouts on sample data, published.
- M2: real data path (CSV loader, LaunchGood stub, key in Secrets), sort by % funded then nearest, radius widening 25→50→75→100 km then zakat.com referral empty state, 10-min refresh with per-board server cache, geocode unique city+postal_code combos for campaigns missing lat/lng (cached).
- M3: TV readability at 5 m.
- M4: QR redirect `/s/:boardId/:itemId` with scan logging, `/stats` page (never on screens).

## Product rules

- Show only status=active and zakat_verified=true. Never show photos or personal names. No payments, no tax-deductible claims.
- title = one-line description, city = neighbourhood.
- 100% funded + active + verified = "Recently met": side panel only, removed from rotation.
- Totals in the board's majority currency (labelled); each card shows its own currency. No exchange rates.
- Board layout rotates pages of up to 4 every 20 s; single slide rotates every 12 s.
- Screen footer: "Verified zakat-eligible needs on LaunchGood".

## Gotchas

- Nominatim has poor Canadian postal-code coverage; Canadian codes fall back to an FSA centroid from Zippopotam.us. All lookups are cached in `geocode_cache`.
- Sample campaign URLs point to the LaunchGood homepage with a `?sample=` marker until real campaign URLs arrive.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
