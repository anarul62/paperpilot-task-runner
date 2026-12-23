import { describe, expect, it } from "vitest";
import { countdownParts, millisecondsUntilLocalMidnight } from "./reward-countdown";
import { maskRewardWinner } from "./rewards";

describe("daily reward countdown", () => {
  it("counts down to the next local midnight", () => {
    const now = new Date(2026, 11, 23, 3, 52, 57);
    const remaining = millisecondsUntilLocalMidnight(now);
    expect(countdownParts(remaining)).toEqual(["20", "07", "03"]);
  });

  it("starts a full day at midnight", () => {
    const now = new Date(2026, 11, 23, 0, 0, 0);
    expect(countdownParts(millisecondsUntilLocalMidnight(now))).toEqual(["24", "00", "00"]);
  });
});

describe("winner privacy", () => {
  it("shows only the first two and last digit of a mobile number", () => {
    expect(maskRewardWinner("9986345316")).toBe("99*******6");
  });
});
