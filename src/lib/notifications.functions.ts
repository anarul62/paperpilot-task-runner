import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const sendMemberNotification = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        uid: z.string().trim().min(1).max(40),
        title: z.string().trim().max(120).default(""),
        body: z.string().trim().min(1).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { insertNotification } = await import("./notifications.server");
    assertAdmin(data.password);
    return insertNotification({ uid: data.uid, title: data.title, body: data.body });
  });

export const listMemberNotifications = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z.object({ uid: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { fetchNotifications } = await import("./notifications.server");
    return fetchNotifications(data.uid);
  });

export const listNotificationsForAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), uid: z.string().trim().min(1).max(40) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { fetchNotifications } = await import("./notifications.server");
    assertAdmin(data.password);
    return fetchNotifications(data.uid);
  });

export const removeMemberNotification = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { deleteNotification } = await import("./notifications.server");
    assertAdmin(data.password);
    return deleteNotification(data.id);
  });
