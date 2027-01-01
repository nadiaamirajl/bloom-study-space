# R30A: merchant verification and Cloudflare staging

The study workspace and its existing data are unchanged. This release adds public merchant policies, a support contact, a Midtrans Snap popup, and an adapter for the existing Express API on Cloudflare Workers. The staging deployment starts in guest mode with checkout closed. No real transactions should be enabled here.

## 1. Verify locally first

Use Node.js 22.19 or newer (Node 24 is suitable). Back up the project and keep your existing `.env` private. Apply the R30A patch on top of the tested R29 build. Run:

```sh
npm install
npm run db:init
npm test
npm start
```

The database migration is additive and preserves old orders. For local payment tests keep `BLOOM_RELEASE_MODE=local`, `MIDTRANS_IS_PRODUCTION=false`, the existing R29 flags, and your configured Sandbox credentials. Make sure `MIDTRANS_CLIENT_KEY` is the Sandbox **Client Key**, not a Server Key. Terms now use version `2026-12-31-r30a`; existing verified passes remain valid.

Open `http://localhost:5173/pricing`. Sign in, open billing, accept the terms, select a pass, and check that the official Snap popup opens over Bloom. Use Midtrans's Sandbox simulator, then check the order in Payment history. Test closing the popup before payment, resuming, pending, success, refreshing, and the existing Plus Library and Calendar connection. There must be no new entitlement until the backend confirms the order's ID, amount, IDR currency and payment state. Never use real bank credentials in Sandbox.

## 2. Deploy the public staging site (no payment enabled)

The existing Worker is `bloom-staging`. Its canonical custom domain is `https://staging.bloomlrn.app`, declared in `wrangler.jsonc` with the exact APP_ORIGIN and Calendar callback. The previous Workers URL stays enabled for migration and merchant review. See [domain migration](DOMAIN-MIGRATION.md).

```sh
npx wrangler login
npm run worker:check
npm run worker:deploy
```

Log in to the Cloudflare account that owns the existing Worker and remain on the Workers Free plan. The check bundles without publishing; deploy replaces only the `bloom-staging` Worker and uploads `public/` assets. The config is staging-only; for a fresh setup without validated credentials, use `BLOOM_STAGE_READY=false` and `BLOOM_STAGE_CHECKOUT_OPEN=false`. The existing approved-tester staging environment has already enabled readiness and sandbox checkout; preserve those settings unless deliberately closing checkout. Do not deploy with live keys. If dashboard variables already exist, verify the two flags after every deploy. Do not add credentials to `wrangler.jsonc`, source files, or Git. Local `.env` values are for Node development; Cloudflare uses its own variables and secrets. For local Worker emulation, don't import local `.env`; use the explicit staging-only `.dev.vars` (gitignored) if needed.

Open the HTTPS staging URL from an incognito browser. Expected while checkout is closed:

- `/` opens the existing landing page; `/app` opens the existing planner in guest mode.
- `/pricing`, `/terms`, `/refunds`, `/privacy`, `/feedback`, the GPA calculator and exam planner are accessible without login, with the same existing styling.
- `/api/health` returns `{"status":"ok"}`; `/api/config` says account and billing are unavailable until configured. `/billing` and `/api/billing` return 404 while closed. No card, banking or live checkout is available. The support email remains usable even if the feedback database is not connected.
- Source, environment secrets and database files are not public. Staging page responses are marked noindex; optional analytics collectors remain disabled here.

## 3. Prepare a separate staging data environment

Use free allowances only, and stop rather than upgrade if you reach a quota. The existing R29 database and live Free deployment are not staging. Create an empty staging PostgreSQL database with its own connection URL, and a private Supabase bucket `study-materials-staging`. Prefer separate test storage credentials; never reuse a production bucket. Configure Google sign-in for this staging URL using a separate OAuth web client and the exact callback:

`https://staging.bloomlrn.app/api/auth/google/callback`

Use the separately configured Calendar OAuth project with its own callback:

`https://staging.bloomlrn.app/api/calendar/google/callback`

Add any allowed test account(s) to the Google testing audience and Bloom staging allowlist. Set up the **Sandbox** Midtrans Client Key, Server Key and webhook signature secret. The Client Key may be sent to the signed-in browser to initialize Snap. Check the actual Sandbox dashboard; keys on that dashboard can use either `SB-Mid-client-...` or `Mid-client-...`. Never rewrite the key yourself. The staging release still uses Sandbox API and script URLs, independent of the prefix. The Server Key and signature secret must never be exposed to the browser.

