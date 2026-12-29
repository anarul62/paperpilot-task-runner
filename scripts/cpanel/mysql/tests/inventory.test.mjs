import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditCloudDependencies } from "../inventory.mjs";

test("blocks a standalone release when application modules still require Cloud", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rdx-import-audit-"));
  try {
    await mkdir(join(directory, "src"));
    const module = join(directory, "src", "account.ts");
    await writeFile(module, 'import { supabase } from "@/integrations/supabase/client";');
    const blocked = await auditCloudDependencies(directory);
    assert.equal(blocked.standaloneReady, false);
    assert.equal(blocked.remainingModules, 1);
    await writeFile(module, 'import { account } from "./mysql-account.functions";');
    assert.equal((await auditCloudDependencies(directory)).standaloneReady, true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});