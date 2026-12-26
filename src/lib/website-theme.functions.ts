import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMigrationAdmin } from "./migration-access";
import { websiteThemeSchema } from "./website-theme";

export const getWebsiteTheme = createServerFn({ method: "GET" }).handler(async () => {
  const { readWebsiteTheme } = await import("./website-theme.server");
  return readWebsiteTheme();
});
export const saveWebsiteTheme = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin])
  .inputValidator((input: unknown) => z.object({ password: z.string(), theme: websiteThemeSchema, version: z.number().int().nonnegative() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertPromotionPermission } = await import("./promotion-message.server");
    await assertPromotionPermission(context.userId);
    const { writeWebsiteTheme } = await import("./website-theme.server");
    return writeWebsiteTheme(data.theme, data.version);
  });