Add staging settings locally to your untracked `.env` without replacing the R29 local credentials or default mode. With `BLOOM_STAGE_DATABASE_URL`, `BLOOM_STAGE_GOOGLE_CLIENT_ID`, `BLOOM_STAGE_GOOGLE_CLIENT_SECRET` and `BLOOM_STAGE_EMAILS` configured, initialize the separate staging database explicitly:

```sh
BLOOM_RELEASE_MODE=staging APP_ORIGIN=https://staging.bloomlrn.app BLOOM_STAGE_READY=true npm run db:init
```

This command marks the target database as staging. Do not run it against the local/test or production database. Keep a backup; the release guard refuses a database marked for another environment.

## 4. Configure Cloudflare staging

Use Workers & Pages > bloom-staging > Settings > Variables and Secrets. Store the following values as separate environment secrets (or use `npx wrangler secret put VARIABLE_NAME` and enter the value in its prompt):

| Variable | Value |
|---|---|
| `BLOOM_STAGE_DATABASE_URL` | Separate encrypted PostgreSQL staging connection URL |
| `BLOOM_STAGE_GOOGLE_CLIENT_ID` | Staging sign-in OAuth client ID |
| `BLOOM_STAGE_GOOGLE_CLIENT_SECRET` | Staging sign-in OAuth client secret |
| `BLOOM_STAGE_SUPABASE_URL` | Staging storage project URL |
| `BLOOM_STAGE_SUPABASE_SECRET_KEY` | Server-only Supabase secret |
| `BLOOM_STAGE_MIDTRANS_CLIENT_KEY` | Client Key copied from the Sandbox dashboard (with or without the older `SB-` prefix) |
| `BLOOM_STAGE_MIDTRANS_SERVER_KEY` | Midtrans Sandbox Server Key |
| `BLOOM_STAGE_MIDTRANS_SIGNATURE_SECRET_KEY` | Sandbox webhook signature secret from the R29 setup |
| `BLOOM_STAGE_GOOGLE_CALENDAR_CLIENT_ID` | Calendar OAuth client ID |
| `BLOOM_STAGE_GOOGLE_CALENDAR_CLIENT_SECRET` | Calendar OAuth client secret |
| `BLOOM_STAGE_EMAILS` | Comma-separated approved test emails |

For the existing `bloom_staging` database setup, `npm run worker:secrets -- --check` checks the local staging variables without printing their values, and `npm run worker:secrets` uploads only the 10 staging credentials to the existing `bloom-staging` Worker. It does not upload the rest of `.env` or change readiness or checkout flags.

The Worker config defines APP_ORIGIN, release mode, and Calendar redirect. Confirm these values in the dashboard. Set `BLOOM_STAGE_READY=true` only after setup and database initialization, while keeping `BLOOM_STAGE_CHECKOUT_OPEN=false`. Test `/api/config`, Google login and existing Free data sync. Verify R29 release guard and storage/calendar connections. If connection or CPU limits prevent the complete flow, do not open checkout or upgrade automatically; report the error. The Worker adapter creates a request-scoped PostgreSQL pool; if the connection needs additional pooling, evaluate a separate staging Hyperdrive configuration within its free quota rather than exposing the database publicly.

Set `BLOOM_STAGE_CHECKOUT_OPEN=true` only when ready to simulate purchases. In Midtrans **Sandbox**, configure payment notification URL as:

`https://staging.bloomlrn.app/api/billing/notification`

Complete the same sandbox checklist on the HTTPS URL, including payment status checks, storage, calendar reminders, expired pass recovery and a second account denied access to the first account's order. Keep all `BLOOM_LIVE_*` settings disabled/unset. Restore checkout closed if anything fails. No real payments are taken by this configuration.

## 5. Merchant review and launch gate

Use the public staging URL only after the actual Bloom site (not Hello World) is deployed. Verify public links in an incognito window. The Terms/Refund Policy include Indonesian text based on the Midtrans digital-goods template. The support email is `hellobloomlrn@gmail.com`; check the inbox is usable and confirm the business identity, refund wording and response procedure match your real operation. No fixed refund turnaround is promised until you can honor one. Ask Midtrans whether it accepts the publicly accessible staging site with a sandbox/approved-tester checkout, and follow their requested way to demonstrate ordering. Do not represent test transactions as real sales. Snap Popup keeps the normal checkout on Bloom, but some payment methods may open an authorized payment-provider app or page; Midtrans makes the final assessment. Do not send secrets or test-account credentials in an ordinary form or email.

Commercial launch is a separate gate. Obtain Midtrans production approval, complete any Google verification required for public users, check the hosting/storage/database limits and applicable terms, and configure a separate production environment and webhook. A real checkout remains closed until those checks pass. The free plans have quotas and Midtrans may charge fees per real transaction; no paid hosting or AI API is introduced by R30A.
