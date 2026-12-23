import { describe, expect, it } from "vitest";
import { conversationReset, ownsSupportImagePath, supportImagePath, supportImageProblem } from "./support-tickets";

const ID = "3f2c1a9e-8b7d-4c6e-9f10-1a2b3c4d5e6f";

describe("support image rules", () => {
  it("accepts JPG, PNG and WEBP up to 5 MB and refuses everything else", () => {
    expect(supportImageProblem("image/jpeg", 1000)).toBeNull();
    expect(supportImageProblem("image/png", 5 * 1024 * 1024)).toBeNull();
    expect(supportImageProblem("image/webp", 10)).toBeNull();
    expect(supportImageProblem("image/png", 5 * 1024 * 1024 + 1)).toBe("size");
    expect(supportImageProblem("application/pdf", 10)).toBe("type");
    expect(supportImageProblem("image/svg+xml", 10)).toBe("type");
    expect(supportImageProblem("image/png", 0)).toBe("empty");
  });

  it("lets a member attach only images from their own folder", () => {
    const path = supportImagePath({ uid: "100234" }, ID, "image/png");
    expect(ownsSupportImagePath({ uid: "100234" }, path)).toBe(true);
    expect(ownsSupportImagePath({ uid: "999" }, path)).toBe(false);
    expect(ownsSupportImagePath("admin", path)).toBe(false);
    expect(ownsSupportImagePath({ uid: "100234" }, `u/100234/../admin/${ID}.png`)).toBe(false);
  });
});

describe("member chat after a ticket closes", () => {
  it("clears the old conversation when the ticket is closed or replaced", () => {
    expect(conversationReset("t1", null)).toBe(true);
    expect(conversationReset("t1", "t2")).toBe(true);
  });
  it("keeps the conversation while the same ticket stays active", () => {
    expect(conversationReset("t1", "t1")).toBe(false);
    expect(conversationReset("", "t1")).toBe(false);
    expect(conversationReset("", null)).toBe(false);
  });
});
