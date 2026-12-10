# Local Zakat Screen

(Formerly "Spread the Cloth" and "Masjid Zakat Screens"; artifact slug is still `zakat-screens`.) Turns any masjid TV into a display of verified local zakat needs from LaunchGood. No user accounts. Hackathon project: judges open a public link and scan QR codes on a phone; working beats polished.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9; Express 5 API; PostgreSQL + Drizzle; Orval codegen; React + Vite frontend (`artifacts/zakat-screens`, served at `/`)

## Where things live

- **All user-facing wording: `lib/content/src/index.ts` (`@workspace/content`)**, shared by the web app and the API server (need sentences, met message, consent text). Edit copy there only. Copy direction (CEO, overrides earlier copy): super obvious, plain words, no metaphors; no Arabic line, no "cloth" wording, no Bilal story card, no linen texture.

- API contract: `lib/api-spec/openapi.yaml`
- DB schema (boards, geocode cache): `lib/db/src/schema/boards.ts`
- Campaign data source (single swap point: sample → CSV → LaunchGood API): `artifacts/api-server/src/lib/campaigns/`
- Geocoding: `artifacts/api-server/src/lib/geocode.ts`; screen assembly: `artifacts/api-server/src/lib/screen.ts`
- **Production screen = the v3 one-page design (approved Dec 10, 2026)**, ported into `zakat-screens/src/screen/` (pages `home`, `saved`, `settings`; components; wording in `screen/content.ts`). `/` is the screen itself: needs show straight away, postcode box to change area (`?postal=` / `?postcode=` / `?zip=` in the link fixes the area and hides the postcode box and "Change"; `?near=` only pre-fills), gear drawer to name/save (→ `/m/<code>` + admin link). No separate setup page: `/setup` and `/preview/*` redirect to `/`; old `/b/<id>` links redirect to `/m/<shortCode>` (keeps `?layout=`, `?demo=`). Saved screens send the TV heartbeat.
- Other frontend pages: `admin.tsx` (`/admin/:token`), `ops.tsx` (`/ops`, `/stats`), `public-board.tsx` (`/poster/:code`, `/n/:code`), `need.tsx`, `ask.tsx`, `community.tsx`, `demo-flow.tsx`. Whole app uses the LaunchGood look (`index.css` copied from v3).
- QR redirect `/s/:boardId/:campaignId` (served by the API server; its artifact routes `/api` and `/s`): `artifacts/api-server/src/routes/redirect.ts`
- Admin/ops API: `routes/admin.ts`, `routes/ops.ts`; security helpers (tokens, rate limits, name filter, ops password): `lib/security.ts`; dashboard numbers: `lib/dashboard.ts`; demo scans: `lib/demo-scans.ts`

## Milestone plan (agreed with user, revised: finish product on sample data first)

