import { useEffect, useState } from "react";
import { THEME_PARTS, type ThemePart, type ThemePaint, type WebsiteTheme } from "@/lib/website-theme";
import { admInput } from "./AdminShell";

function ThemeHexInput({ value, label, onChange }: { value: string; label: string; onChange: (color: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  const valid = /^#[\da-f]{6}$/i.test(text);
  return <input className={`${admInput} mt-1`} aria-label={label} value={text} maxLength={7} aria-invalid={!valid} onBlur={() => { if (!valid) setText(value); }} onChange={(event) => {
    const color = event.target.value; setText(color); if (/^#[\da-f]{6}$/i.test(color)) onChange(color);
  }} />;
}

export function ThemePaintEditor({ theme, onChange, disabled }: { theme: WebsiteTheme; onChange: (theme: WebsiteTheme) => void; disabled: boolean }) {
  const update = (part: ThemePart, change: Partial<ThemePaint>) => onChange({ ...theme, enabled: true, [part]: { ...theme[part], ...change } });
  return <div className="grid gap-3 sm:grid-cols-2">
    {THEME_PARTS.map(([part, label]) => <fieldset key={part} disabled={disabled} className="min-w-0 rounded-xl border border-adm-border p-3">
      <legend className="px-1 text-sm font-bold">{label}</legend>
      <label className="block text-xs">Color style<select className={`${admInput} mt-1`} value={theme[part].mode} onChange={(event) => {
        const mode = event.target.value; if (mode === "solid" || mode === "two" || mode === "three") update(part, { mode });
      }}><option value="solid">Solid Color</option><option value="two">Two Color Gradient</option><option value="three">Three Color Gradient</option></select></label>
      <div className="mt-3 space-y-2">{theme[part].colors.map((color, index) => {
        const count = theme[part].mode === "solid" ? 1 : theme[part].mode === "two" ? 2 : 3;
        if (index >= count) return null;
        return <div key={index} className="grid grid-cols-[36px_minmax(0,1fr)] items-center gap-2">
          <input type="color" aria-label={`${label} color ${index + 1} picker`} className="h-9 w-9 cursor-pointer rounded" value={color} onChange={(event) => {
            const colors = theme[part].colors.map((old, i) => i === index ? event.target.value : old);
            const [first, second, third] = colors; if (first && second && third) update(part, { colors: [first, second, third] });
          }} />
          <label className="text-xs">Color {index + 1}<ThemeHexInput label={`${label} color ${index + 1} hex`} value={color} onChange={(nextColor) => {
            const colors = theme[part].colors.map((old, i) => i === index ? nextColor : old);
            const [first, second, third] = colors; if (first && second && third) update(part, { colors: [first, second, third] });
          }} /></label>
        </div>;
      })}</div>
      {theme[part].mode !== "solid" ? <label className="mt-3 block text-xs">Gradient Direction ({theme[part].direction}°)<input aria-label={`${label} gradient direction`} type="range" min={0} max={360} step={1} value={theme[part].direction} className="mt-2 w-full" onChange={(event) => update(part, { direction: Number(event.target.value) })} /></label> : null}
    </fieldset>)}
    <fieldset disabled={disabled} className="rounded-xl border border-adm-border p-3"><legend className="px-1 text-sm font-bold">Glow & Button Text</legend>
      <label className="block text-xs">Border Glow ({theme.glow}px)<input aria-label="Border glow" type="range" min={0} max={30} value={theme.glow} className="mt-2 w-full" onChange={(event) => onChange({ ...theme, enabled: true, glow: Number(event.target.value) })} /></label>
      <label className="mt-3 flex items-center justify-between text-xs">Button text color<input aria-label="Button text color" type="color" value={theme.buttonText} onChange={(event) => onChange({ ...theme, enabled: true, buttonText: event.target.value })} /></label>
    </fieldset>
  </div>;
}
