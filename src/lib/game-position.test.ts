import { describe, expect, it } from "vitest";
import { startSlotFor } from "./game-position";

describe("startSlotFor", () => {
  it("puts a new batch before every existing game when First is chosen", () => {
    // existing 0..152, uploading 10 games -> -10..-1
    expect(startSlotFor("first", 1, 10, { min: 0, max: 152 })).toBe(-10);
  });

  it("puts a new batch after every existing game when Last is chosen", () => {
    expect(startSlotFor("last", 1, 10, { min: 0, max: 152 })).toBe(153);
  });

  it("uses the typed slot number when Slot is chosen", () => {
    expect(startSlotFor("slot", 7, 10, { min: 0, max: 152 })).toBe(7);
  });
});
