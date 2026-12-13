# Local Zakat Screen

Local Zakat Screen turns any masjid TV into a live display of verified zakat needs from people nearby, each with a QR code that opens the campaign on LaunchGood. A masjid needs no account or setup: open the link, enter a postcode, and put it on the screen.

**Live app:** https://masjid-zakat-network.replit.app

## Try it

1. Open the live app and type a postcode or ZIP code (for example `48187` or `M5V 2T6`).
2. Optionally pick your masjid from the "Is this screen at…" list. The screen then also shows the masjid's own LaunchGood campaign.
3. Press **Screen mode** to see the full-screen TV view.
4. Scan any QR code with your phone. It opens that campaign on LaunchGood.

**Guided tour:** https://masjid-zakat-network.replit.app/demo walks through the whole system: setup, the TV screen, the phone page, the masjid dashboard and the community map.

## Data

Campaign data comes live from the LaunchGood API. The app reloads all active campaigns every 10 minutes and shows only local ones near the screen's postcode. AI writes short, name-free sentences and card pictures for each need. They never use a real name or photo. The demo dashboard and demo masjids in the tour use sample data.

## Tech stack

- **Frontend:** React and Vite, Tailwind CSS (`artifacts/zakat-screens`)
- **API:** Node.js, Express 5, TypeScript (`artifacts/api-server`)
- **Database:** PostgreSQL with Drizzle ORM (`lib/db`)
- **API contract:** OpenAPI spec with Orval-generated client hooks and Zod schemas (`lib/api-spec`)
- **Services:** LaunchGood API (campaigns), OpenAI (need sentences), OpenRouter image model (card pictures), Google Places (masjid names near a postcode)
- **Hosting:** pnpm monorepo on Replit

## Run locally

Requires Node.js 24, pnpm and a PostgreSQL `DATABASE_URL`. API keys are read from environment variables (`LAUNCHGOOD_CLIENT_ID`, `LAUNCHGOOD_CLIENT_SECRET`, `OPENROUTER_API_KEY`, `GOOGLE_MAPS_API_KEY`, `OPS_PASSWORD`, `SESSION_SECRET`). None are stored in the repo.

```sh
pnpm install
pnpm --filter @workspace/db run push
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/zakat-screens run dev
```
