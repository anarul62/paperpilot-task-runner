# Keyless manual game settlement
- [x] Owner chose launch-token settlement without a key; wins need an unpaid bet and stay within the round multiplier (100x where a game has no public rounds). Same handler and MySQL functions serve cPanel.
- [x] cPanel 3.3 ZIP built; the built site settled a live Aviator round on a test MariaDB.
- [ ] Owner plays a real round on the published site and on cPanel to confirm.

# Manual callback compatibility correction
- [x] Six-hour game-origin launch claims, signed JSON/form aliases, callback-URL token fallback with signed member binding, strict signatures/CORS, license exemption and API isolation tested.
- [x] Added keyed/demo manual settlement, serial dedupe, bet-claim records and atomic Cloud/MySQL functions; admin can save a callback key by hash. 46 focused tests, lint and build pass; unsigned real-wallet writes remain blocked.
- [ ] The actual Aviator server and a fresh cPanel ZIP still need verification. Real Aviator settlement requires the game server to send the configured key or HMAC signature; public crash results alone cannot prove a member cashout.

# Signed manual game settlement
- [x] Server-signed bet/win callbacks settle once atomically (Cloud and cPanel MySQL source); player launch tokens alone stay read-only. Callback and return URLs follow the website's own domain.
- [ ] Owner sets GAME_CALLBACK_SECRET here and on each game's server; each game must send signed server-side events.
- [x] Included from the 3.3 ZIP.
- [ ] Custom domain: none connected; waits for the owner to choose the exact domain and hosting.

# Admin creation and manual callback
- [x] Newly created admins explicitly save active; new passwords require 12 characters. All 41 focused tests and lint/build passed. Browser shows username login and both manual aliases reject unsigned writes; real owner-panel creation/login and cPanel update remain unchecked without hosting credentials.
- [ ] Existing cPanel inactive accounts require owner review; do not reactivate all accounts.

# Rdxclub 3.2 delivery
- [x] Add cPanel-only persistent signed evidence, early background renewal and bounded transient retry; retain signed expiry and activation ownership.
- [x] 44 focused tests, two Node compatibility tests and 12 MariaDB tests passed; build/dependency audit/checksums passed. Extracted ZIP signed activation/domain isolation/private-file checks, member session, 20 requests without extra Hub calls, restart during Hub 429, desktop/mobile reload and full admin dashboard passed. Actual customer Hub not called.
- [ ] Actual cPanel update and live Hub behaviour await owner hosting access.

# Rdxclub 3.1 delivery
- [x] Update the owner-supplied Hub public key; preserve signature, domain, nonce and expiry checks.
- [x] Build and inspect the MySQL-only 3.1 upload-ready ZIP with current Recent Winners, SQL, private environment template and setup instructions.
- [x] 35 focused tests, 2 Node compatibility tests and 12 MariaDB tests passed; unpacked ZIP signed activation/rejection/domain isolation, MySQL session, private-file 404 and desktop/mobile home/reload passed on Node 22.24.0. Actual Hub not called this turn.
- [ ] Actual cPanel runtime/Node upgrade and existing member-data restore await the owner’s hosting and export.

# Recent winners
- [x] Remove Resume/Pause and the uploaded-list disclaimer; keep automatic upward scrolling running after touch/click. Desktop/mobile browser checks, reduced-motion check, 10 focused tests and lint passed. Existing downloaded ZIPs are unchanged.
- [x] Match supplied video, add validated JSON upload/delete, and preserve self-hosted MySQL storage.
- [x] Test upload rules, administrator controls, public scroll and reduced motion: 13 focused tests, 12 MariaDB integration tests, and seven browser checks passed. Existing released ZIPs are unchanged.

