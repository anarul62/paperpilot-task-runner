import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EnglishLanguage } from "./EnglishLanguage";

const { restore } = vi.hoisted(() => ({ restore: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: () => React.JSX.Element }) => ({ options }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/components/home/BottomNav", () => ({ BottomNav: () => null }));
vi.mock("@/components/SupportButton", () => ({ SupportButton: () => null }));
vi.mock("@/lib/user-data", () => ({ restoreSessionFromDb: restore, getAvatar: () => "" }));
import { Route } from "@/routes/claim-offer";

function openPage() {
  const Page = Route.options.component;
  if (!Page) throw new Error("Missing claim page");
  render(<EnglishLanguage><Page /></EnglishLanguage>);
}

beforeEach(() => { restore.mockReset(); });
afterEach(cleanup);

describe("Claim Offer account balance", () => {
  it("loads the authenticated account balance rather than a fixed zero", async () => {
    restore.mockResolvedValue({ phone: "1000029", balance: 127.5 });
    openPage();
    await waitFor(() => expect(screen.getByTestId("claim-account-balance")).toHaveTextContent("৳ 127.50"));
    expect(screen.getByText("1000029")).toBeInTheDocument();
    expect(restore).toHaveBeenCalled();
  });

  it("refreshes the displayed balance when returning to the page", async () => {
    restore.mockResolvedValueOnce({ phone: "1000029", balance: 127.5 })
      .mockResolvedValueOnce({ phone: "1000029", balance: 157.5 });
    openPage();
    await waitFor(() => expect(screen.getByTestId("claim-account-balance")).toHaveTextContent("127.50"));
    fireEvent.focus(window);
    await waitFor(() => expect(screen.getByTestId("claim-account-balance")).toHaveTextContent("157.50"));
  });

  it("does not pretend a failed account load is a zero balance", async () => {
    restore.mockRejectedValue(new Error("Unable to load"));
    openPage();
    await waitFor(() => expect(restore).toHaveBeenCalled());
    expect(screen.getByTestId("claim-account-balance")).toHaveTextContent("৳ —");
  });
});