<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Linting

## App email architecture
- App emails use the managed server-only template helper; never add queues or generic sending endpoints, because delivery is managed by Lovable.
- Keep `/lovable/*` outside app redirects and CSRF checks; each email endpoint verifies its own caller.
- Load unprefixed environment variables only into server process state, never into client defines, to keep email credentials private.

## Migration access
- Turnover is event-driven and prospective: only verified, deduplicated server-side provider events fulfill locked obligations; settings and their audit records save atomically, to prevent simulated or duplicate wagering credit.
- Keep the archive's i18n JSX runtime configured in TypeScript and the React compiler, so language changes reach literal page text as well as explicit translation calls.
- UI notifications use the shared i18n toast adapter; keep Sonner's singleton unchanged and read language at the event, so member and panel notices follow the same selection without server-global state.
- Preserve Cloud access controls when adopting archive UI updates; source-side balances and simulated prizes are not authoritative.
- Render the supplied arcade navigation with existing CDN image pointers and retain owner-configured artwork, so styling imports do not replace media hosting or branding.
- Imported member actions must verify Cloud identity and account ownership; administrator actions require a server-verified signed panel session independent of member sign-in, with existing per-admin permission checks retained.
- Mobile numbers are unverified login names mapped to Cloud password credentials; derive the contact from the authenticated identity, keep ownership keyed to user_id, and never restore plaintext passwords or claim accounts by matching numbers.
- Keep live money movement disabled until retained payment and game providers are configured and verified; legacy credentials cannot authorize access.
- AstroPay deposits are the one live path: open only while the owner's gateway switch and own keys are saved, callbacks require a valid signature, and wallet credit goes through the single database settlement step, so a forged or repeated notice cannot add money.
- Large admin screens separate state-owning hooks from views with inferred props, so their existing actions and types stay consistent.
- Prompt input helpers, contexts, form, controls and primitives use direct module dependencies, with the original entry point as a compatibility barrel.
- Payment diagnostics receive narrow dependencies from their caller, preventing runtime import cycles with payment operations.
- Member profile writes use an explicit field allowlist and column-level database grants; owner-scoped RLS alone must never permit balance edits.
- Home recommendation and special-event views receive records and actions from the home page, keeping layout independent of account and payment authority.
- Parse archive MATCH/EVENT/PROVIDER records separately from playable games, so display metadata never launches as a game.
- Prize artwork and voucher screens must not generate winner identities, amounts or deadlines; display pending status until authoritative records exist.
- Daily reward views and the floating launcher use the supplied CDN artwork with manual controls; never authorize claims or wallet credits from browser deposits, demo flags or random draws.

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

- Promotion announcement settings use their own Cloud table and signed panel website permission, rather than shared banner metadata, to prevent unrelated branding saves from removing them.
- VIP configuration uses signed-panel reward permission and optimistic version checks; member progress reads only owner-scoped verified totals, never client balances or simulated wagers.

- Domain licensing uses the ZIP warning screen and pinned Ed25519 response verification bound to domain, key hash, nonce, status and expiry; app request middleware enforces it, while managed email and public provider endpoints retain their own caller verification. Never accept unsigned legacy tokens or cache request verdicts across visitors.
- License-card activation stores keys per domain in a server-only Cloud table after pinned Hub approval; never embed a default key or return stored keys, because distributed code and visitors must not reveal owner credentials. Keep server environment overrides available for owner maintenance without an unsigned bypass.

- Website color settings live in their own versioned singleton table, with signed-panel website permission for writes and schema-validated CSS values; scope theme overrides to member pages, never admin or financial logic.

- Store independent page modes and reward appearance overrides in the existing versioned theme JSON; resolve them through the shared page registry and isolate reward portals, so default locks and unrelated page settings survive global preset changes.
- Keep auth artwork independent in the versioned theme JSON and preserve it on palette changes; game-provider handover uses a separate private cPanel Node bridge starter, never executable admin-pasted code or a bypass of provider/financial verification.

- Manual game launch uses a purpose-separated balance token and the public callback URL; never forward member sign-in credentials, because the player and the game can both read the launch URL.
- Manual game wallet writes accept the launch token without a key by owner decision, because supplied games cannot send one; since players can read that token, every win must claim a recorded unpaid bet within the round or fallback multiplier limit. Signed and keyed events stay supported; keep the Postgres and cPanel MySQL versions identical.
- Keep manual Callback.php aliases separate from API Callback handlers; API events never invoke the manual balance verifier, so a player capability cannot authorize provider access.

- cPanel handovers are assembled in isolated staging with bundled media and explicit migration status; never replace the managed Cloud integration or weaken signed licensing to make a source ZIP appear ready.
- Keep the self-hosted edition under scripts/cpanel: its MySQL runtime replaces the Cloud client only through the overlay applied by build.py, so the site code stays shared and the live preview keeps its own identity and database.

- Only the cPanel Node overlay may reuse privately persisted signed license evidence and Node in-flight renewal; reverify its domain/key/Hub binding and signed expiry on every read, never extend approval beyond expiry. The managed app retains per-request verification to respect Worker isolation.
