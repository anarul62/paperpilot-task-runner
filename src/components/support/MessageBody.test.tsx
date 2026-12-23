import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/lib/i18n/context";
import { MessageBody } from "./MessageBody";

afterEach(() => { cleanup(); localStorage.clear(); });

describe("support message contents", () => {
  it("keeps sent text, IDs and URLs unchanged in the Bengali interface", () => {
    const text = "Received ORD-2024-000123 https://example.com/payment";
    render(<LanguageProvider><MessageBody text={text} /></LanguageProvider>);
    expect(screen.getByRole("paragraph").textContent).toBe(text);
    expect(screen.getByRole("button", { name: "Copy ORD-2024-000123" }).textContent).toBe("ORD-2024-000123");
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://example.com/payment");
  });
});