- M1 (done): setup page + both layouts on sample data.
- M2 (done): QR → `/s/:boardId/:campaignId` logs the scan and 302s straight to the campaign with UTM tags. Repeat hits within 10 s are collapsed by an anonymous `zs_sid` cookie set on the redirect. A scan without the cookie is always counted (no IP-based dedupe: shared masjid wifi would undercount; user decision). Insert is fire-and-forget. Any campaign still in the data redirects to its own page (even if funded/closed); only unknown IDs go to the LaunchGood homepage. No page in between. Also "$X to go" money line, header, sort by % funded then nearest, `/stats`.
- M3 (done): urgent needs (max 2, soonest needed_by first, featured card on board, every other slide on single), human sentences + donor counts, rotation cards (now in the content file), 15 s celebration on refresh when a need hits 100% (`?demo=celebrate` forces one), "Recently met" card with dates (`met_needs` table records first time seen at 100%), monthly met count, 3 cards per page with 40vh QR codes, short TV links `/m/:code`.
- M4 (done): two links per masjid. Screen link is public; the admin link (`/admin/<43-char token>`) is shown once after setup, only its SHA-256 hash is stored, and the API logs redact it. Lost links can be reissued on `/ops`. Settings (name, postcode, radius, layout, pause) reach the TV on its next refresh. Name max 60 chars + basic offensive-word filter. Boards are unlisted until approved on `/ops` (password = `OPS_PASSWORD` secret, `x-ops-password` header; 503 if unset). Rate limits are in memory: 10 board creations/hour/IP, 60 logged scans/10 min/IP (redirect always works), 10 failed ops logins/15 min. TV heartbeat every 5 min; "online" = seen in the last 12 min. Demo scans (`is_demo`) are seeded per board only while sample data is active and labelled "Demo data". Busiest-times uses a timezone estimated from longitude. No public community map exists yet; `approved` only gates future public listings.
- M5 (done): "follow this need". TV QR codes open the phone page `/n/:boardId/:campaignId` (`pages/need.tsx`), which logs the scan via POST `/api/scans` when it opens. "Give on LaunchGood" is the main action and uses `/s/...?from=page` (redirect with UTM, not counted twice). Optional follow form stores only number (normalised +E.164; 10-digit = US/Canada), need, board, consent text, time (`follows` table). Numbers are never returned by any API; dashboard shows a count only. A 60 s checker creates one "need met" message per follower in the `outbox` table when a followed need reaches 100%; all sending goes through `artifacts/api-server/src/lib/notify/send.ts`, which has no provider yet (status `not_sent`). `/ops` shows the outbox with a phone-style preview and a "Demo: mark as met" button. "Remove my number" links (`/remove/<id>-<HMAC>`, signed with SESSION_SECRET) delete the follow and its messages. Links in messages use `PUBLIC_APP_URL` (set for production) or the dev domain.
- M6 (done): community view `/community/:area` (`pages/community.tsx`, API `lib/community.ts`; areas defined in `lib/areas.ts`: gta, detroit). Approved masjids only, matched by distance from the area centre. Leaflet + OSM tiles, masjid pins only (never needs). Popup: needs met this month, scans this month, open needs nearby. Totals count distinct needs across screens (majority currency). List is alphabetical; no ranking. Six made-up GTA demo masjids (`lib/demo-masjids.ts`, ids `demo-gta-*`, `is_demo`, no admin link) are seeded at startup while sample data is in use; the page shows "Demo data".
- Demo tour (for judges): `/demo` (`pages/demo-flow.tsx`) is a system map: four lanes (admin, TV, phone, beyond), illustrated cards (`components/flow-art.tsx`), labelled gold threads between them (`DEMO_FLOW` in the content file). Numbered cards open tour steps (open the screen → TV board → one-at-a-time → phone page → celebration → dashboard → poster → phone list → community; nine steps, no message-card step); phones get a one-column version. A floating Back/Next bar (`components/tour-bar.tsx`, state in sessionStorage) follows the reviewer on every page. `/demo/dashboard` (API `GET /api/demo/dashboard`) shows the demo masjid `demo-gta-5` read-only, and only works for `is_demo` boards. Steps and wording live in `DEMO_TOUR` in the content file. `?layout=single|vertical|horizontal` previews the other screen styles. Four styles: board (pages of 3), single, vertical (slow endless scroll up), horizontal (slow endless scroll sideways); layout enum is additive in the API/DB.
- M7 (live in dev, Dec 10): real LaunchGood data. `campaigns/launchgood.ts` uses the LaunchGood API (OAuth client credentials, `LAUNCHGOOD_CLIENT_ID`/`_SECRET` secrets; used automatically when set, unless a CSV exists or `CAMPAIGN_SOURCE` forces another source). It loads every active zakat-verified campaign (~2,800, 100/page) every 10 min and keeps only local ones (city-level location + coordinates, ~540); overseas appeals never show. Screen sentences come from AI (Replit AI Integrations, OpenAI `gpt-6.1-sol`): `campaigns/need-copy.ts` writes name-free who/purpose/category once per campaign (keyed on a title hash) into the `need_copy` table; `ok=false` (not an individual/household need, or unclear) is never shown (~80% of local campaigns). New campaigns get copy in the background and appear on the next load. Verifier = "LaunchGood" (API has no organisation data). If LaunchGood fails, the last good data is served and retried after 1 min.

