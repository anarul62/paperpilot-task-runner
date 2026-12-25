import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageContext, LanguageProvider, useLanguage } from "@/lib/i18n/context";
import { extraRewardTaskSchema } from "@/lib/reward-extra-tasks";
const calls = vi.hoisted(() => ({ save: vi.fn(), remove: vi.fn(), methods: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel" }));
vi.mock("@/lib/reward-admin.functions", () => ({ saveExtraRewardTask: calls.save, deleteExtraRewardTask: calls.remove }));
vi.mock("@/lib/payment-types.functions", () => ({ getPaymentTypesPublic: calls.methods }));
import { AdminExtraRewardTasks } from "./AdminExtraRewardTasks";
const task = { ...extraRewardTaskSchema.parse({ id: "00000000-0000-4000-8000-000000000010", user_id: "00000000-0000-4000-8000-000000000011", reward_type: "egg", task_type: "free", target_value: 1, reward_amount: 10, referral_requirement: "signup", referral_min_deposit: 0, title: "Gift", instructions: "", enabled: true, expires_at: null, created_at: "2026-12-25T00:00:00Z", updated_at: "2026-12-25T00:00:00Z" }), user_uid: "1000029", username: "Member" };
function mount() { render(<LanguageContext.Provider value={{ language: "en", setLanguage: () => {}, currency: "৳", available: ["en", "bn"] }}><QueryClientProvider client={new QueryClient()}><AdminExtraRewardTasks tasks={[task]} total={1} page={1} onPage={() => {}} /></QueryClientProvider></LanguageContext.Provider>); }
function LanguageControls() {
  const { setLanguage } = useLanguage();
  return <><button onClick={() => setLanguage("en")}>Select EN</button><button onClick={() => setLanguage("bn")}>Select BN</button><button onClick={() => setLanguage("ur")}>Select UR</button></>;
}
beforeEach(() => { vi.clearAllMocks(); calls.methods.mockResolvedValue([]); calls.save.mockResolvedValue(task); calls.remove.mockResolvedValue({ deleted: true }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });
describe("extra gift administrator actions", () => {
  it("changes the administrator form and gift list together while keeping the member UID and amounts", () => {
    render(<LanguageProvider><LanguageControls /><QueryClientProvider client={new QueryClient()}><AdminExtraRewardTasks tasks={[task]} total={1} page={1} onPage={() => {}} /></QueryClientProvider></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Select EN" }));
    expect(screen.getByRole("heading", { name: "Assigned Extra Tasks" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Prepare another gift" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Select BN" }));
    expect(screen.getByRole("heading", { name: "পাঠানো অতিরিক্ত কাজ" })).toBeVisible();
    expect(screen.getByRole("button", { name: "আরেকটি উপহার তৈরি করুন" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Select UR" }));
    expect(screen.getByRole("heading", { name: "تفویض کردہ اضافی ٹاسکس" })).toBeVisible();
    expect(screen.getByRole("button", { name: "ایک اور تحفہ تیار کریں" })).toBeVisible();
    expect(screen.getByText("1000029", { exact: true })).toBeVisible();
    expect(screen.getByRole("spinbutton", { name: "مکمل ہونے پر ممبر کو ملے گا (৳)" })).toHaveValue(10);
  });
  it("prepares repeated sends without the claimed gift ID, while Edit keeps it", async () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Prepare another gift" }));
    fireEvent.click(screen.getByRole("button", { name: "Send Free gift" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
    expect(calls.save.mock.calls[0]?.[0].data.task.id).toBeUndefined();
    await waitFor(() => expect(screen.getByRole("button", { name: "Send Free gift" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Send Free gift" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(2));
    expect(calls.save.mock.calls[1]?.[0].data.task.id).toBeUndefined();
    await waitFor(() => expect(screen.getByRole("button", { name: "Send Free gift" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(3));
    expect(calls.save.mock.calls[2]?.[0].data.task.id).toBe(task.id);
  });
  it("Delete needs confirmation and targets just the selected gift", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(calls.remove).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(calls.remove).toHaveBeenCalledTimes(1));
    expect(calls.remove.mock.calls[0]?.[0].data.taskId).toBe(task.id);
  });
});
