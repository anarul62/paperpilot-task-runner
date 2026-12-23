import { describe, expect, it } from "vitest";
import { rewardCsvRow } from "./reward-admin.server";

describe("reward transaction export", () => {
  it("exports the real balance fields in order", () => {
    expect(rewardCsvRow(["RWD-1", "10025", 500, 50, 550])).toBe("RWD-1,10025,500,50,550\r\n");
  });
  it("escapes quoted names and prevents spreadsheet formulas", () => {
    expect(rewardCsvRow(["Member, \"A\"", "=1+1"])).toBe("\"Member, \"\"A\"\"\",'=1+1\r\n");
  });
});