- Card illustrations (Dec 10): with the user's own `OPENAI_API_KEY` secret set (not the Replit AI integration; user's choice), `campaigns/need-icons.ts` draws one image per showable LaunchGood campaign (gpt-image-1 by default, `NEED_ICON_MODEL` overrides; 1024 JPEG, medium quality) from the name-free who/purpose/category, never the raw title. Style prompt = user's "warm contemporary Islamic editorial illustration" brief (faceless figures, ivory + forest green, gouache). Stored base64 in `need_icon`, served at `/api/need-icons/:id?v=<hash>`; `LocalNeed.iconUrl` (null → line icon). Drawn in the background 2 at a time, max 150 per load; failures retried after 6 h; a bad key/quota stops the run. Without the key nothing changes.

- Masjid name from postcode (Dec 10): `GET /api/v2/masjids?near=` (`lib/masjids.ts`) lists masjids within 5 km, nearest first: Google Places (New) Text Search when `GOOGLE_MAPS_API_KEY` is set, else OpenStreetMap Overpass (mail.ru mirror; main server often busy), else Nominatim name search. Cached in memory 24 h; first lookup can take ~25 s. Screen shows "Is this screen at…" chips (setup chrome only, hidden in screen mode) when a postcode is set and no name; a pick sets `placeName` (title "People near X need help"); "Skip" remembers the postcode. Never auto-picks: one postcode often has several masjids and OSM misses some (e.g. Baitul Mukarram, Hamtramck). `?place=` in the link sets the name directly.

- Live campaign counts: `GET /api/v2/campaign-stats` (counts from the last LaunchGood load: pulled / active / local / shown) shown as "Live campaigns" in the settings drawer with "On this screen now". Side-panel givers line uses the area label, not the masjid name.

## v2 preview (`artifacts/screen-v2`, served at `/v2/`; not yet approved, `/` is unchanged)

- Zero-setup screen from the reviewer-feedback spec: `/v2/` is the screen (location from `?near=`, else visitor IP via ipwho.is, else all needs), screen mode, settings drawer with optional save → short link `/v2/m/<code>` + admin link `/v2/admin/<token>`. Wording in `screen-v2/src/content.ts`.
- API: `routes/v2.ts` + `lib/screen-v2.ts` (`GET /api/v2/screen`, `POST /api/v2/screens`, `GET /api/v2/screens/:code`). Saved v2 screens are rows in `boards` (`masjidName` = place name), so redirect/scan logging/admin dashboard are shared. Unsaved screens use boardId `v2-local` in QR links (redirect works, scans not logged).
- Campaign filters (pilot, policy NOT decided): `/v2/settings` lets a venue compare "All local campaigns" (broad) with "Your selection" (curated: hidden list + optional "checked by our team" and "only these LaunchGood account IDs" filters) via two live scaled previews (`?view=broad|curated&embed=1`). Filter logic is shared in `@workspace/content` (`applyScreenFilters`). Stored in localStorage; saved screens keep them in `boards.screen_filters` and apply them server-side; the device that saved a screen keeps its admin token locally and pushes changes via `PUT /api/v2/screens/:code/filters`. Sample account IDs are made up (`accountFor` in `lib/screen-v2.ts`; CSV can supply `account_id`/`account_name`). Nothing is added to the public display.
- Sample data now has `category` and pooled URLs with `src` (appended by the redirect). All changes are additive; swapping v2 to `/` waits for user approval.

## v3 sandbox (`artifacts/screen-v3`, served at `/v3/`; now promoted to `/`, kept for reference)

