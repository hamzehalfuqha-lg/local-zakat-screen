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
- Frontend pages: `artifacts/zakat-screens/src/pages/setup.tsx` (`/`), `screen.tsx` (`/b/:boardId`), `stats.tsx` (`/stats`)
- QR redirect `/s/:boardId/:campaignId` (served by the API server; its artifact routes `/api` and `/s`): `artifacts/api-server/src/routes/redirect.ts`; stats API: `routes/scans.ts`

## Milestone plan (agreed with user, revised: finish product on sample data first)

- M1 (done): setup page + both layouts on sample data.
- M2 (done): QR → `/s/:boardId/:campaignId` logs the scan and 302s straight to the campaign with UTM tags. Repeat hits within 10 s are collapsed by an anonymous `zs_sid` cookie set on the redirect. A scan without the cookie is always counted (no IP-based dedupe: shared masjid wifi would undercount; user decision). Insert is fire-and-forget. Any campaign still in the data redirects to its own page (even if funded/closed); only unknown IDs go to the LaunchGood homepage. No page in between. Also "$X to go" money line, header, sort by % funded then nearest, `/stats`.
- M3: screen polish for a real masjid TV test (queued: board QR codes at least 2x bigger, or 3 needs per page).
- M4: masjid admin tools.
- M5 (later): real data. CSV loader and LaunchGood API stub already exist but are inactive (sample data is used unless `data/campaigns.csv` exists or `CAMPAIGN_SOURCE` is set).

## Product rules

- Show only status=active and zakat_verified=true. Never show photos or personal names. No payments, no tax-deductible claims.
- title = one-line description, city = neighbourhood.
- 100% funded + active + verified = "Recently met": side panel only, removed from rotation.
- Totals in the board's majority currency (labelled); each card shows its own currency. No exchange rates.
- Board layout rotates pages of up to 4 every 20 s; single slide rotates every 12 s.
- Screen footer: "Verified zakat-eligible needs on LaunchGood". Header: "Zakat needs near [masjid name]".
- Scan counts never appear on screens; only on `/stats`.
- QR redirect adds utm_source=masjid_screen&utm_medium=qr&utm_campaign=[boardId].

## Gotchas

- Nominatim has poor Canadian postal-code coverage; Canadian codes fall back to an FSA centroid from Zippopotam.us. All lookups are cached in `geocode_cache`.
- Sample campaign URLs point to the LaunchGood homepage with a `?sample=` marker until real campaign URLs arrive.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
