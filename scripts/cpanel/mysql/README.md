# Self-hosted MySQL member service

Runs on the owner's own MySQL with **no Cloud credentials**. Verified end to end
against a real MariaDB 11.4 instance: registration, sequential UID, session
read, profile update, password change with full session revocation, logout,
origin rejection, duplicate-mobile rejection, balance-field rejection and the
secure cookie flags.

This is the member identity core, **not the whole website**. Wallet deposits and
withdrawals, games, rewards, turnover, the admin panel and support still live in
the managed application's Cloud backend and are not part of this package.

## Run it

```sh
npm install --omit=dev
cp environment.example .env   # fill in DB_* and SITE_URL
npm start                     # listens on PORT, default 3000
```

`npm start` installs the schema on first boot unless `AUTO_MIGRATE=0`.

## Modules

- `config.mjs` — required private MySQL settings and the Node 22.12 floor.
- `database.mjs` — pooled, parameterized access with per-operation transactions.
- `passwords.mjs` — salted scrypt hashes; the owner's six-character minimum.
- `identity.mjs` — registration, login, sessions, profile, password change.
- `identity-http.mjs` — narrow handler; HttpOnly cookie, origin and field checks.
- `server.mjs` — runnable entry point mounting the handler and the member page.
- `migrate.mjs` — checksummed migration journal with an installer lock.
- `inventory.mjs` — refuses standalone-ready status while Cloud clients remain.

## Tests

```sh
npm test              # 11 unit tests, no database needed
npm run test:database # integration test; needs a fresh empty rdx_test_* database
npm run audit         # nonzero while the application still requires Cloud
```

## Required before the full website can move here

1. Connect member and admin UI to these HttpOnly same-origin sessions.
2. Replace each application query with an explicit authorized repository.
3. Port reward, turnover, deposit and withdrawal transactions with their
   original eligibility, audit, idempotency and provider-signature checks.
4. Replace private file uploads and support notifications.
5. Preserve pinned license signatures; replace storage, not verification.
6. Build the complete Node target with bundled media and run full UI and
   concurrency checks before packaging.

The uploaded data contains one presentation configuration record, not existing
members or transactions. Restoring those needs the owner's genuine export.