# cPanel source handover and MySQL request
- [ ] New self-hosted MySQL-only version: replace all Cloud runtime services before publishing a replacement ZIP. Do not ship the old Cloud-dependent handover as the new version.
- [x] Isolated MySQL identity, password hashes, sequential UIDs, expiring/revocable sessions, owner-scoped profiles, secure-cookie request handler and checksummed migration tooling implemented. Eleven local tests and a real MariaDB/MySQL integration test passed; full website is not connected to these yet.
- [x] Deliver the runnable self-hosted MySQL member service ZIP: server entry point, Bengali member page, setup guide, 11 unit tests, and a real MariaDB run covering register/UID, session, profile, password change with session revocation, logout, origin and duplicate rejection, balance-field rejection and secure cookie flags. This is the identity core, not the whole website.
- [ ] Connect the complete member/admin UI and port every configuration, support/storage, reward/turnover and financial operation; test full parity before release.
- [ ] Current member/transaction/attachment restore needs the owner's actual export; the uploaded data contains only one site_config row, not member records.
- [x] Node.js 22.24.0 build/start and 460 media HTTP/checksums passed; original license artwork decoded at desktop/mobile.
- [x] Deliver Rdxclub 2.1 full source plus Node output ZIP, 460 media, blank env templates, MySQL license storage, three SQL files and bundled setup. 28 export tests/lint passed; MariaDB import, 21 tables/one supplied row and private license adapter save/read/domain isolation passed. Real Hub activation and actual cPanel deployment remain unverified.
- [ ] Full website integration with the new MySQL identity/session foundation, private storage and financial/reward operations remains incomplete; the existing app still has 62 Cloud-dependent modules. Full current data export waits on owner export.
- [x] Deliver a source-only VS Code/Node.js cPanel ZIP with bundled SETUP.md, seven callback copies, legacy MySQL reference and verification report. New Node-target build/startup, eight HTTP checks, 51 tests, lint and all 1,078 checksums pass; no dependencies, compiled output, credentials or live data included.
- [x] Prepare an isolated current-source Node-server export with cPanel startup bridge, compiled runtime and Bengali guide; preserve the live preview configuration. Node build, startup, eight static/manual/API HTTP checks and 51 launch/balance tests passed.
- [ ] Standalone MySQL conversion remains incomplete: the owner selected MySQL; the owner confirmed Node.js 22 (minor version still needs 22.12+), and a separate full data/identity/session/storage migration plus private live-data restore is still required. Node startup success is not full cPanel feature verification.
- [x] Prepare current tracked website source, seven unchanged callback reference files, Bengali setup guide and original legacy MySQL schema without credentials, seed rows or compiled output.
- [x] Verify ZIP integrity, 1,070 checksums, callback equality and 20 legacy MySQL table definitions; explicitly label the package as source/reference, not a cPanel-ready or current MySQL runtime.
- [ ] Current full database data export requires the owner to use More → Database → Manage → Settings → Export data; no full database dump is included.
- [ ] Actual cPanel Node-target deployment and full current MySQL conversion remain incomplete; the owner selected MySQL; Node.js 22 minor-version compatibility, production restore data and the full standalone data/auth/storage migration remain outstanding. Cloud privileged credentials are not available for handover.

# Separate manual and API game callbacks
- [x] Keep manual Callback.php and root aliases on the signed balance handler; give API events a separate uppercase Callback endpoint and lowercase compatibility alias.
- [x] Document both addresses in the admin guide; reject manual tokens on API callbacks without reading accounts or enabling unverified settlement.
- [x] All 60 manual/API launch and callback regressions pass; lint has zero findings and build OK. Browser GET/POST checks pass for three manual aliases and both API addresses, malformed API body and cross-origin preflight. No live wager or wallet change exercised.
- [ ] Manual/API win-loss settlement waits for each provider's authentic server-event contract; do not trust browser-generated wins.

# PHP manual-game request compatibility
- [x] Match supplied Aviator codes 800/804 and MD5 lookup while preserving administrator links and locks.
- [x] Parse PHP-style raw JSON, form, multipart, GET and header balance requests; reject malformed bodies and return authenticated current balance on rejected wallet writes.
- [x] Browser: temporary member 1000073 with 42.75 balance passes codes 800/804, both MD5 codes, slug, all four aliases, cross-origin raw JSON, rejected bet preserving balance, reload/mobile and guest protection. Actual Aviator displays 42.75 BDT; no real wager placed. All 47 targeted tests pass, lint clean and build OK. Full regression run: 420 pass, one unrelated license database-startup timeout; that unchanged license test passes alone on rerun. Temporary member record removed after confirming its balance stayed 42.75.
- [ ] Real bet/win remains blocked until the game sends verified server-side events; browser-generated wagers are not authoritative.

