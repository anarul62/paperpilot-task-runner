import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CloudAuthForm } from "./CloudAuthForm";

const calls = vi.hoisted(() => ({
  register: vi.fn(), login: vi.fn(), restore: vi.fn(), navigate: vi.fn(), referral: vi.fn(), otp: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => calls.navigate, Link: () => null }));
vi.mock("@/lib/user-data", () => ({
  registerAccountRemote: calls.register, loginAccountRemote: calls.login,
  restoreSessionFromDb: calls.restore, rememberRefFromUrl: vi.fn(),
}));
vi.mock("@/lib/agents.functions", () => ({ linkReferral: calls.referral }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithOtp: calls.otp, verifyOtp: calls.otp } } }));
vi.mock("./GoogleAuthButton", () => ({ GoogleAuthButton: () => null }));

function fillCredentials() {
  fireEvent.change(screen.getByLabelText("মোবাইল নম্বর"), { target: { value: "9986345316" } });
  fireEvent.change(screen.getByLabelText("পাসওয়ার্ড"), { target: { value: "1234567Mm" } });
}

describe("OTP-free mobile registration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    calls.register.mockResolvedValue({ ok: true, needsVerification: false });
    calls.login.mockResolvedValue({ ok: true });
    calls.restore.mockResolvedValue({ uid: "own-account" });
    calls.navigate.mockResolvedValue(undefined);
    calls.referral.mockResolvedValue({ ok: true, linked: false });
  });

  it("opens the account without asking for an OTP or requiring a referral", async () => {
    render(<CloudAuthForm register />);
    fillCredentials();
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "1234567Mm" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalledWith({ to: "/home" }));
    expect(calls.register).toHaveBeenCalledWith("+9986345316", "1234567Mm");
    expect(calls.otp).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem("promotion_message_requested")).toBe("1");
    expect(calls.referral).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("SMS যাচাই কোড")).not.toBeInTheDocument();
  });

  it("does not block registration when a referral is unrecognized", async () => {
    render(<CloudAuthForm register />);
    fillCredentials();
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "1234567Mm" } });
    fireEvent.change(screen.getByLabelText("রেফার কোড (ঐচ্ছিক)"), { target: { value: "unknown" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalledWith({ to: "/home" }));
    expect(calls.referral).toHaveBeenCalledWith({ data: { ref: "unknown" } });
    expect(calls.otp).not.toHaveBeenCalled();
  });

  it("uses number and password for subsequent login without an OTP", async () => {
    render(<CloudAuthForm />);
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: "লগইন" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalledWith({ to: "/home" }));
    expect(calls.login).toHaveBeenCalledWith("+9986345316", "1234567Mm");
    expect(window.sessionStorage.getItem("promotion_message_requested")).toBe("1");
    expect(calls.otp).not.toHaveBeenCalled();
  });

  it("accepts any password of six or more characters and only rejects shorter ones", async () => {
    render(<CloudAuthForm register />);
    fireEvent.change(screen.getByLabelText("মোবাইল নম্বর"), { target: { value: "9986345316" } });
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড"), { target: { value: "12345" } });
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    expect(screen.getByRole("status")).toHaveTextContent("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
    expect(calls.register).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড"), { target: { value: "123456" } });
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalledWith({ to: "/home" }));
    expect(calls.register).toHaveBeenCalledWith("+9986345316", "123456");
  });

  it("explains a rejected weak password, clears the stale error, and allows retry without SMS", async () => {
    calls.register.mockResolvedValueOnce({ ok: false, error: "Password is known to be weak and easy to guess, please choose a different one." });
    render(<CloudAuthForm register />);
    fillCredentials();
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "1234567Mm" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("অনিরাপদ বা সহজে অনুমানযোগ্য"));
    expect(screen.getByRole("status")).not.toHaveTextContent("অক্ষরের হতে হবে");
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড"), { target: { value: "Unique-River!492" } });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("পাসওয়ার্ড নিশ্চিত করুন"), { target: { value: "Unique-River!492" } });
    fireEvent.click(screen.getByRole("button", { name: "রেজিস্ট্রেশন" }));
    await waitFor(() => expect(calls.navigate).toHaveBeenCalledWith({ to: "/home" }));
    expect(calls.register).toHaveBeenLastCalledWith("+9986345316", "Unique-River!492");
    expect(calls.otp).not.toHaveBeenCalled();
  });
});