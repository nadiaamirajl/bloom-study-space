# R30E.2 — Analytics & monitoring

This is an incremental update after R30E.1. It preserves the study planner, Plus features, prices, security controls and hosting setup. No new package, SQL migration, account, secret, domain, paid plan or public admin dashboard is needed.

## 1. Apply and build

Apply the patch ZIP into the existing `bloom-study-space` folder, not a new project. Back up the changed source files first or save a local Git checkpoint. Compare if you made additional local edits. The ZIP contains only changed source and docs, not `.env`, Worker configuration, package-lock, database dumps or backup scripts. The R30E.1 backup/restore fix stays intact.

From your project terminal:

```sh
npm test
npm run worker:check
```

The staging dry run should show `BLOOM_RELEASE_MODE ("staging")`; check that your existing staging variables remain correct. The application needs no additional secrets or migrations.

```sh
npm run metrics:report -- staging
```

This must print `environment: staging` and `SANDBOX SIMULATION — NO REAL REVENUE`. The report fails closed if the selected database lacks the matching release marker. Do not change the marker to make a report work. It uses the existing `BLOOM_STAGE_DATABASE_URL` or `BLOOM_LIVE_DATABASE_URL`, not the local guest database or a backup target. The command is read-only.

Optionally enable privacy-conscious Workers Logs in existing Wrangler configs. Merge this top-level property into the existing JSONC (do not replace the file or duplicate an observability key):

```jsonc
"observability": {
  "redact_query_string": true,
  "logs": {
    "enabled": true,
    "invocation_logs": false,
    "head_sampling_rate": 0.1
  },
  "traces": { "enabled": false }
}
```

Sampling is intentional (about 10% of invocations); it can miss individual error logs. Cloudflare's Metrics tab is the aggregate source. No automatic polling, paid log exporter, or monitoring service is installed. Provider logging may still attach platform metadata, so restrict log access and never paste raw logs into public issues. If already at a quota limit, leave persistent logs disabled and rely on Metrics. Reference: https://developers.cloudflare.com/workers/observability/logs/workers-logs/

Deploy using your existing staging command:

```sh
npm run worker:deploy
```

Check the name is `bloom-staging` and do not accept a change that turns off your known working settings. Visit staging and verify the landing/guest workspace, existing Google login, saved workspace, Calendar, Study Library and existing sandbox checkout as applicable. DevTools Network should show no request to PostHog and no Vercel analytics script. It is expected that staging has no opt-in card; automated tests exercise the production collector in an isolated browser mock.

## 2. Production after staging passes

```sh
npm run metrics:report -- production
npx wrangler deploy --config wrangler.production.jsonc --dry-run --outdir .wrangler/dry-run-live
```

Check you are targeting `bloom` / `production`, with the current origin `https://bloom.hellobloomlrn.workers.dev`, your existing live database and `BLOOM_LIVE_READY=true`. Keep `BLOOM_LIVE_CHECKOUT_OPEN=false` until Midtrans approves production **and** the live payment readiness checklist is complete. Do not copy sandbox credentials to production. If your existing config name differs, use that existing path instead. Merge the optional logs property only if you choose to enable it.

```sh
npx wrangler deploy --config wrangler.production.jsonc --keep-vars
```

If Wrangler reports variable differences, stop and verify values before confirming. Do not overwrite live readiness or checkout configuration.

### Validate the real analytics path

1. Visit the production homepage in a fresh normal or private browser window (without a privacy signal or tracker blocker for this test).
2. Before consent, there must be no requests to the PostHog ingestion host. Choose **No thanks** and confirm no product events are sent.
3. Use the existing **Analytics preferences** link and choose **Allow analytics**. In DevTools Network, check for a successful request to `us.i.posthog.com`; the project token is a public ingestion identifier, not a server secret. Do not share a network dump.
4. Open the workspace, pricing and billing (if available). Use the existing study tools or your own test workspace to verify feature events. PostHog Activity/Events should show `landing_viewed`, `workspace_opened`, `pricing_viewed` and available feature events, with `deployment: cloudflare_production`. Allow processing time. Do not manufacture a test purchase in live; the final checkout events should remain empty while checkout is closed.
5. Revoke consent; subsequent events must stop. Data already received does not automatically disappear.
6. The old Vercel site has its own deployed bundle until retired. Filter reports to the new deployment. Changing the official production domain later requires updating the collector allowlist and testing consent on the new origin.

## 3. PostHog — existing project, no new integration

Open your existing PostHog project. Under Product analytics create a private dashboard named **Bloom — Product Analytics** (or reuse your existing one). Filter each insight to event property `deployment = cloudflare_production`. No session replay, auto-capture, identity linking or tracking of study content. No need to enable new products.

| Insight | Events / settings | Measure |
| --- | --- | --- |
| Visits | `landing_viewed` | Unique opted-in browsers over selected range |
| Workspace discovery | `landing_viewed` → `workspace_opened` | Sequential funnel; not all visitors consent |
| Activation | `workspace_opened` → `first_course_added`; optionally `learning_recorded` | Opted-in browser adoption; first course event once per browser |
| Regular use | `workspace_active` | Daily unique opted-in browser IDs; UTC calendar day |
| Returning use | Retention: start and return event `workspace_active`; or Trend on `workspace_returned` | Browser-level return, not account-level cohort retention |
| Feature adoption | `learning_recorded`, `review_completed`, `gpa_calculated`, `exam_plan_generated` | Event count or unique browsers |
| Plans and purchase path | `pricing_viewed` → `billing_viewed` → `checkout_started` → `checkout_paid_observed` | Sequential approximate funnel; only observed same-browser results |