# Manual game balance requests
- [x] Add PHP-compatible launch balance/member/callback parameters using a separate read-only signed token, never the member login token.
- [x] Restore authenticated balance checks on every callback alias; reject unsigned identity, mismatches and all unverified wallet changes.
- [x] Signed-in temporary-member checks pass on both game pages, all four callback aliases, reload/mobile and guest protection; no wallet changes or external data transmission. All 35 manual regressions pass, lint is clean and build is OK. The full run passed 408 of 409 tests with one old VIP database-startup timeout; moving startup into its fixture makes both VIP tests pass, with the 35 manual tests rechecked. Test member row removed.
- [ ] Real provider bet/win settlement waits for official callback authentication documentation and sandbox verification; do not enable unsigned PHP wallet writes.

# Manual game launch correction
- [x] Compare the latest ZIP frame and restore external-origin storage access on both game pages; controlled browser regression reproduced the sandbox SecurityError before correction. Shared frame rejects member-site and unsafe URLs before granting external game storage.
- [x] Separate authenticated manual navigation from the unverified API/money gate; enforce game locks and retain callback protection.
- [x] 19 new regressions cover manual/global/slug links, numeric game codes, identity, locks and retained API gates. Authenticated temporary-member browser launch/reload and mobile frame checked.
- [x] All 384 tests pass with one worker; lint has zero findings; latest build OK. Browser checks signed-in direct launch/reload/mobile and signed-out protection; no money movement.
- [x] Current stored Aviator URL (`aviator.ckclub999.com`) finishes loading on both `/play?game=801` and `/game/aviator-96a1cfb7`; temporary-member desktop/mobile, controlled storage/interaction, reload and guest protection pass. Nine new frame regressions plus 19 launch tests pass; lint and build pass. No real bet, wallet credit or provider verification enabled; built-in fallback `aviator.rdxclub1.com` remains a separate unavailable external URL.

# Login/register artwork and game API documentation
- [x] Use supplied background and add shared Website Settings image upload, URL preview and independent default reset.
- [x] Add Game API developer guide, actual source mapping and separate replaceable cPanel Node bridge starters; no live provider or wallet enabled.
- [x] Actual login/register artwork decodes at 393/1280 widths; isolated admin image preview/save/reset and all three downloads pass. 362 regression tests plus 3 new upload/reset tests pass; saved-image PostgreSQL test and lint pass. Preview deliberately blocks scripts; existing preview-only hydration warnings remain.
- [ ] Actual owner upload/save, cPanel hosting and new provider launch require owner access, official provider documentation and sandbox credentials.

# Page-specific website colors
- [x] Add independent Global / Original Default / Custom Color modes to all requested member pages and Daily Rewards popup; preserve other page settings on global selection/reset.
- [x] Extend live preview destinations; mobile/desktop original deposit lock, custom withdrawal, global-change isolation and optional countdown colors pass. All 359 tests and lint/build pass.
- [ ] Live owner-panel persistence and authenticated private-page previews remain unverified without approved member/panel access; saves were exercised in isolated UI/PostgreSQL tests, and no live settings or money were changed.

# Website color presets
- [x] Add exactly 30 original sample previews and separate signed-panel theme storage.
- [x] Add per-sample customization, solid/two/three-color controls, direction, glow, reset and live website preview.
- [x] Verify 30 original images, per-sample customization, actual website iframe colors, three-color gradients and default restoration at 393/1280 widths; 351 tests and lint/build pass.
- [ ] Live owner-panel save and every preset’s pixel-level whole-site match remain unverified without owner-approved access; sample thumbnails use the original image crops, while actual artwork/layout stays unchanged.

# Compact customer service proportions
- [x] Reduce header, avatars, chat font and topic button sizes to reference proportions.
- [x] Mobile/desktop header at 56px, topic font at 12px, chat font at 13px and typing checked; lint/build pass. No live messages or uploads sent.

# Customer service reference
- [x] Match supplied gray/white chat, rounded consultant header, assistant avatars, topic cards and rounded input.
- [x] Mobile/desktop header, topics, avatars and typing checked without sending; 10 support tests pass, lint clean. Authenticated live delivery and new uploads not exercised.

# Withdrawal and popup reference colors
- [x] Scope white/red withdrawal styling and black/white header without changing financial actions.
- [x] Position previous/next announcement controls below the card with gold active and gray disabled colors.
- [x] Withdrawal desktop/mobile colors, method selection and password visibility checked in browser; announcement navigation/boundaries covered by UI tests; lint clean. Live signed-in announcements not checked.

