import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/branding.functions", () => ({ uploadWebsiteImage: calls.upload }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel-only" }));
import { AuthBackgroundEditor } from "./AuthBackgroundEditor";
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.upload.mockResolvedValue({ url: "/api/public/branding/owned.webp" }); });
describe("shared authentication artwork controls", () => {
  it("uploads to existing website storage and keeps application behind Save Changes", async () => {
    const changed = vi.fn();
    render(<AuthBackgroundEditor value="" disabled={false} onChange={changed} />);
    const file = new File(["test-only-image"], "test.webp", { type: "image/webp" });
    fireEvent.change(screen.getByLabelText("Upload background image"), { target: { files: [file] } });
    await waitFor(() => expect(changed).toHaveBeenCalledWith("/api/public/branding/owned.webp"));
    expect(calls.upload).toHaveBeenCalledWith({ data: { password: "test-panel-only", dataUrl: expect.stringMatching(/^data:image\/webp;base64,/) } });
  });
  it("rejects invalid files and invalid URLs without changing saved artwork", () => {
    const changed = vi.fn();
    render(<AuthBackgroundEditor value="" disabled={false} onChange={changed} />);
    fireEvent.change(screen.getByLabelText("Upload background image"), { target: { files: [new File(["script"], "bad.js", { type: "text/javascript" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Choose PNG");
    fireEvent.change(screen.getByLabelText("Background image URL"), { target: { value: "javascript:alert(1)" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview Image" }));
    expect(screen.getByRole("alert")).toHaveTextContent("HTTPS");
    expect(changed).not.toHaveBeenCalled(); expect(calls.upload).not.toHaveBeenCalled();
  });
  it("restores the supplied default independently of other page options", () => {
    const changed = vi.fn();
    render(<AuthBackgroundEditor value="https://images.example/old.webp" disabled={false} onChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Reset Background Default" }));
    expect(changed).toHaveBeenCalledWith("");
  });
});