Checkout events describe opening/resuming provider checkout and a paid status returned by the server after that checkout closes. Each is deduplicated per page load. Payment might complete later, via webhook, or in another browser; this funnel deliberately undercounts such conversions. It must never be used to calculate revenue. No checkout token, amount, plan, contact details, course names or order/account identifiers are sent to PostHog. Guest and signed-in use remain separate mode categories; sample learning actions are not counted. Browser IDs may be reset or shared and do not represent unique humans. Historical events are not recreated. Analytics only count consented, successfully delivered events; test sessions may be included.

Keep the existing free setup. In PostHog Organization settings → Billing, review usage and configure a product billing limit that allows no paid overage if supported by your plan; do not add a payment method or enable new paid products. Data can be dropped when the free allowance is reached. Do not treat event data as the sole source of truth.

Official references:
- https://posthog.com/docs/product-analytics/trends/overview
- https://posthog.com/docs/product-analytics/funnels
- https://posthog.com/docs/product-analytics/insights
- https://posthog.com/docs/billing/limits-alerts

## 4. Accounts, portfolio and verified orders

Run any time locally:

```sh
npm run metrics:report -- production
```

Optional filter for your internal test accounts (shell variable only, no need to store in Git or deploy it):

```sh
BLOOM_METRICS_EXCLUDE_EMAILS='your-test-email@example.com' npm run metrics:report -- production
```

Use comma-separated emails for multiple accounts. Exclusions apply to included account and order statistics; registered_accounts remains the complete database total, and capacity counts all accounts. The report contains no email, ID, study content, token or database URL.

| Field | Interpretation |
| --- | --- |
| registered_accounts | Current number of registered Google accounts, including internal accounts |
| included_accounts | Current registered accounts after exclusions |
| new_accounts_last_30_days | Newly registered included accounts during rolling 30 days |
| accounts_signed_in_last_30_days | Included accounts with recent recorded Google login |
| accounts_login_or_workspace_save_last_30_days | Unique included accounts with recorded login or workspace save in rolling 30 days; a conservative proxy for monthly active accounts |
| accounts_with_saved_workspace | Included accounts with a persisted workspace record |
| verified_paid_orders | Current non-refunded orders verified as paid (live prefix in production, sandbox prefix in staging) |
| accounts_with_verified_paid_orders | Distinct included accounts with at least one currently paid, verified order |
| active_paid_accounts | Distinct included accounts with a currently valid verified pass |
| verified_paid_order_value_idr | Total current paid order value before fees, not settled funds or net profit |
| capacity_all_accounts | Actual Bloom database file reservations and seat usage, independent of exclusions |

Use precise portfolio wording, e.g. "X registered accounts as of [date], excluding test accounts" and "Y accounts signed in or saved their workspace in the preceding 30 days." Do not call visitors users, claim deleted accounts are included, or claim the active metric measures read-only sessions. Users with an already-open session who only read may be missed. Saving snapshots manually (e.g. once per week) gives a dated series; past counts cannot be derived from current mutable rows alone. Compare verified order values with the Midtrans Dashboard for actual settlements, refunds, charges and fees. Refunds and canceled orders are excluded from paid order value; the report does not reconstruct partial refund amounts or historical accounting.

## 5. Monitoring — existing dashboards only

| Service | Where | Review |
| --- | --- | --- |
| Cloudflare | Workers & Pages → bloom → Metrics | Request counts, responses by status, errors, duration, CPU; select bloom-staging separately |
| Cloudflare (optional logs) | Worker → Observability → Logs | Search `bloom_http_error` for fixed area, release, method and HTTP 5xx; sampled logs are diagnostic only |
| Neon | Existing project → usage/monitoring | Storage, compute CU-hours, network transfer, separate branches |
| Supabase | Organization → Usage; Storage → existing private buckets | Storage and egress for all projects; compare Bloom's metadata-based reservations with actual bucket usage |
| Midtrans | Sandbox / Production dashboard | Orders, statuses, payment reconciliation, actual settlements |
| PostHog | Organization billing + private analytics dashboard | Usage and free allowance; no replay |

Reference:
- https://developers.cloudflare.com/workers/observability/metrics-and-analytics/
- https://neon.com/docs/introduction/plans
- https://supabase.com/kb/troubleshooting/understanding-the-usage-summary-on-the-dashboard-D7Gnle

Review once a week, and before public promotion or opening payments. Investigate persistent 5xx, failed saves, rising response duration and quota consumption. Use a conservative manual threshold of 80% of the actual applicable free-plan quota; this is a recommendation, not an automated alert. Do not upgrade automatically. Check Supabase project/organization usage, not only the Bloom 800 MiB logical reservation cap. Check all projects and branches for plan quotas. The current app has 10 reserved founding seats and 60 MiB per account; no cap was increased. If resource use is close to limits, pause new sales, reduce waste or revisit capacity before adding cost.

No public analytics endpoint, scheduler, new database table, external error service or admin page is added. The Worker logs only fixed categories for returned 5xx (including caught errors), without the original URL, query, stack, headers or body in the app diagnostic. Cloudflare may report platform failures separately; provider dashboards remain authoritative. No fabricated production outage is required.