# Reference deposit page and bonus controls
- [x] Match supplied light/red deposit cards, E-Pay/crypto categories and supplied icons; preserve existing payment actions.
- [x] Add saved administrator bonus configuration, promotion selection and indicative bonus detail sheet.
- [x] Configuration save/reopen, promotion choice and indicative calculations tested; actual desktop/mobile amount, categories and details checked. Live panel save awaits approved access; no real deposit or bonus credited.
- [ ] Real bonus settlement waits on owner confirming whether every successful deposit or only first deposit qualifies. Do not authorize credits from the browser.

# Floating reward and customer service controls
- [x] Match supplied video with automatically sliding reward artwork and preserve manual browsing/reduced motion.
- [x] Add a dismiss cross above customer service without closing its ticket.
- [x] Desktop/mobile rotation and support dismissal checked; all 333 tests pass.

# License card activation
- [x] Add a masked key form to the original card, verify signed domain approval and persist it server-side.
- [x] All 330 tests pass, including signed response/replay, approval-before-save and private per-domain database access. Actual invalid-input endpoint and desktop/mobile card checked; success reload uses a mocked approval, not a live license.
- [ ] Real activation and cPanel runtime verification await owner access; do not use or expose the old bundled key.

# ZIP license system and cryptographic upgrade
- [x] Restore original license screen, images and contact links.
- [x] Verify pinned Ed25519 signatures and bind each response to its domain, nonce, license key hash, HTTP status and expiry; unsigned responses fail closed.
- [x] Apply the guard to app requests including protected operations, preserving managed email and provider callbacks' own verification.
- [x] All 321 tests and lint pass; build OK. Original license UI and image decoding checked at 393/1280 widths using the actual renderer with a test denial response; development home remains accessible. Live licensing was not requested.
- [ ] Live licensed-domain verification awaits the owner's activated domain and valid license; no production license verdict was requested.

# Gateway settings save correction
- [x] Accept existing zero payment-method positions without weakening panel access or callback checks.
- [x] Actual form test with the production validator passes for AstroPay credentials, gateway selection, activation and reopening; callback regressions pass.
- [ ] Live owner-panel save and actual payment require approved access; no real money movement during checks.

# Email domain follow-through
- [x] Sender switched to notify.lz7b00b728.lastzone.games and active; live emails use it from the next publication.
- [x] Refresh managed helper and protected preview; install required packages and preserve server-only credentials.
- [x] Sender domain active and project email setup complete; no message sent.

# AstroPay BDT deposits
- [x] Create order with the documented fields only (two-decimal amount, callbackUrl, channel) and read pay_url/order_id.
- [x] Callback: POST only, mandatory signature, status 9/10, amount check, duplicate-safe single-step wallet credit; member deposit actions tied to the signed-in account.
- [x] Tests cover request body, signature, callback outcomes and exactly-once credit; other gateways remain off.
- [ ] Live use waits on the owner saving the AstroPay Merchant Key and Secret Key, switching the gateway on, publishing, and AstroPay whitelisting the server IP. No real payment was made.

# Account VIP and reference app-download sheet
- [x] Add original ZIP account medal and clickable VIP badge, configurable levels and owner-scoped verified progress without payouts or invented production thresholds.
- [x] Add side-by-side APP/Chrome controls matching the reference; Account download opens the same sheet without changing download qualification.
- [x] 289 tests and lint passed, including VIP eligibility, owner-scoped SQL totals, admin save/reopen/remove/refused-save and Account download triggers. Running app checked at 393/1280 widths with mocked VIP responses: manual levels, upgrade dialog, decoded medal and APP/Chrome continuation. No live VIP settings or balances changed.
- [ ] Production level requirements and any VIP monetary benefits await the owner's choices; live panel/member testing awaits approved access.

# Whole-site language consistency
- [x] Circular existing flag images, bidirectional catalog lookup, mixed popup children and localized notification calls.
- [x] Verified configured English/Bengali choices, reload, original Golden Egg/offer dialogs, decoded circular ZIP flag images and administrator sign-in at 393/1280 widths. 281 tests cover all three languages, mixed popup children, notification messages, actual administrator gift forms, unchanged UIDs/amounts and existing financial rules; lint and build passed.
- [ ] Live signed-in panel/member screens await approved access. Actual admin form, save/delete, Free gift and notification behavior is covered by isolated UI tests, not live account actions. User-authored chat and text embedded in images are intentionally unchanged.

