import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EnglishLanguage } from "@/test/EnglishLanguage";
import { paySettingsSchema } from "@/lib/pay-settings-schema";

const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), orders: vi.fn() }));
vi.mock("@/lib/lgpay.functions", () => ({
  getPaySettings: calls.load,
  savePaySettings: calls.save,
  listPayOrders: calls.orders,
  testPayGateway: vi.fn(),
  testPayinCallbackFn: vi.fn(),
}));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel-session" }));
import { AdminPayment } from "./AdminPayment";

let stored: Record<string, unknown>;
beforeEach(() => {
  vi.clearAllMocks();
  stored = {
    provider: "lgpay", gateway_enabled: false, normal_enabled: false,
    manual_enabled: false, manual_bkash_enabled: false, manual_nagad_enabled: false,
    manual_bkash_random: false, manual_nagad_random: false,
    order_nagad: 0, order_bkash: 0, order_sm_nagad: 0, order_sm_bkash: 0,
    ...Object.fromEntries([
      "api_url", "app_id", "secret_key", "merchant_name", "trade_bkash", "trade_nagad", "trade_inrupi",
      "manual_bkash_number", "manual_nagad_number", "manual_bkash_pool", "manual_nagad_pool",
      "lg_api_url", "lg_app_id", "lg_secret_key", "lg_trade_bkash", "lg_trade_nagad",
      "astro_api_url", "astro_merchant_key", "astro_secret_key",
    ].map((key) => [key, ""])),
  };
  calls.load.mockImplementation(() => Promise.resolve({ ...stored }));
  calls.orders.mockResolvedValue([]);
  calls.save.mockImplementation(({ data }: { data: unknown }) => {
    const { password, ...patch } = paySettingsSchema.parse(data);
    expect(password).toBe("test-panel-session");
    stored = { ...stored, ...patch };
    return Promise.resolve({ ...stored });
  });
});
afterEach(cleanup);
const mount = () => render(<AdminPayment />, { wrapper: EnglishLanguage });

it("saves AstroPay keys, selection and activation with zero positions and retains them on reopening", async () => {
  mount();
  fireEvent.click(await screen.findByRole("button", { name: /^AstroPay$/ }));
  fireEvent.change(screen.getByLabelText("Merchant Key"), { target: { value: "test-merchant" } });
  fireEvent.change(screen.getByLabelText("Secret Key", { exact: true }), { target: { value: "test-secret" } });
  fireEvent.click(screen.getByRole("button", { name: "Save AstroPay Settings" }));
  await waitFor(() => expect(stored["astro_secret_key"]).toBe("test-secret"));
  fireEvent.change(screen.getByLabelText("Default Gateway"), { target: { value: "astropay" } });
  await waitFor(() => expect(stored["provider"]).toBe("astropay"));
  fireEvent.click(screen.getByLabelText("Gateway Active"));
  await waitFor(() => expect(stored["gateway_enabled"]).toBe(true));
  cleanup(); mount();
  fireEvent.click(await screen.findByRole("button", { name: /^AstroPay$/ }));
  expect(screen.getByLabelText("Merchant Key")).toHaveValue("test-merchant");
  expect(screen.getByLabelText("Secret Key", { exact: true })).toHaveValue("test-secret");
  expect(screen.getByLabelText("Gateway Active")).toBeChecked();
  expect(screen.getByLabelText("Default Gateway")).toHaveValue("astropay");
});