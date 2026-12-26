import { describe, expect, it } from "vitest";
import { applyWebsiteThemePreview } from "./website-theme-preview";
import { DEFAULT_WEBSITE_THEME } from "./website-theme";
import { WEBSITE_THEME_PRESETS } from "./website-theme-presets";

describe("isolated live color preview", () => {
  it("applies each of the thirty palettes and then restores the original default", () => {
    const frame = document.createElement("iframe"); document.body.append(frame);
    const preview = frame.contentDocument;
    if (!preview) throw new Error("Preview document missing");
    preview.body.innerHTML = '<div data-website-theme="default" class="website-theme-default"></div>';
    for (const preset of WEBSITE_THEME_PRESETS) {
      applyWebsiteThemePreview(preview, preset.theme);
      expect(preview.documentElement.style.getPropertyValue("--wt-header-solid")).toBe(preset.theme.header.colors[0]);
      expect(preview.querySelector("[data-website-theme]")?.getAttribute("data-website-theme")).toBe(preset.id);
      expect(document.documentElement.style.getPropertyValue("--wt-header-solid")).toBe("");
    }
    applyWebsiteThemePreview(preview, DEFAULT_WEBSITE_THEME);
    expect(preview.documentElement.hasAttribute("data-website-theme-active")).toBe(false);
    expect(preview.documentElement.style.getPropertyValue("--wt-header-solid")).toBe("");
    expect(preview.querySelector("[data-website-theme]")?.className).toBe("website-theme-default");
    frame.remove();
  });
});
