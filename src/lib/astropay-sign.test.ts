import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { astroCallbackSign } from "./astropay.server";

describe("AstroPay callback sign", () => {
  it("matches the PHP scheme: sorted non-empty fields + secret, MD5 upper", async () => {
    const data = { orderId: "AP123", amount: "500", commission: "", status: "10", utr: "U9", sign: "x" };
    const expected = createHash("md5")
      .update("amount=500&orderId=AP123&status=10&utr=U9&secret=S")
      .digest("hex")
      .toUpperCase();
    expect(await astroCallbackSign(data, "S")).toBe(expected);
  });
});