# Repeat Free gifts and retirement
- [x] Give each new Free send its own identity; retain prior claims and ordinary task rules.
- [x] Add admin Delete with confirmation; preserve financial history.
- [x] Verify repeated claims, selected gift ownership, deletion and UI: 273 tests passed, lint clean; mocked Home and Reward Center claim flows plus two same-game gifts selected and claimed independently at 393/1280 widths.
- [ ] Direct live UID 1000029/admin-panel verification awaits approved sign-in. No real gift sent, deleted or claimed; prior completed records are untouched.

# Extra gift notifications
- [x] Move extra gifts inside Rewards & coupons with notification access on Home and Reward Center.
- [x] Open original claim popup directly, hide pre-claim amount and preserve verified settlement.
- [x] All 267 tests, lint and latest build passed; mocked Home (393px) and Reward Center (393/1280px) verified notification, internal gift list without amount, direct claim, result and notification removal. No live member gift claimed.

# Separate UID Free reward fix
- [x] Separate administrator Free gifts from normal deposit/task criteria and claim quotas, preserving ownership, expiry and duplicate protection. Ordinary and Free sessions coexist; stale ordinary tickets are retired on restart.
- [x] Show an extra claim entry on Home and Reward Center using the original Golden Egg popup.
- [x] 263 tests, lint and latest build passed. Actual Home (393px) and Reward Center (393/1280px) checked with mocked reward responses: extra gift, verified ticket, egg selection, fixed prize and removal after claim. Real UID 1000029 gift remains enabled/unclaimed at ৳10.
- [ ] Direct live UID 1000029 screen verification awaits approved member access; sign-in as that member was refused outside the editor. No real gift was claimed or wallet changed.

# Multiple promotion popups and reference glass
- [x] Fix unclipped close buttons and Featured shine using the supplied video; actual home checked at 393/1280 widths, Featured and Events close successfully.
- [x] Add up to 30 independently configured images, UID targeting, separate login/Event controls and preserve prior settings; transactional save resolves account ownership and RLS hides other members’ images.
- [x] Exercise manual popup browsing/closing, repeat Event opening, selected-image upload, multiple administrator saves, invalid-UID rollback and member privacy in tests. All 257 tests, lint and latest build passed.
- [ ] Live owner-panel save/upload and signed-in login/Event popups await approved panel/member access; mocked UI and isolated PostgreSQL tests cover these actions, but no live targeted content was created.

# Website Settings organization
- [x] Add a compact 16-section dashboard, including promotion popup, with existing colors and actions preserved.
- [x] Check all 16 section links, return navigation, URL selection, draft retention and existing save calls; 245 tests and lint passed. Rendered actual dashboard markup checked at 393/1280 widths with original blue buttons and no horizontal overflow. Live owner-panel save/upload remains unverified without an approved signed panel session.

# Current promotion controls
- [x] Existing catalog Featured games with reference glow and diagonal Play treatment; live catalog has 208 games and zero hot flags, so existing games fill the nine tiles.
- [x] Upward recent-winner marquee, fading mask, visible pause/resume controls, reduced motion and compact sample disclosure; desktop/mobile checked.
- [x] Independent promotion message controls: on/off, image upload, optional destination, signed admin website permission and member login display without popup overlap; enabled/disabled/login sequence covered by tests.
- [x] 242 tests, lint and build pass; desktop/mobile Featured and recent scroll, pause/resume, image decoding and reduced motion checked with no page errors.
- [ ] Live owner-panel save/upload and enabled announcement in a real member login: waits for approved signed panel access and owner artwork. Current settings deliberately remain off/empty; no live promotional content invented. Temporary-member session restored but Account navigation returned sign-in, so no live signed-in flow is claimed.

# Winner artwork restoration
- [x] Restore original ZIP character avatars and screenshot-style promotion sample lists, explicitly labelled demo and separate from private prize records.
- [x] Desktop/mobile promotion checked: 5 demo leaders, 8 recent rows, original avatars decode with no overflow or runtime errors; lint and build passed.
- [x] Check latest ZIP winner logic and reuse original podium, crowns, rank badges and winner GIF without generating winners or amounts. Restore home and promotion sections.
- [x] Desktop/mobile home and promotion sections, original image decoding, overflow and runtime checks passed. All 228 tests, lint and build passed.
- [ ] Public winner/prize records: waits for owner approval of which member prize details may be published; private reward claims remain private.

