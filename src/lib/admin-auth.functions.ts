import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const deviceShape = {
  deviceId: z.string().max(80),
  label: z.string().max(120).optional(),
  model: z.string().max(200).optional(),
  ua: z.string().max(400).optional(),
};

/** Rejects any admin call whose browser origin is not this site (anti-CSRF). */
async function sameOrigin() {
  const { isSameOriginRequest } = await import("./admin-session.server");
  return isSameOriginRequest();
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Is this phone/PC permanently locked out of the panel? */
export const adminDeviceState = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object(deviceShape).parse(d))
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { locked: true };
    const { touchDevice, isDeviceLocked } = await import("./admin-device.server");
    await touchDevice(data.deviceId, data.label ?? "", data.ua ?? "");
    return { locked: await isDeviceLocked(data.deviceId) };
  });

/**
 * Step 0 — the phone's serial number. Only the two allowlisted phones can pass, and
 * the serial is then bound to this browser installation. A wrong serial burns the
 * device's single attempt, so unknown phones/PCs are locked out for good.
 */
export const adminVerifySerial = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ serial: z.string().max(64), ...deviceShape }).parse(d))
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const, locked: true as const };
    const { isDeviceLocked, noteDeviceFailure, touchDevice, bindDeviceSerial } = await import(
      "./admin-device.server"
    );
    if (await isDeviceLocked(data.deviceId))
      return { ok: false as const, locked: true as const };

    await touchDevice(data.deviceId, data.label ?? "", data.ua ?? "");
    if (await bindDeviceSerial(data.deviceId, data.serial, data.ua ?? ""))
      return { ok: true as const, locked: false as const };

    const locked = await noteDeviceFailure(
      data.deviceId,
      data.label ?? "",
      data.ua ?? "",
    );
    return { ok: false as const, locked };
  });

/** Has this installation already proved an allowlisted phone serial? */
export const adminSerialState = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object(deviceShape).parse(d))
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { verified: false };
    const { hasVerifiedSerial } = await import("./admin-device.server");
    return { verified: await hasVerifiedSerial(data.deviceId) };
  });

/**
 * Gate password — asked BEFORE the username/password form even appears.
 * Three wrong tries lock this device forever.
 */
export const adminGateUnlock = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string().max(200), ...deviceShape }).parse(d))
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const, locked: false as const };
    const { isDeviceLocked, noteDeviceFailure, hasVerifiedSerial } = await import(
      "./admin-device.server"
    );
    if (await isDeviceLocked(data.deviceId))
      return { ok: false as const, locked: true as const };
    if (!(await hasVerifiedSerial(data.deviceId)))
      return { ok: false as const, locked: false as const };


    const expected = process.env["ADMIN_GATE_PASSWORD"] ?? "";
    if (!expected || !safeEqual(data.password, expected)) {
      const locked = await noteDeviceFailure(data.deviceId, data.label ?? "", data.ua ?? "");
      return { ok: false as const, locked };
    }
    return { ok: true as const, locked: false as const };
  });

/**
 * Admin panel login. Username, password and the Google Authenticator secret are
 * verified entirely on the server; the browser only ever receives a short-lived
 * random session token + CSRF token pair.
 */
export const adminSignIn = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        username: z.string().max(120),
        password: z.string().max(200),
        code: z.string().max(12).optional(),
        ...deviceShape,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const, locked: false as const, error: "" };
    const {
      adminCredentialsMatch,
      adminLoginThrottled,
      noteFailedAdminLogin,
      createAdminSession,
    } = await import("./admin-session.server");
    const { isDeviceLocked, noteDeviceFailure, clearDeviceFailures, hasVerifiedSerial } =
      await import("./admin-device.server");

    if (await isDeviceLocked(data.deviceId))
      return { ok: false as const, locked: true as const, error: "এই ডিভাইস লক করা হয়েছে" };

    if (!(await hasVerifiedSerial(data.deviceId)))
      return { ok: false as const, locked: true as const, error: "ডিভাইস সিরিয়াল যাচাই হয়নি" };

    if (adminLoginThrottled())
      return { ok: false as const, error: "অনেকবার ভুল হয়েছে, পরে চেষ্টা করুন" };

    if (!adminCredentialsMatch(data.username, data.password)) {
      noteFailedAdminLogin();
      const locked = await noteDeviceFailure(data.deviceId, data.label ?? "", data.ua ?? "");
      return { ok: false as const, locked, error: "ভুল ইউজারনেম বা পাসওয়ার্ড" };
    }

    // A fully correct login claims one of the two admin-device slots for this phone.
    const { touchDevice, enrollOwnerDevice } = await import("./admin-device.server");
    await touchDevice(data.deviceId, data.label ?? "", data.ua ?? "");
    const enrolled = await enrollOwnerDevice(data.deviceId);
    if (!enrolled)
      return { ok: false as const, locked: true as const, error: "এই ডিভাইস অনুমোদিত নয়" };
    await clearDeviceFailures(data.deviceId);
    const session = createAdminSession("");
    return { ok: true as const, ...session };
  });

