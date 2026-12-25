import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { astroAmount, astroCallbackSign, astroCallbackSignValid, astroCreatePayin, astroPayinBody, astroReason } from "./astropay.server";
import { astroDepositsReady } from "./provider-readiness";

const md5 = (text: string) => createHash("md5").update(text).digest("hex").toUpperCase();

describe("AstroPay callback sign", () => {
  it("matches the PHP scheme: sorted non-empty fields + secret, MD5 upper", async () => {
    const data = { orderId: "AP123", amount: "500", commission: "", status: "10", utr: "U9", sign: "x" };
    expect(await astroCallbackSign(data, "S")).toBe(md5("amount=500&orderId=AP123&status=10&utr=U9&secret=S"));
  });
  it("accepts the documented deposit callback only with the right sign, ignoring remark", async () => {
    const payload = { orderId: "ORD-1", amount: "500.0000", commission: "35.0000", status: "10", utr: "437558231943", remark: "x" };
    const sign = md5("amount=500.0000&commission=35.0000&orderId=ORD-1&status=10&utr=437558231943&secret=KEY");
    expect(await astroCallbackSignValid({ ...payload, sign }, "KEY")).toBe(true);
    expect(await astroCallbackSignValid({ ...payload, sign: sign.toLowerCase() }, "KEY")).toBe(true);
    expect(await astroCallbackSignValid({ ...payload, amount: "900.0000", sign }, "KEY")).toBe(false);
    expect(await astroCallbackSignValid({ ...payload, sign }, "OTHER")).toBe(false);
    expect(await astroCallbackSignValid(payload, "KEY")).toBe(false);
    expect(await astroCallbackSignValid({ ...payload, sign }, "")).toBe(false);
  });
});

describe("AstroPay create deposit order", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("formats the amount as a two-decimal string", () => {
    expect(astroAmount(500)).toBe("500.00");
    expect(astroAmount(99.5)).toBe("99.50");
  });
  it("builds only the documented fields, with channel null when not pinned", () => {
    expect(astroPayinBody({ orderId: "O1", amount: 500, callbackUrl: "https://site.example/api/public/astropay/notify", customerPhone: "01700000000" })).toEqual({
      orderId: "O1",
      amount: "500.00",
      callbackUrl: "https://site.example/api/public/astropay/notify",
      name: "Customer",
      phone: "01700000000",
      email: "customer@example.com",
      channel: null,
    });
  });
  it("posts the keys to /v1/payins/create and returns pay_url and order_id", async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify({ code: 1000, data: { pay_url: "https://checkout.example/t", order_id: "O1" }, msg: "success" })));
    vi.stubGlobal("fetch", fetchMock);
    const created = await astroCreatePayin({ merchantKey: "MK", secretKey: "SK" }, { orderId: "O1", amount: 500, callbackUrl: "https://site.example/cb", channel: "BKASH", customerPhone: "017" });
    expect(created).toMatchObject({ ok: true, payUrl: "https://checkout.example/t", providerOrderId: "O1" });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://api.gpay.one/v1/payins/create");
    const body = init?.body;
    expect(JSON.parse(typeof body === "string" ? body : "{}")).toEqual({ merchantKey: "MK", secretKey: "SK", orderId: "O1", amount: "500.00", callbackUrl: "https://site.example/cb", name: "Customer", phone: "017", email: "customer@example.com", channel: "BKASH" });
  });
  it("reports the gateway's own minimum amount", () => {
    expect(astroReason(400, "Deposit amount must not be lower than: 100")).toBe("ডিপোজিট পরিমাণ কমপক্ষে ৳100 হতে হবে");
  });
});

describe("AstroPay readiness", () => {
  it("is live only with the gateway on and both keys saved", () => {
    expect(astroDepositsReady({ gateway_enabled: true, astro_merchant_key: "MK", astro_secret_key: "SK" })).toBe(true);
    expect(astroDepositsReady({ gateway_enabled: false, astro_merchant_key: "MK", astro_secret_key: "SK" })).toBe(false);
    expect(astroDepositsReady({ gateway_enabled: true, astro_merchant_key: "MK", astro_secret_key: " " })).toBe(false);
    expect(astroDepositsReady({ gateway_enabled: true, astro_merchant_key: "", astro_secret_key: "SK" })).toBe(false);
  });
});
