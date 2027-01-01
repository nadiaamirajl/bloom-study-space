# Bloom privacy requests

Use this manual operator workflow only for a verified request. The dedicated privacy request form at /privacy-request uses the existing private intake queue (category privacy, area account) and a request type prefix. It does not execute deletion and does not prove identity. The founder must review the queue and verify ownership. Do not ask for passwords, OTPs or identity documents by default. Verify control of the existing account via a separate trusted channel; if ownership is uncertain, stop and request appropriate verification. Log the request reference, date, requested action, verification method, decision, response and follow-up in a private case record. Do not store the user's study data in the case log.

## Review, export and session revocation

Run from your private checkout with its existing environment variables. The commands use the release database only and reject a mismatched marker.

```sh
npm run privacy:rights -- review staging VERIFIED_UUID CASE_REFERENCE
npm run privacy:rights -- export staging VERIFIED_UUID CASE_REFERENCE
npm run privacy:rights -- revoke staging VERIFIED_UUID CASE_REFERENCE CONFIRM-staging-VERIFIED_UUID-CASE_REFERENCE
```

Use `production` only for a real verified production case. The reference must be 8–64 letters, digits, hyphens or underscores. Replace all placeholders. Never paste a connection string into a terminal command, ticket or chat.

Export files are private plaintext JSON in `~/.bloom-privacy` (directory 0700, files 0600). Review the contents before sending through a secure channel; remove the temporary export when delivery is confirmed. The export includes account data, workspace and archived semesters, file metadata, library documents, payment history without checkout credentials, and Calendar preferences/status. It does not collect file bytes, independent feedback, browser-only copies or provider-side information. Retrieve those separately when applicable. Revoking sessions logs out existing sessions only; it does not disable future Google sign-ins.

## Free account deletion

Always run review first. Resolve any legal hold, unpaid dispute, independent feedback record, historical analytics request, provider data and backup-retention requirements before deletion; the script cannot infer these from the database. Do not use this route for accounts with a Plus seat, orders, library documents, files, Calendar connections (even disconnected), preferences or outstanding attempts. Handle those with a separate reviewed case, including applicable retention and provider removal.

The destructive command is intentionally separate:

```sh
npm run privacy:rights -- delete staging VERIFIED_UUID CASE_REFERENCE CONFIRM-staging-VERIFIED_UUID-CASE_REFERENCE
```

Before using production deletion, complete a synthetic staging drill, keep a private independent backup of the case ledger and verify the restore-suppression procedure. Double-check the release, UUID and scope. No actual customer account should be used as a test. The command locks the account, checks dependencies again in one transaction, records a pending suppression case outside the database, deletes only the matched account (and its cascading Free workspace/sessions), and marks the case completed after commit. If interrupted, reconcile any pending record with the database, do not retry blindly. The operation is not reversible through the app. A user who signs in again may create a new account.

## Restore suppression

Keep the minimum case ledger (UUID, release, reference, date; no email) independently of the database backup, protected and backed up until all potentially relevant backup copies expire. The ledger is not encrypted by the script; use encrypted device storage and access controls. A restore of old data is not ready for promotion simply because its counts match the manifest.

After a local backup drill, configure `BLOOM_RESTORE_DATABASE_URL` for the isolated local `bloom_restore_*` database and run:

```sh
npm run privacy:rights -- restore-check production
```

Use the source release of the actual restore. The check refuses hosted targets and returns only counts. Any pending case or restored deleted account blocks promotion; reconcile/remove affected rows and provider objects under a reviewed restore procedure, then re-run. A missing ledger is not proof that no requests occurred: verify its completeness against an independent case register first. Do not connect Bloom or Calendar to the drill database. No production restore or promotion is automated.

## Release notes

- Optional product analytics are paused in source, not deleted. Re-enable only after the provider, privacy notice and consent review; use a new consent storage version so previous opt-ins cannot silently resume collection.
- The existing Terms/refund commercial version and pricing are unchanged. The revised privacy copy is an operational draft for founder review; actual retention, controller identity disclosure, age scope, transfers and provider settings still need confirmation.
- For legal reference, Indonesia's UU No. 27 Tahun 2022 on personal data protection sets rights and recorded request procedures. See the official text at https://peraturan.bpk.go.id/Download/224884/UU_Nomor_27_Tahun_2022.pdf . This runbook is not a legal compliance certification.