- Restyled to match launchgood.com (card art = simple line icon in a soft green circle plus the need type, chosen by the user over photos, pattern bands and arch-tile drawings; Plus Jakarta Sans, white background, black text, LaunchGood green progress bars and "Scan to give" pills, black outline pill buttons). One "Zakat-verified by LaunchGood" badge in the header; one secondary QR in the side panel that takes turns every 24 s between "Need zakat?" (ask) and "Start a local fundraiser" (no separate bottom strip; quieter styling: smaller grey-framed code, plain-text label, so need codes lead), and "Secure donations on LaunchGood" logo; brand images in `screen-v3/public/logos`.
- Side panel top box: when needs were met this month, "Alhamdulillah" + met count; otherwise 🤲 "From the Sunnah" + a short authentic hadith on giving (English only, source cited, rotates every 24 s; list in `V2.sayings`) + givers count. Avoid the ﷺ glyph: it renders very wide in the panel font.
- Empty screen (no needs): message on the left, then two equal QR blocks side by side, "Start a local fundraiser" first, then "Need zakat?". `?demo=empty` previews it.
- Under the cards: a small grey ring (not a bar, so it never looks like a funding bar) fills once per full cycle; paged layouts add plus "2 of 4 · Each page shows again every 50 seconds"; scrolling layouts add (ring synced with the scroll) "Each need shows again every N seconds". Lets a viewer who missed a need know how long to wait.
- TV cards use `shortSentence` (no place/distance); distance ("13 km away", or neighbourhood when no location) shows as a pin line next to the need type. `sentence` is kept for v2 and phone pages.
- Started as an exact copy of the v2 preview, made so the user can try drastic changes without touching `/v2/` or `/`. Its localStorage keys use a `v3-` prefix so it never shares settings with v2. It shares the same API server and database as v2: make any backend change additive (new routes/fields), never change v2 behaviour.

## Product rules

- Show only status=active and zakat_verified=true. Never show photos or personal names. No payments, no tax-deductible claims.
- title = one-line description, city = neighbourhood.
- 100% funded + active + verified = "Recently met": full-screen card in the rotation, removed from need slides.
- Totals in the board's majority currency (labelled); each card shows its own currency. No exchange rates.
- Board layout ("Several needs at once"): impact column on the left (needs met this month, total given, 2 recently met) and all open needs scrolling up in a CSS-transform loop on the right (7 s per need; one loop, then a message card). Each card shows a verifier badge and "Waiting N weeks" from `verified_by` / `verified_type` (charity | imam | ambassador) / `posted_at` (optional CSV columns; sample attributions are demo-only). Charity logos live in `zakat-screens/public/logos` and are mapped by name in `components/verified-badge.tsx` (unknown charities get an initials square); imam = masjid badge, ambassador = hand-heart badge. Single slide rotates every 12 s. All TV text uses Lora (setup/phone pages keep Figtree for body text). TV text: headings ~5vh, body >= 2.5vh.
- "Need zakat?" ask QR: a small dashed box on both TV layouts opens `/ask/:boardId` (`pages/ask.tsx`, wording `ASK_PAGE`): choose "for myself" / "for someone I know", steps, then "Start on LaunchGood" (launchgood.com/start with utm_campaign=ask_<boardId>). Not logged as a scan.
- Copy rules: always "donation", never "gift"; no names/photos of people in need; no guilt-based wording. Plain language, no metaphors. Thin gold divider (`.arch-rule`) is kept as the visual accent.
- Rotation: needs, then one full-screen message card per full rotation (3 cards incl. scholar placeholder, 12 s each), then "Recently met". `?card=1..3` / `?demo=celebrate` force them for demos. Celebration uses soft confetti (transform/opacity only).
- Scan counts never appear on screens; only on the masjid's own admin dashboard and the password-protected `/ops`.
- QR redirect adds utm_source=masjid_screen&utm_medium=qr&utm_campaign=[boardId].

## Gotchas

- Nominatim has poor Canadian postal-code coverage; Canadian codes fall back to an FSA centroid from Zippopotam.us. All lookups are cached in `geocode_cache`.
- `drizzle-kit push` stops on an interactive prompt when adding a unique column to a non-empty table; add such columns with SQL first, then push shows "No changes".
- Sample campaign URLs point to the LaunchGood homepage with a `?sample=` marker until real campaign URLs arrive.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