# Current reward task upgrade
- [x] Continue unfinished reward work after the domain request; active sender notify.lz0cbbb4b3.lastzone.games matched to the managed helper.
- [x] Convert long member IDs to numeric sequential UIDs; retain private old-to-new mapping and linked records.
- [x] Move claim requirements off the game view into the reference crown/ribbon popup.
- [x] Add global tick rules for deposit, referral/depositor referral, app download, turnover and daily bet, with daily/lifetime counting.
- [x] Expand UID tasks to all three rewards and deposit/referral/qualified referral/bet/category bet/turnover/download/custom/free channels.
- [x] Finish deposit-channel selection, daily/one-time task enforcement, advanced task channels, social/custom review context and shared app-download tracking. App-download personal tasks always pay once; cancelled installs/instructions do not qualify.
- [x] Verify rule save/retry through focused UI tests and real PostgreSQL rules; 228 tests and lint passed. Temporary-member desktop/mobile ticket, deposit navigation and numeric UID checked. Live old UID mappings/support/referral/claim links have zero mismatches, and test wallet remained unchanged.
- [ ] Owner-panel browser saves/reviews remain unchecked: waits for an approved signed panel session; test-member identity cannot grant panel access.
- [x] UID-task rule combination: both global and personal conditions remain the default. An explicit per-reward administrator switch allows the owner to choose replacement without silently bypassing global rules.

# Complete platform controls
- [x] Add a read-only Reward & Turnover Audit History tab with action filtering and cursor pagination over existing audit records; signed panel and reward permission checks precede reads, and only allowlisted operational details reach the screen. No balances, history or provider locks changed.
- [x] Preservation regression: 197 tests passed, including original egg/envelope reveal, login-popup sequencing, support ownership and financial rule tests. Desktop/mobile public home, download-popup close, signed-out egg protection and turnover messaging passed. Actual admin audit interaction and signed-in claim/payment flows remain unverified because session approval is unavailable outside the editor.
- [ ] Final owner decisions required: launch countries/licensing, payment/game sandbox contracts, maker-checker approval thresholds and VIP/rebate/agent calculation rules. Do not silently choose financial production rules or enable unverified callbacks.
- [x] Add per-reward verified-deposit, cumulative minimum deposit, direct/qualified referrals, verified-turnover thresholds and all/any mode; check at the claim insert before wallet credit. Preserve task checks and original animations.
- [x] Add prospective turnover obligations, deduplicated verified-event allocation, contribution percentages, audited settings and withdrawal guard; default turnover off, no historical balance rewrite.
- [x] Remove local simulated withdrawal success/debits from both real request paths; only a server-confirmed pending record can show submission success. Provider-disabled failures preserve the balance.
- [x] 189 tests and lint pass, including 13 real PostgreSQL rule tests in an isolated in-memory test database and two mocked admin form save/retry tests. Desktop/mobile public claim protection and turnover sign-in messaging pass; latest build is OK. No real money or external provider event was sent.
- [ ] Verify new admin saves and member claim/withdrawal screens as signed-in users: waits for an approved member/admin session unavailable outside the editor.
- [ ] Live turnover/provider integration and settlement reversals: waits for official sandbox provider documentation, credentials and supported settled/void event contracts. Do not enable live money.
- [ ] Remaining full-platform brief (three panels, maker-checker, withdrawal password/2FA, financial double-entry settlement, wallet rotation, rebate/VIP/agent engines, fraud review and handover): waits for the owner's launch jurisdictions/licensing requirements, provider contracts, maker-checker thresholds, commission/rebate rules and production/staging release targets. No cosmetic switches should imply these systems are operational.

# Source-project reward parity
- [x] Adopted source egg artwork, Claim-to-arm, 720ms hit, 900ms flying hammer, sequential reveal and original prize frame; completed-claim and reduced-motion tests pass. Other eggs show no invented amounts.
- [x] Adopted source envelope zoom and clickable rain; Claim only submits after picking a card, failure allows retry, and incomplete claims never reveal a prize. Tests pass.
- [x] Added login-triggered reward appearance with deferred app-download popup; sequence tests, 163 tests, lint and build pass. Desktop/mobile source images decode and tabs/close/signed-out protection checked in the browser. Actual signed-in claim and login-popup sequence still require a verified member session; no real payout was made.

