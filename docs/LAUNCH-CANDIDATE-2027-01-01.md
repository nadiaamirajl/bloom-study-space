# Bloom launch candidate — 1 January 2027

This is a consolidated implementation on the clean source snapshot, not a new audit phase or a production deployment.

## Included

- Privacy: bilingual notice and clearer entry points for policy and data requests; operator review, scoped export, session revocation, guarded Free-account deletion and local restore suppression checks. See `PRIVACY-OPERATIONS.md` before operating on any real account.
- Optional analytics collection paused by default in code. The existing implementation is retained for a reviewed future opt-in release.
- UX: clearer guest/account and shared-device messaging, user-facing sign-in failure messages, usable data-request links, better touch targets/focus states, compact narrow-screen onboarding, and unfinished daily reviews before finished ones.
- Preserves the existing owl, theme, navigation, study scheduling, grades, garden, Calendar and Plus implementation. No database schema, payment settings, environment secret or live service changes.

## Apply to the original checkout

Start from a clean Git working tree. Download the patch and run `git apply --check PATH_TO_PATCH` then `git apply PATH_TO_PATCH`. Stop on any conflict; don't overwrite newer work. Run `npm test` and `npm run worker:check`. Review changes before committing; never add private environment files. Use the existing staging release workflow, not the production configuration.

## One staging acceptance pass

- Guest/mobile and desktop: verify onboarding checklist, links, Today action order, keyboard focus, no clipping or hidden actions.
- Test account: verify Google sign-in and sign-out, create a course/topic, log a review, and verify Calendar, Grades and Garden still reflect the expected state. Use existing test data for Plus and Calendar sync; do not open real checkout for this check.
- Verify the revised policy and support link. Rehearse privacy operations only with synthetic accounts and the isolated restore procedure. Do not delete existing real accounts to test this feature.

Automated regression and dry-run builds are not proof of live provider behavior. The development environment lacked an executable Chromium browser, so the UI changes have code/DOM test coverage but no verified visual screenshot. Antislop principles were applied during the scoped implementation (preserved brand, reduced density, clearer hierarchy and actionable copy); full visual approval remains a staging task.

## Release boundaries

Keep checkout closed and existing access safeguards while PSE registration remains blocked. No need to rerun previously completed dashboard checks merely to use this patch. Before public launch, resolve outstanding registration, controller/retention and transfer disclosures, and any unresolved credential-exposure or MFA risk. Confirm the final domain before changing other canonical URLs or OAuth redirects. The revised privacy notice is a draft, not legal certification. Real provider requests, backups and complex account deletion still require the manual runbook. This patch does not itself enable Workers Observability, rotate credentials or change access gates.
