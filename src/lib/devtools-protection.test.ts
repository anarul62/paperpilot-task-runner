import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const script = readFileSync("public/protection.js", "utf8");

function setup({ host = "member.example", framed = false, touch = false, unlocked = false } = {}) {
  const handlers = new Map<string, (event: object) => void>();
  const replace = vi.fn();
  const window = {
    self: {}, top: {}, outerWidth: 1280, innerWidth: 1280,
    outerHeight: 1800, innerHeight: 1800,
    addEventListener: (name: string, handler: (event: object) => void) => handlers.set(name, handler),
  };
  if (!framed) window.top = window.self;
  runInNewContext(script, {
    window, location: { hostname: host, replace },
    navigator: { maxTouchPoints: touch ? 1 : 0 },
    document: {
      body: { getAttribute: () => unlocked ? "1" : null },
      addEventListener: (name: string, handler: (event: object) => void) => handlers.set(name, handler),
    },
    setInterval: (handler: (event: object) => void) => handlers.set("tick", handler),
  });
  return { handlers, replace, window };
}

describe("ZIP-style browser deterrent", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("skips development on %s", (host) => {
    expect(setup({ host }).handlers.size).toBe(0);
  });
  it("skips editor and embedded previews", () => {
    expect(setup({ framed: true }).handlers.size).toBe(0);
  });
  it.each([
    { key: "F12" }, { key: "I", ctrlKey: true, shiftKey: true },
    { key: "J", metaKey: true, altKey: true }, { key: "u", ctrlKey: true },
    { key: "s", metaKey: true },
  ])("blocks inspect/source shortcuts %j", (keys) => {
    const state = setup();
    const event = { ...keys, preventDefault: vi.fn(), stopPropagation: vi.fn() };
    state.handlers.get("keydown")?.(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(state.replace).toHaveBeenCalledWith("about:blank");
  });
  it("preserves normal typing and copy", () => {
    const state = setup();
    const event = { key: "c", ctrlKey: true, preventDefault: vi.fn() };
    state.handlers.get("keydown")?.(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(state.replace).not.toHaveBeenCalled();
  });
  it("blocks right-click without blanking the page", () => {
    const state = setup();
    const event = { preventDefault: vi.fn() };
    state.handlers.get("contextmenu")?.(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(state.replace).not.toHaveBeenCalled();
  });
  it("detects a docked desktop panel only once", () => {
    const state = setup();
    state.window.outerWidth += 201;
    state.handlers.get("resize")?.({});
    state.handlers.get("tick")?.({});
    expect(state.replace).toHaveBeenCalledOnce();
  });
  it("does not blank touch devices on size changes", () => {
    const state = setup({ touch: true });
    state.window.outerHeight += 500;
    state.handlers.get("resize")?.({});
    expect(state.replace).not.toHaveBeenCalled();
  });
  it("preserves the archive unlocked-page exception", () => {
    const state = setup({ unlocked: true });
    const event = { key: "F12", preventDefault: vi.fn() };
    state.handlers.get("keydown")?.(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(state.replace).not.toHaveBeenCalled();
  });
});