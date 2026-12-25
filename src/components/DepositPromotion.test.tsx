import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { depositBonusSchema } from "@/lib/deposit-config";
import { DepositPromotion } from "./DepositPromotion";
afterEach(cleanup);
it("keeps disabled promotions unavailable and allows opting out", () => {
  const change = vi.fn();
  render(<DepositPromotion bonus={depositBonusSchema.parse({})} amount={1000} participate={false} onParticipate={change} />);
  expect(screen.getByRole("button", { name: "প্রচারে যোগ দেব" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "যোগ দেব না" }));
  expect(change).toHaveBeenCalledWith(false);
});
it("selects configured promotions and displays a quote rather than claiming a credit", () => {
  const change = vi.fn();
  render(<DepositPromotion bonus={depositBonusSchema.parse({ enabled: true, value: 10 })} amount={1000} participate={true} onParticipate={change} />);
  fireEvent.click(screen.getByRole("button", { name: "প্রচারে যোগ দেব" }));
  expect(change).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole("button", { name: "বিস্তারিত ›" }));
  expect(screen.getByRole("dialog", { name: "জমার বিস্তারিত" })).toBeInTheDocument();
  expect(screen.getByText("+৳ 100")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "বন্ধ করুন" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
