# R30E.1 — Security and data protection

No new paid services, no UI redesign or automatic changes to existing users. This is a patch to the existing Cloudflare Workers, Neon, Supabase and Google setup. Never send credentials or production database contents to chat, Git or a public folder.

## 1. Review before deployment

- Keep the current production settings and checkout closed until Midtrans approval. Never replace `.env`, `wrangler.jsonc` or `wrangler.production.jsonc` with example values. Review `git status` and `git diff`.
- Run `npm test`, `npm run security:check`, and `npm run worker:check`. The secret scanner is limited to selected patterns and common history paths. If it reports a private file, do not push; investigate and rotate exposed credentials using the relevant provider's controls.
- Ensure Cloudflare, Neon, Supabase, Google and GitHub accounts use MFA where available. Keep recovery codes in a private password manager. Do not revoke working credentials just to finish this checklist.
- Verify each database in Neon SQL Editor with `SELECT mode FROM bloom_release_environment WHERE id=1;`. Never run a staging migration against the old Vercel database or bloom-live. Verify Supabase bucket names `study-materials-staging` and `study-materials-live` are private; do not enable public object policies. Shared project secret keys have broad project access, not per-bucket isolation.

## 2. Backup preparation (local machine)

Install or use existing PostgreSQL command-line tools (`pg_dump`, `pg_restore`, `createdb`). The pg_dump version must be compatible with the hosted PostgreSQL server. No new hosted database is required. In your existing local .env, set `BLOOM_STAGE_BACKUP_DATABASE_URL` and `BLOOM_LIVE_BACKUP_DATABASE_URL` to their corresponding Neon **direct/non-pooled** connection URLs, if the existing configured URL uses a pooler. They must match the exact release branch/database, not the original Vercel database. Keep them local; never upload backup URLs as Worker secrets. Use HTTPS Supabase settings and the existing per-environment secret values.

On macOS zsh, enter a strong unique backup password privately:

```sh
read -s 'BLOOM_BACKUP_PASSWORD?Backup password: '
echo
export BLOOM_BACKUP_PASSWORD
npm run backup:create -- staging
```

The script checks the database's release marker, takes a read-only snapshot, uses pg_dump, copies ready file objects listed in the SQL snapshot and verifies encrypted contents. Run while no one is writing/uploading/deleting to minimize cross-service consistency risks. It will abort for incomplete file rows or a missing object. It intentionally excludes sessions, one-time OAuth attempts and quota counters. Bucket orphans are not copied. An encrypted folder under `~/.bloom-backups` is printed only on success. Store the password and separate Calendar encryption keys securely, independently of the backup. Without them some restored data is unusable.

```sh
npm run backup:verify -- "/path/to/the/printed/backup-folder"
```

Test restoration against a new, empty local PostgreSQL database only (use a local role with restore permission):

```sh
createdb bloom_restore_r30e
```

Set `BLOOM_RESTORE_DATABASE_URL` in your private local environment to that database (localhost or 127.0.0.1). Then:

```sh
npm run backup:drill -- "/path/to/the/printed/backup-folder"
unset BLOOM_BACKUP_PASSWORD
```

The drill checks metadata and restored DB counts, file IDs and encrypted file integrity. It does NOT upload objects to Supabase, start an app, or perform a live failover. Keep the drill database isolated and remove it when finished. Never connect it to Google or a live payment endpoint. The temporary database and dump are plaintext locally; use FileVault/encrypted disk, restrict access and remove abandoned `.incomplete-*` / `.drill-*` folders after checking no backup is running. Do not sync backup folders to public storage. Keep a second encrypted copy in a controlled location; verify regularly, prune expired copies and review your retention policy. This is a manual backup workflow, not automatic scheduling.

Repeat with `npm run backup:create -- production` only after successfully testing staging and verifying which DB is bloom-live. Do not use Sandbox data to restore production.

## 3. Add new rate-limit table and deploy

On the verified staging database, run the contents of `db/security.sql` in Neon SQL Editor. It's additive and safe to rerun; it does not erase workspace data. Then run:

```sh
npm run worker:deploy
```

Review Wrangler's remote/local differences before confirming; retain existing staging READY, checkout, allowlist and redirect values. Never overwrite with false/empty defaults. Keep production checkout closed. When ready for production, repeat the backup and migration against the verified production database and deploy explicitly with:

```sh
npx wrangler deploy --config wrangler.production.jsonc --keep-vars
```

The new account rate limits are persistent on managed deployments; a lightweight IP burst limit is per process/Worker isolate, not a global DDoS defense. An unavailable quota table fails closed on protected routes. Existing UI and feature availability are not redesigned. CSP allows inline code to preserve legacy controls and isolated HTML practice. Test every flow, including Snap popup, file/PDF/HTML preview, analytics, and Google OAuth under the actual deployed headers.

## 4. Separate Calendar token encryption (optional activation after staging)

Existing Calendar tokens are already encrypted. To separate encryption from OAuth credentials, create one fresh 32-byte random hex value **per environment** with `openssl rand -hex 32`. Store each securely and privately (including a recovery copy); do not paste it into chat. Set staging with:

```sh
npx wrangler secret put BLOOM_STAGE_CALENDAR_TOKEN_KEY --name bloom-staging
```

Paste the staging key at the hidden prompt. Test an existing connection with Sync now, then reconnect if necessary. Legacy ciphertext is upgraded on successful authorized sync; new connections use v2. Do not change the existing OAuth client secret until all legacy tokens are migrated or you are prepared to reconnect. After successful staging, set `BLOOM_LIVE_CALENDAR_TOKEN_KEY` with a different key for Worker `bloom`. Keep both keys safe. A rollback to older code after migration may require Calendar reconnection; never remove the v2 key blindly.

## 5. Privacy requests

Use existing Contact / Privacy request flow. A feedback sender is not automatically an authenticated account owner. Verify ownership using the registered account email before acting, without requesting passwords, credentials or OAuth codes. Find the verified user's UUID privately using the appropriate Neon branch and only that account. Run:

```sh
npm run privacy:review -- production VERIFIED_ACCOUNT_UUID
```

This is a read-only inventory, not deletion. Review payment records (including refund/dispute status and applicable retention requirements), Plus seats, connected Calendar, workspace and library files. Ask the verified owner to export what they need and disconnect Calendar, including deciding whether to remove its Google-created events. Revoke access through Google's account controls if required. Remove Study Library objects using Bloom's supported removal flow and verify object deletion. Do not simply delete SQL metadata, which could leave files in Supabase. Support staff must review any data retention requirements before a database deletion: orders currently cascade on user deletion and Plus seats can block it. Do not run ad-hoc destructive SQL on paid users. A later controlled deletion workflow should handle payment retention, object cleanup, session revocation and confirmation. Record completion privately, with minimal data, and disclose limitations and encrypted backup retention. Deleting from the live DB alone does not delete previous backups.

## 6. Staging regression checklist

- Google login, logout, workspace persistence across tabs/Incognito.
- Create/edit/move review, garden, grades, existing archive and import.
- Sandbox checkout popup, verify payment, confirm correct pass and no duplicated grant.
- Upload, preview and download Study Library files (PDF, image, interactive HTML), verify cross-account file isolation.
- Calendar sync both directions, reminder and disconnect. Test the separate token key on staging before enabling in live.
- Verify CSP/HSTS headers from the deployed website, no browser console CSP errors preventing intended operations.
- Complete backup verification and local restore drill. Review privacy request procedure.
- Keep production checkout disabled until provider onboarding and final commercial checks are complete.
