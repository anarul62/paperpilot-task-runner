import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SupportButton } from "./SupportButton";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => <a href={to} {...props}>{children}</a> }));

afterEach(cleanup);
it("dismisses only the floating support shortcut", () => {
  render(<SupportButton />);
  expect(screen.getByRole("link", { name: "কাস্টমার সাপোর্ট" })).toHaveAttribute("href", "/support");
  fireEvent.click(screen.getByRole("button", { name: "কাস্টমার সাপোর্ট বন্ধ করুন" }));
  expect(screen.queryByRole("link", { name: "কাস্টমার সাপোর্ট" })).not.toBeInTheDocument();
});