/**
 * Fresh 2FA check for a sensitive admin action. Requires a live admin session and
 * its CSRF token, so the code alone is useless to anyone else.
 */
export const adminVerifyCode = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ credential: z.string().max(200), code: z.string().max(12) }).parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const };
    const { isAdminSessionWithCsrf } = await import("./admin-session.server");
    const { verifyTotpServer } = await import("./totp.server");
    const [token = "", csrf = ""] = data.credential.split(".");
    if (!token || !csrf || !isAdminSessionWithCsrf(token, csrf)) return { ok: false as const };
    return { ok: await verifyTotpServer(data.code) };
  });

/**
 * Security section unlock, one step at a time:
 * 1 = security password, 2 = Google Authenticator code, 3 = second password,
 * 4 = third password. Every step needs the live admin session.
 */
export const adminSecurityStep = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        credential: z.string().max(200),
        step: z.number().int().min(1).max(4),
        value: z.string().max(200),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const };
    const { isAdminSessionWithCsrf } = await import("./admin-session.server");
    const [token = "", csrf = ""] = data.credential.split(".");
    if (!token || !csrf || !isAdminSessionWithCsrf(token, csrf)) return { ok: false as const };

    if (data.step === 2) {
      const { verifyTotpServer } = await import("./totp.server");
      return { ok: await verifyTotpServer(data.value) };
    }

    const envName =
      data.step === 1
        ? "ADMIN_SECURITY_PASSWORD_1"
        : data.step === 3
          ? "ADMIN_SECURITY_PASSWORD_2"
          : "ADMIN_SECURITY_PASSWORD_3";
    const expected = process.env[envName] ?? "";
    return { ok: Boolean(expected) && safeEqual(data.value, expected) };
  });

/** Device list for the Security section. */
export const adminListDevices = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ credential: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return [];
    const { isAdminSessionWithCsrf } = await import("./admin-session.server");
    const [token = "", csrf = ""] = data.credential.split(".");
    if (!token || !csrf || !isAdminSessionWithCsrf(token, csrf)) return [];
    const { listDevices } = await import("./admin-device.server");
    return await listDevices();
  });

/** Lock or unlock one phone/PC. */
export const adminSetDeviceLock = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        credential: z.string().max(200),
        deviceId: z.string().max(80),
        locked: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const };
    const { isAdminSessionWithCsrf } = await import("./admin-session.server");
    const [token = "", csrf = ""] = data.credential.split(".");
    if (!token || !csrf || !isAdminSessionWithCsrf(token, csrf)) return { ok: false as const };
    const { setDeviceLock } = await import("./admin-device.server");
    await setDeviceLock(data.deviceId, data.locked);
    return { ok: true as const };
  });

/** Ends the admin session server-side. */
export const adminSignOut = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ credential: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { dropAdminSession } = await import("./admin-session.server");
    const [token = ""] = data.credential.split(".");
    if (token) dropAdminSession(token);
    return { ok: true as const };
  });

/**
 * Panel login with server-verified credentials, independent of member sign-in. Empty username = main admin password (full access); otherwise an
 * extra admin created in Admin Manager, limited to its permissions.
 */
export const adminUnlock = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ password: z.string().max(200), username: z.string().max(60).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    if (!(await sameOrigin())) return { ok: false as const };
    const { createAdminSession, adminLoginThrottled, noteFailedAdminLogin } = await import("./admin-session.server");
    if (adminLoginThrottled()) return { ok: false as const };
    const username = (data.username ?? "").trim();
    if (!username) {
      const { checkAdminPassword } = await import("./admin-pass.server");
      if (!(await checkAdminPassword(data.password))) {
        noteFailedAdminLogin();
        return { ok: false as const };
      }
      return { ok: true as const, ...createAdminSession("") };
    }
    const { findAdminUser, verifyPassword } = await import("./admin-users.server");
    const user = await findAdminUser(username);
    if (!user || !user.active || !(await verifyPassword(data.password, user.password_hash))) {
      noteFailedAdminLogin();
      return { ok: false as const };
    }
    return { ok: true as const, ...createAdminSession("", user.id) };
  });
