# Self-hosted MySQL migration foundation

This is **not a deployable website release**. No replacement ZIP should be
published from this module until the whole existing website is connected to
MySQL, file storage and the new session boundary, and all financial invariants
are exercised. The current managed preview remains unchanged.

## Implemented boundary

- Private, parameterized MySQL access with per-operation transactions and UTC.
- Mobile-number password identity, no OTP/SMS or Cloud account service.
- Salted scrypt hashes; the owner's existing six-character member minimum.
- Atomic unique registration and numeric sequential UIDs starting at 1000000.
- Persistent, expiring, hashed opaque sessions; logout, disabled accounts and
  password changes revoke access. Tokens are internal service results, not an
  instruction to store them in browser storage.
- Owner-scoped nickname/wallet changes reject identity, balance and other fields.
- Database-backed atomic sign-in attempts, not per-process counters.
- Checksummed migration journal with an installer lock; interrupted DDL is
  marked incomplete and requires restoration of a clean test database.
- An import audit refuses standalone-ready status while Cloud clients remain.
- A narrow request handler sets the opaque session only in a Secure HttpOnly
  cookie, checks the configured HTTPS origin for writes, limits request bodies,
  refuses visitor-supplied identity/balance fields and hides connection errors.
  This handler is tested but not yet mounted in the full website.

## Local testing

Use Node.js 22.12+; this directory has its own dependencies and lockfile:

```sh
bun install --frozen-lockfile
bun run test
```

For the database integration test, create a **new empty test database** whose
name begins `rdx_test_`. Supply private `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`
and `DB_PASSWORD` through the environment, then run `bun run test:database`.
The test creates records and deliberately modifies them. Never use production
credentials or a production database. Recreate the isolated database before
running that integration test again.

`bun run migrate` installs only this foundation's schema. It does not install
the full website or migrate the old tables. `bun run audit` returns a nonzero
exit code when the existing app still needs Cloud; do not bypass that result.

## Required before release

1. Connect member UI/server calls to HttpOnly same-origin sessions and a checked
   CSRF boundary; never expose the MySQL connection to the browser.
2. Replace each application query with an explicit authorized repository,
   including signed-panel permissions and master-password administration.
3. Port the reward, turnover, deposit and withdrawal transactions with original
   eligibility, audit, idempotency and provider-signature checks intact.
4. Replace private file uploads/downloads and support notifications without
   making attachments public or dropping the polling fallback.
5. Preserve pinned license signatures; replace storage, not verification.
6. Build the complete Node target with bundled media, run the full UI and
   concurrency checks, and package SQL, blank private environment templates,
   setup instructions and the verified output only after these gates pass.

The uploaded data contains one presentation configuration record, not existing
members or transaction records. Restoring those requires the owner's genuine
export and a separate validated conversion. Do not copy legacy plaintext
passwords or map new accounts to existing balances by mobile-number matching.