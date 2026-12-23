# Website migration
- [x] Import original pages and bundled media using the target framework.
- [x] Create the fresh Lovable Cloud schema and restrict member profile edits.
- [x] Disable unsafe legacy sign-in and unverified payment entry points.
- [x] Check public desktop/mobile pages, tests, lint and typecheck.
- [x] Prepare managed app email sending and verify protected preview access.
- [ ] Email delivery: sender notify.lz8e819bc3.lastzone.games is active and matches the managed helper. Actual delivery still waits for publication and an expected event-specific template/recipient.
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
- [ ] Prize/reward features: waiting for verified records and authorized server settlement; simulated winnings and browser-controlled balance credits must not be presented as real.

# cPanel v8.1 continuation
- [x] Restore and verify all seven original category images on desktop/mobile; verify archive MATCH/EVENT/PROVIDER parsing and category classification with tests.
- [ ] Provider-first browsing and live/event presentation: implemented, but live verification waits for actual game, provider and match/event records; the current preview contains no games.
- [ ] Full v8.1 feature parity remains incomplete: daily rewards and prize behavior need authoritative reward configuration and settlement; private member/admin verification needs signed-in accounts. Source visual features must not be reported as fully matched yet.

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
- [ ] Recheck the owner's current signed-in panel login: sandbox self sign-in could not match an account; owner must sign in using their existing admin account in the preview. No role or password-only bypass was added.
- [x] Owner's admin password opens the panel for the admin-role account; signed-out and wrong-password attempts are refused, and the panel stays open after reload (checked in the running app).
- [ ] Password-only access without signing in to the site is not enabled: the panel controls members' money, so it stays tied to the owner's signed-in account unless the owner decides otherwise.
- [x] Latest signed-in admin browser check shows the actual member count (11 at verification), rather than zero.

# Automatic live support completion
- [x] Remove the previous temporary administrator role.
- [x] Complete private live updates and clear stale member conversations after closure or a fresh page/account session.
- [x] Verify member/admin links, copying, private image preview/download, ticket status, closure/new session and history on desktop/mobile; longer conversations page through older messages.
- [x] Verify four concurrent sends create one active ticket; verify access isolation, image type/size/signature rejection, 105 tests and lint; remove temporary admin roles.

- [ ] Full-site cPanel PHP/Laravel export: remains a separate, incomplete request; no PHP archive has been delivered.
