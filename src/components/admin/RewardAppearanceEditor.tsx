import { solidPaint, type WebsiteTheme } from "@/lib/website-theme";
import { admBtn } from "./AdminShell";

/** Overrides are absent until explicitly enabled for the selected reward theme. */
export function RewardAppearanceEditor({ theme, onChange, disabled }: { theme: WebsiteTheme; onChange: (theme: WebsiteTheme) => void; disabled: boolean }) {
  const appearance = theme.rewardAppearance;
  return <fieldset disabled={disabled} className="rounded-xl border border-adm-border p-3 space-y-3">
    <legend className="px-1 text-sm font-bold">Reward Popup / Countdown</legend>
    <p className="text-xs">Optional fixes for this selection only. Leave off to preserve the original reward glass and countdown.</p>
    <button type="button" className={admBtn} onClick={() => {
      if (appearance) { const { rewardAppearance: _appearance, ...rest } = theme; onChange(rest); }
      else onChange({ ...theme, enabled: true, rewardAppearance: { backdrop: "#000000", opacity: 80, panel: solidPaint(theme.card.colors[0]), countdownBackground: theme.card.colors[0], countdownText: theme.font.colors[0] } });
    }}>{appearance ? "Remove reward overrides" : "Customize reward popup & countdown"}</button>
    {appearance ? <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs">Popup backdrop<input aria-label="Popup backdrop color" type="color" value={appearance.backdrop} onChange={(event) => onChange({ ...theme, rewardAppearance: { ...appearance, backdrop: event.target.value } })} /></label>
      <label className="text-xs">Backdrop opacity ({appearance.opacity}%)<input aria-label="Popup backdrop opacity" type="range" min={0} max={100} value={appearance.opacity} onChange={(event) => onChange({ ...theme, rewardAppearance: { ...appearance, opacity: Number(event.target.value) } })} /></label>
      <label className="text-xs">Reward panel color<input aria-label="Reward panel color" type="color" value={appearance.panel.colors[0]} onChange={(event) => onChange({ ...theme, rewardAppearance: { ...appearance, panel: solidPaint(event.target.value) } })} /></label>
      <label className="text-xs">Countdown background<input aria-label="Countdown background" type="color" value={appearance.countdownBackground} onChange={(event) => onChange({ ...theme, rewardAppearance: { ...appearance, countdownBackground: event.target.value } })} /></label>
      <label className="text-xs">Countdown text<input aria-label="Countdown text" type="color" value={appearance.countdownText} onChange={(event) => onChange({ ...theme, rewardAppearance: { ...appearance, countdownText: event.target.value } })} /></label>
    </div> : null}
  </fieldset>;
}
