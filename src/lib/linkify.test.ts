import { describe, expect, it } from "vitest";
import { linkify, safeHref } from "./linkify";

const links = (text: string) => linkify(text).flatMap((p) => (p.type === "link" ? [p.href] : []));
const ids = (text: string) => linkify(text).flatMap((p) => (p.type === "id" ? [p.text] : []));

describe("chat links", () => {
  it("makes Telegram, LinkedIn, Facebook, Instagram, WhatsApp and website links clickable", () => {
    expect(links("join https://t.me/raxclub now")).toEqual(["https://t.me/raxclub"]);
    expect(links("t.me/raxclub")).toEqual(["https://t.me/raxclub"]);
    expect(links("https://www.linkedin.com/in/someone/")).toEqual(["https://www.linkedin.com/in/someone/"]);
    expect(links("facebook.com/page instagram.com/user wa.me/8801700000000")).toEqual([
      "https://facebook.com/page",
      "https://instagram.com/user",
      "https://wa.me/8801700000000",
    ]);
    expect(links("visit www.example.com.")).toEqual(["https://www.example.com/"]);
    expect(links("http://example.org/a?b=1")).toEqual(["http://example.org/a?b=1"]);
  });

  it("turns a Telegram username into a Telegram link", () => {
    expect(links("contact @rax_support")).toEqual(["https://t.me/rax_support"]);
  });

  it("never makes unsafe or invalid links clickable", () => {
    expect(links("javascript:alert(1)")).toEqual([]);
    expect(links("data:text/html,<script>1</script>")).toEqual([]);
    expect(links("https://user:pass@evil.example.com")).toEqual([]);
    expect(links("https://localhost/admin")).toEqual([]);
    expect(links("mail me at someone@example.com")).toEqual([]);
    expect(safeHref("ftp://example.com")).toBeNull();
  });

  it("keeps the whole message text intact", () => {
    const text = "Pay to https://t.me/raxclub, TXN 9C7A5B2K1X ok।";
    expect(linkify(text).map((p) => p.text).join("")).toBe(text);
  });

  it("marks transaction, order and reference IDs as copyable", () => {
    expect(ids("Transaction ID: 9C7A5B2K1X and order ORD-2024-000123")).toEqual(["9C7A5B2K1X", "ORD-2024-000123"]);
    expect(ids("hello everyone, password please")).toEqual([]);
  });
});
