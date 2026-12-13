import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { categoryKeySchema, customCategorySchema, parseCustomCategories } from "./game-center";

const categorySchema = categoryKeySchema;
const positionSchema = z.enum(["first", "last", "slot"]).default("slot");
const sortSchema = z.number().int().min(-1_000_000).max(1_000_000);

export const listSiteGames = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchGames } = await import("./site.server");
  return fetchGames();
});

export const getSiteConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchConfig } = await import("./site.server");
  return fetchConfig();
});

export const addSiteGame = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        name: z.string().min(1).max(80),
        image_url: z.string().min(4).max(3_000_000),
        category: categorySchema,
        hot: z.boolean().default(false),
        locked: z.boolean().default(false),
        launch_url: z.string().max(400).default(""),
        game_id: z.string().max(80).default(""),
        vendor_code: z.string().max(40).default(""),
        sort_order: sortSchema.default(0),
        position: positionSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { insertGame, fetchSortBounds } = await import("./site.server");
    const { startSlotFor } = await import("./game-position");
    const { password, position, ...game } = data;
    assertAdmin(password);
    const bounds = position === "slot" ? null : await fetchSortBounds();
    return insertGame({ ...game, sort_order: startSlotFor(position, game.sort_order, 1, bounds) });
  });

export const addSiteGamesFromCode = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        code: z.string().min(2).max(5_000_000),
        category: categorySchema.default("hot"),
        locked: z.boolean().default(false),
        startSlot: sortSchema.default(0),
        position: positionSchema,
        vendor: z.string().trim().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { insertGames, fetchSortBounds } = await import("./site.server");
    const { parseGameCode } = await import("./game-code");
    const { startSlotFor } = await import("./game-position");
    assertAdmin(data.password);
    const parsed = parseGameCode(data.code);
    const bounds = data.position === "slot" ? null : await fetchSortBounds();
    const start = startSlotFor(data.position, data.startSlot, parsed.length, bounds);
    return insertGames(
      parsed.map((g, i) => ({
        name: g.name,
        image_url: g.image,
        category: data.category,
        hot: false,
        locked: data.locked,
        sort_order: start + i,
        game_id: g.gameId,
        vendor_code: data.vendor ? data.vendor.toLowerCase() : g.vendorCode,
      })),
    );
  });

export const setSiteGameLock = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), id: z.string().min(4).max(60), locked: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { setGameLock } = await import("./site.server");
    assertAdmin(data.password);
    return setGameLock(data.id, data.locked);
  });

export const setSiteGameLaunchUrl = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        id: z.string().min(4).max(60),
        url: z.string().max(400),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { setGameLaunchUrl } = await import("./site.server");
    assertAdmin(data.password);
    const url = data.url.trim();
    if (url && !/^https?:\/\//i.test(url)) throw new Error("সঠিক লিংক দিন");
    return setGameLaunchUrl(data.id, url);
  });

export const deleteSiteGame = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), id: z.string().min(4).max(60) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { removeGame } = await import("./site.server");
    assertAdmin(data.password);
    return removeGame(data.id);
  });

export const deleteAllSiteGames = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        confirm: z.string().max(200),
        category: categorySchema.optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { checkAdminPassword } = await import("./admin-pass.server");
    const { removeAllGames } = await import("./site.server");
    assertAdmin(data.password);
    if (!(await checkAdminPassword(data.confirm))) throw new Error("ভুল Admin password");
    return removeAllGames(data.category);
  });

export const saveApkLink = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        apk_url: z.string().max(600),
        apk_version: z.string().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { saveConfig } = await import("./site.server");
    assertAdmin(data.password);
    return saveConfig({ apk_url: data.apk_url, apk_version: data.apk_version });
  });

export const uploadApkFile = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        base64: z.string().min(16),
        version: z.string().max(40).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { storeApk } = await import("./site.server");
    assertAdmin(data.password);
    return storeApk(data.base64, data.version);
  });

export const updateSiteGame = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        id: z.string().min(4).max(60),
        name: z.string().min(1).max(80),
        image_url: z.string().min(4).max(3_000_000),
        category: categorySchema,
        hot: z.boolean().default(false),
        sort_order: sortSchema.default(0),
        game_id: z.string().max(80).optional(),
        vendor_code: z.string().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { updateGame } = await import("./site.server");
    const { password, id, ...patch } = data;
    assertAdmin(password);
    return updateGame(id, patch);
  });

/** Auto withdrawal-block settings live in the database so they stay on until turned off. */
export const getBlockSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchConfig } = await import("./site.server");
  const cfg = await fetchConfig();
  return {
    blockEnabled: cfg.blockEnabled,
    blockAmount: cfg.blockAmount,
    blockMessage: cfg.blockMessage,
  };
});

export const saveBlockSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        blockEnabled: z.boolean().optional(),
        blockAmount: z.number().min(0).max(100000000).optional(),
        blockMessage: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { saveConfig } = await import("./site.server");
    assertAdmin(data.password);
    const cfg = await saveConfig({
      ...(data.blockEnabled !== undefined ? { block_enabled: data.blockEnabled } : {}),
      ...(data.blockAmount !== undefined ? { block_amount: data.blockAmount } : {}),
      ...(data.blockMessage !== undefined ? { block_message: data.blockMessage } : {}),
    });
    return {
      blockEnabled: cfg.blockEnabled,
      blockAmount: cfg.blockAmount,
      blockMessage: cfg.blockMessage,
    };
  });

export const listGameCategories = createServerFn({ method: "GET" }).handler(async () => {
  const { readGameCategoriesRaw } = await import("./branding.server");
  return parseCustomCategories(await readGameCategoriesRaw().catch(() => ""));
});

export const saveGameCategories = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), categories: z.array(customCategorySchema).max(50) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { saveGameCategoriesRaw } = await import("./branding.server");
    await saveGameCategoriesRaw(JSON.stringify(parseCustomCategories(JSON.stringify(data.categories))));
    return { ok: true as const };
  });