# Latest ZIP popup corrections
- [x] Removed separate banner/Win playback controls; automatic banner, dot pause, clean Win artwork and desktop/mobile checked.
- [x] Restored ZIP egg selection/Claim animation, task proportions and inline result; original Red Envelope prize frame rehosted. Selection/task safety tests pass. Signed-out screens checked on desktop/mobile; actual signed-in claim/result remains unverified because temporary test-member approval is unavailable.
- [x] Restored automatic app-download sheet; first visit, close, no repeat on reload and desktop/mobile browser checks pass. All 154 tests and lint pass.

# Website migration
- [x] Match the latest supplied video: original hammer/broken-egg claim animation, live local-midnight countdown, framed vertically scrolling wins using only real reward history, pause/reduced-motion controls, and desktop/mobile browser verification. Real ৳7.25 referral-task claim, masked history, image decoding, overflow and console checks passed; 147 tests and lint pass.
- [x] Match the third supplied image exactly for Golden Egg and Red Envelope task claims: transparent full-screen layout, crown/ribbon, overall percentage, compact requirement/action panel and numeric progress; real QA deposit tasks, Back/Close, mobile/desktop overflow and console checks passed with server verification and wallet settlement unchanged.
- [x] Match the latest reward videos with transparent game/task popups, real progress bars, light-glass Featured Games and UID-specific deposit/referral/turnover tasks with server-verified fixed rewards. Actual referral signup, fixed ৳7.25 claim, atomic balance/history, duplicate invariants, deposit/turnover rejection and Featured desktop/mobile checked; 144 tests, lint and build pass. QA assignments disabled; immutable QA claims retained. Featured is empty until a real catalog exists; successful deposit/turnover verification still requires actual verified provider records.
- [x] Match the supplied reward video: clean light-glass game/task/result popups, compact Reward Center totals, and all recent transactions behind More; mobile/desktop artwork, overflow, real QA result/history and console checks passed.
- [x] Upgrade Reward Control with real database settings, verified task sessions, atomic wallet claims, member history, admin aggregates/filter/export, and original-art animations; desktop/mobile, cooldown rejection, CSV, console and duplicate/balance invariants verified.
- [x] Fix Website Settings validation for empty/partial category overrides and create the private branding image bucket. Browser checks passed for language save/reload, logo upload/reload/home display, banner add/reload/reset, category disable/enable/reload and mobile language changes; original artwork and enabled languages restored. Lint and 130 tests passed.
- [x] Add and verify Deposit Settings Developer Options: Bengali documentation, two existing callback references, fail-closed code starter and per-gateway/pay-type briefs; desktop/mobile, validation, clipboard, lint and 127 tests pass.
- [ ] New live provider adapters / universal configuration: waiting for official provider documentation and sandbox credentials; developer briefs do not install gateways or enable live money.
- [x] Deposit settings: safely open unconfigured Pakistan gateway forms, restore missing archive payment types without overwriting owner settings, and verify all five sections, channel add/delete, gateway selection and saved amounts on desktop/mobile; 125 tests and lint passed. Live payment processing remains disabled pending provider verification.
- [x] Import original pages and bundled media using the target framework.
- [x] Create the fresh Lovable Cloud schema and restrict member profile edits.
- [x] Disable unsafe legacy sign-in and unverified payment entry points.
- [x] Check public desktop/mobile pages, tests, lint and typecheck.
- [x] Prepare managed app email sending and verify protected preview access.
- [ ] Email delivery: sender domain is active and matches the managed helper; an actual send awaits publication and an expected event-specific template/recipient.
- [x] Mobile account activation: live test-account signup and subsequent login succeed without OTP/SMS. Weak-password rejection now shows the actual reason rather than a false length error and clears on editing. Optional referral linking remains; numbers are unverified login names and these accounts cannot use SMS/email password recovery.
- [ ] Private member flows: waiting for a verified user to sign in; temporary test-account approval was unavailable.
- [ ] Administrator activation: waiting for the owner email and verified ownership; legacy administrator sign-in remains disabled.
- [ ] Existing records/user import: supplied database_schema.json and database_data.json inspected; data contains only one initial site_config row, with no member or transaction records. Waiting for an export containing the old records; preserve current branding and access controls.
- [ ] Private-screen media verification: bundled images have been rehosted; viewing signed-in member/admin screens still requires verified account access.
- [ ] Live payments, games and finance bot: waiting for provider configuration, secrets and live verification.

