import { describe, expect, it, vi } from "vitest";
import { listExtraRewardTaskRows, rewardCsvRow } from "./reward-admin.server";

const mockFrom = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mockFrom } }));

describe("reward transaction export", () => {
  it("exports the real balance fields in order", () => {
    expect(rewardCsvRow(["RWD-1", "10025", 500, 50, 550])).toBe("RWD-1,10025,500,50,550\r\n");
  });
  it("escapes quoted names and prevents spreadsheet formulas", () => {
    expect(rewardCsvRow(["Member, \"A\"", "=1+1"])).toBe("\"Member, \"\"A\"\"\",'=1+1\r\n");
  });
});

describe("extra task pagination", () => {
  it("loads later task pages instead of silently stopping at 200 assignments", async () => {
    const range = vi.fn().mockResolvedValue({ data: [], error: null });
    const order = vi.fn();
    order.mockReturnValue({ order, range });
    mockFrom.mockReturnValueOnce({ select: vi.fn().mockReturnValue({ is: vi.fn().mockResolvedValue({ count: 250, error: null }) }) })
      .mockReturnValueOnce({ select: vi.fn().mockReturnValue({ is: vi.fn().mockReturnValue({ order }) }) });
    const page = await listExtraRewardTaskRows(11);
    expect(range).toHaveBeenCalledWith(200, 219);
    expect(page.total).toBe(250);
  });
});
