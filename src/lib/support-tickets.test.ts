import { describe, expect, it } from "vitest";
import { conversationReset, ownsSupportImagePath, supportImagePath, supportImageProblem, supportImageHeaderType } from "./support-tickets";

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

describe("uploaded image signatures", () => {
  it("recognises the supported image file signatures", () => {
    expect(supportImageHeaderType(new Uint8Array([255, 216, 255]))).toBe("image/jpeg");
    expect(supportImageHeaderType(new Uint8Array([137,80,78,71,13,10,26,10]))).toBe("image/png");
    expect(supportImageHeaderType(new Uint8Array([82,73,70,70,0,0,0,0,87,69,66,80]))).toBe("image/webp");
  });
  it("rejects executable text masquerading as an image or an empty file", () => {
    expect(supportImageHeaderType(new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
    expect(supportImageHeaderType(new Uint8Array())).toBeNull();
  });
});
