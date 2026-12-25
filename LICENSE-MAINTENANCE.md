# License activation and owner maintenance

## Normal activation

1. Approve the exact hosting hostname and key in the owner's License Hub.
2. Open the hosted website, enter the key in the original license card, and press **Activate Site**.
3. The server verifies the pinned Ed25519 signature, current hostname, nonce, key hash, HTTP status and expiry before saving anything.
4. The key is saved per hostname in private Lovable Cloud storage, not in the visitor's browser. Every subsequent protected request still verifies with the Hub; saving a key is not a permanent approval.

There is no embedded default key. After publishing this change, previously unactivated production domains require activation. Local development and editor-preview exemptions remain unchanged.

## Domain changes

Approve the new hostname in the Hub, point the new hostname to the app, and activate it on its own card. Another domain's saved activation does not unlock the new hostname. Approve `www` separately when it is used. Keep the old domain available until the new one is checked.

## Recovery

- Incorrect or revoked key: correct approval in the Hub and submit a valid key again. A failed submission never replaces a saved key.
- Hub outage: restore Hub access; requests fail closed. Do not add an unsigned master bypass.
- Storage outage: restore the app's Cloud connection. Approval is not reported as saved if storage fails.
- Owner-controlled server configuration can provide `LICENSE_KEY` instead of stored activation. This key still requires signed approval for each domain; it is not an override of verification.
- Hub URL changes: configure server-side `LICENSE_HUB_URL` (base URL), or `LICENSE_VERIFY_URL` (full verification endpoint, which takes precedence). The existing pinned verification key must still match. For a signing-key rotation, verify the new public key through an owner-trusted channel, update the pin, run the cryptographic tests and redeploy. Never trust a key supplied by a visitor or an unsigned Hub response.
- Environment changes on Lovable require publishing for the live app. On independently configured Node hosting they require its appropriate server restart/redeployment.

Never place license keys in `VITE_*` variables, client code, logs or screenshots. Retain your owner-controlled source and backups separately from distributed output.

## cPanel limitations

The current app uses TanStack server routes and private Lovable Cloud storage. Copying browser output to a static cPanel folder does not deploy its server-side activation, identity or payment services. An independent cPanel deployment needs a supported server runtime and a separately verified secure Cloud connection; neither is verified by the local browser checks.

Someone who controls all hosting files and server configuration can modify local enforcement. Signature checks and private storage protect the normal app, but do not make distributed JavaScript tamper-proof. Services retained under the owner's control can enforce their own access; there is no destructive file-locking or hidden master bypass in this implementation.

## Verification

Run `bun run test -- --maxWorkers=1` and `bun run lint` before release. Tests cover signature tampering/replay, approval-before-save, private per-domain storage, invalid input, cross-origin submissions and failed persistence. Browser checks cover the real invalid-input endpoint and original card at desktop/mobile sizes; successful reload uses a test response, not a real Hub license.