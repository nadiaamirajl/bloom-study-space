# Bloom custom domain migration

| Environment | Canonical origin | Worker | Login callback path | Calendar callback path |
| --- | --- | --- | --- | --- |
| Production | https://bloomlrn.app | bloom | /api/auth/google/callback | /api/calendar/google/callback |
| Staging | https://staging.bloomlrn.app | bloom-staging | /api/auth/google/callback | /api/calendar/google/callback |
| Local | http://localhost:5173 | Node development | /api/auth/google/callback | /api/calendar/google/callback |

The two Wrangler configurations declare their corresponding Custom Domains and
canonical origins. Keep the existing release flags, database, storage and
secrets separate. Production checkout stays closed until approval. Optional
analytics remains paused; if enabled in a future reviewed release, only the
production custom domain may collect events.

## Before deployment

- Confirm both Custom Domains belong to their corresponding Workers and the
  Cloudflare zone is active. Do not override another Worker or disable
  `workers_dev`. Do not change the legacy Vercel project.
- Confirm `APP_ORIGIN` and each environment's
  `BLOOM_STAGE_GOOGLE_CALENDAR_REDIRECT_URI` or
  `BLOOM_LIVE_GOOGLE_CALENDAR_REDIRECT_URI` in the dashboard match the table.
  The latter values are the full canonical origin plus Calendar callback path.
  Update the same variables in your private local environment files only if
  those files contain old hosted URLs. Keep local development's APP_ORIGIN and
  GOOGLE_CALENDAR_REDIRECT_URI on localhost. Never commit these private files.
- In Google Auth Platform, use the sign-in OAuth client in Bloom Study Space
  and the Calendar OAuth client in Bloom Integrations Beta. Preserve existing
  localhost and Workers OAuth entries while adding each applicable canonical
  origin and exact callback on its respective client. Update active projects'
  Branding home/privacy/terms links to the production domain and complete
  domain ownership or consent verification if Google requires it. No changes
  to the legacy Preview project.
- Run `npm test`, `npm run security:check`, and `npm run worker:check`.
  Review the staged diff and verify that no secrets have been added.

Deploy staging first with `npm run worker:deploy`. Verify in a private browser
that the public homepage, pricing, policies, free tools, guest workspace,
Google sign-in and sync all work at the new staging URL. Test Calendar and
the existing sandbox billing flow as an authorized tester.

In Midtrans Sandbox, switch the notification URL only after this staging
deployment has passed testing:

- Notification: https://staging.bloomlrn.app/api/billing/notification
- Finish/return: https://staging.bloomlrn.app/billing (if configured)

The server also sets the Snap finish URL from APP_ORIGIN per transaction. Keep
the existing merchant review URL reachable; notify Midtrans of the new public
site after verification. Do not switch to real payments.

Then dry-run and deploy production, keeping existing dashboard secrets:

```sh
npx wrangler deploy --config wrangler.production.jsonc --dry-run
npx wrangler deploy --config wrangler.production.jsonc --keep-vars
```

Verify the same public routes and Google sign-in/sync at the production
domain. Confirm that live checkout remains closed. When Midtrans production
is approved and the launch gate passes, configure its live notification
URL as https://bloomlrn.app/api/billing/notification and finish/return URL
as https://bloomlrn.app/billing (if configured). Do not enable live checkout
as part of this migration.

## Existing links and data

The Workers endpoints remain available:
- https://bloom.hellobloomlrn.workers.dev
- https://bloom-staging.hellobloomlrn.workers.dev

The old staging website can still be opened by the merchant reviewer; the
payment notification endpoint is not redirected. New sign-in is directed to
the canonical hostname, and authenticated writes remain restricted to the
configured origin. Use the new hostname for all interactive testing. Do not
turn off either former Workers URL until old payment notifications, links,
and data migration are no longer needed.

Browser storage and cookies are host-specific. Export any unsynced guest
workspace from the old hostname via the existing backup/export feature
before switching; import into the matching new environment if needed. Sign
in again on the new hostname to retrieve already-synced account data from
the same database. No database migration is required. Never import staging
data into production unless that is expressly intended.

Only the production custom domain advertises the sitemap; staging and old
Workers pages receive noindex. Check https://bloomlrn.app/robots.txt and
https://bloomlrn.app/sitemap.xml, and submit the latter after verifying
ownership in Search Console. Update public social profile links and launch
materials to the new production URL. An optional www alias can be configured
separately as a redirect to the root domain; it is not a separate app origin.
