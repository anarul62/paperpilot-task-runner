import { beforeEach, describe, expect, it, vi } from "vitest";
const lookup = vi.hoisted(() => vi.fn());
vi.mock("./admin-users.server", () => ({ getAdminUserById: lookup }));
import { assertPromotionPermission } from "./promotion-message.server";
beforeEach(() => vi.clearAllMocks());
describe("promotion website permissions after signed panel verification", () => {
  it("accepts an active administrator with website permission", async () => { lookup.mockResolvedValue({ active: true, permissions: ["website"] }); await expect(assertPromotionPermission("admin")).resolves.toBeUndefined(); });
  it("rejects administrators without website permission", async () => { lookup.mockResolvedValue({ active: true, permissions: ["rewards"] }); await expect(assertPromotionPermission("admin")).rejects.toThrow("Unauthorized"); });
  it("rejects inactive administrators", async () => { lookup.mockResolvedValue({ active: false, permissions: ["website"] }); await expect(assertPromotionPermission("admin")).rejects.toThrow("Unauthorized"); });
});
