import { requireMigrationAdmin, requireMigrationUser } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getGameLaunchUrl = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone: z.string().min(4).max(320),
        gameId: z.string().max(40).default(""),
        origin: z.string().url().max(300),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { buildLaunchUrl } = await import("./game-launch.server");
    return buildLaunchUrl({ ...data, phone: context.account.phone, userId: context.userId });
  });

export const saveGameLaunchUrl = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        url: z
          .string()
          .max(400)
          .transform((v) => v.trim())
          // allow clearing, and accept links pasted without http(s)://
          .transform((v) => (v === "" || /^https?:\/\//i.test(v) ? v : `https://${v}`))
          .refine((v) => v === "" || z.string().url().safeParse(v).success, {
            message: "সঠিক লিংক দিন (যেমন https://example.com)",
          }),
      })
      .parse(d),
  )

  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    assertAdmin(data.password);
    const { error } = await supabaseAdmin
      .from("site_config")
      .update({ game_launch_url: data.url, updated_at: new Date().toISOString() })
      .eq("id", "default");
    if (error) throw new Error(error.message);
    return { ok: true as const, url: data.url };
  });

export const getGameLaunchSetting = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_config")
    .select("game_launch_url")
    .eq("id", "default")
    .maybeSingle();
  return { url: data?.game_launch_url ?? "" };
});

/** Resolves a personal game URL (/game/<slug>) to the provider launch link. */
export const getGameLaunchBySlug = createServerFn({ method: "POST" })
  .middleware([requireMigrationUser])
  .inputValidator((d: unknown) =>
    z
      .object({
        phone: z.string().min(4).max(320),
        slug: z.string().min(1).max(80),
        origin: z.string().url().max(300),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { fetchGames } = await import("./site.server");
    const { gameSlug, parseGameSlug } = await import("./game-slug");
    const { buildLaunchUrl } = await import("./game-launch.server");
    const rows = await fetchGames();
    const { name, tag } = parseGameSlug(data.slug);

    // 1) id tag survives renames, 2) then current name slug, 3) then game code.
    const game =
      (tag ? rows.find((r) => r.id.replace(/-/g, "").startsWith(tag)) : undefined) ??
      rows.find((r) => gameSlug(r.name) === name) ??
      rows.find((r) => gameSlug(r.name) === data.slug.toLowerCase()) ??
      rows.find((r) => (r.game_id || "").toLowerCase() === (tag || name)) ??
      undefined;
    if (!game) throw new Error("গেম পাওয়া যায়নি");
    const res = await buildLaunchUrl({
      phone: context.account.phone,
      userId: context.userId,
      game: { launch_url: game.launch_url, locked: game.locked },
      gameId: game.game_id ?? "",
      origin: data.origin,
    });
    return { ...res, name: game.name, locked: game.locked };
  });

