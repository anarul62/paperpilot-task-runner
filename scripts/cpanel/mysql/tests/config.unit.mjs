import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSupportedNode } from "../config.mjs";

test("supports the documented minimum Node runtime and newer versions", () => {
  for (const version of ["22.12.0", "22.24.0", "24.0.0"]) {
    assert.doesNotThrow(() => assertSupportedNode(version));
  }
});

test("rejects unsupported hosting versions with an actionable error", () => {
  for (const version of ["20.19.0", "22.0.0", "22.11.0", "invalid"]) {
    assert.throws(() => assertSupportedNode(version), /Select a newer runtime in cPanel/);
  }
});