# Supplied v8 refresh
- [x] Transfer supplied colors, neon surfaces, and navigation; desktop/mobile preview and signed-out account redirect checked.
- [x] Continue v8 home layout: sticky header/categories, original notice/download icons, recommendation rows, and prize artwork; desktop/mobile and banner controls checked.
- [ ] cPanel deployment: bd777-cpanel-v8.1.zip includes source and output; deployment on the user's hosting still awaits runtime details and access.
- [ ] Existing v8 player records: supplied JSON and bundled SQL contain initial configuration only; waiting for the actual player and transaction export.
- [ ] Provider-funded prizes and voucher settlement: waiting for verified provider records; daily egg/wheel/envelope rewards now use authoritative server settlement and immutable wallet transactions.

# cPanel v8.1 continuation
- [x] Restore and verify all seven original category images on desktop/mobile; verify archive MATCH/EVENT/PROVIDER parsing and category classification with tests.
- [ ] Provider-first browsing and live/event presentation: implemented, but live verification waits for actual game, provider and match/event records; the current preview contains no games.
- [ ] Full v8.1 feature parity remains incomplete for external game/provider behavior; daily rewards now have verified configuration, settlement, member history and admin controls.

# Main-flow verification and v8.1 screens
- [x] Restore original egg/wheel/envelope screens, featured/event launcher, footer pictures and promotion banner; public desktop/mobile actions checked.
- [x] Restore archive account/reward-center styling and original account icons without altering identity or profile writes.
- [x] Replace generated winner displays, browser-generated claims and invented voucher deadlines on related reward/promotion paths with pending status; settlement and match-action tests pass.
- [x] Check signed-out account redirect, registration password mismatch, recovery navigation, voucher descriptions and support entry; no customer message or real email sent. Shared avatar restored after a browser-detected missing image.
- [ ] Signed-in account, profile edits, deposit/withdrawal records and admin flows: temporary test-member approval is unavailable; requires a verified member and owner/admin access.
- [ ] Provider/game/match/event verification: live query confirms zero catalog rows; requires real catalog and event records. No sample games or scores inserted.
- [ ] Reward/coupon settlement and real email delivery: require verified provider/reward configuration, an expected recipient/event, and publication; previews must not simulate real payouts.

# Missing images, language and remaining ZIP features
- [x] Restore archive translation compiler settings; verify Bangla/English/Urdu changes immediately and survives reload.
- [x] Rehost 96 original images plus the menu gift and four offer images; image decoding passed across main public screens and reward/offer dialogs on desktop/mobile. Original side-menu artwork restored.
- [x] Restore archive invitation/envelope/coupon presentation with original artwork and working voucher navigation; public controls, empty-catalog favorites tab and disabled unverified claims checked on desktop/mobile.

# Admin panel access
- [x] Fix misleading password errors for signed-out visitors; show Bengali account-login instructions and a site-login link. Browser checks and 111 tests pass.
- [x] Owner-requested password-only entry supersedes the earlier member-login prerequisite; checked without a member session.
- [x] Owner's admin password opens the panel for the admin-role account; signed-out and wrong-password attempts are refused, and the panel stays open after reload (checked in the running app).
- [x] Verify owner-requested master-password-only panel login, signed-session enforcement, dashboard, support history, reload and logout without member sign-in on desktop and mobile. Wrong passwords are rejected; 115 tests pass.
- [x] Latest signed-in admin browser check shows the actual member count (11 at verification), rather than zero.

# Automatic live support completion
- [x] Remove the previous temporary administrator role.
- [x] Complete private live updates and clear stale member conversations after closure or a fresh page/account session.
- [x] Verify member/admin links, copying, private image preview/download, ticket status, closure/new session and history on desktop/mobile; longer conversations page through older messages.
- [x] Verify four concurrent sends create one active ticket; verify access isolation, image type/size/signature rejection, 105 tests and lint; remove temporary admin roles.

- [ ] Full-site cPanel PHP/Laravel export: remains a separate, incomplete request; no PHP archive has been delivered.

# Self-hosted MySQL edition 3.0
- [x] Full website and admin panel run on MySQL with no Cloud credentials; built and checked on Node.js 22 with MariaDB 11.4.
- [ ] License on the owner's domain: waits for the new License Hub's Ed25519 public key and key id, and the domain's approval there.
- [ ] Moving existing members and balances: waits for the owner's request.
