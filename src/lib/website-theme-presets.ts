import sample1 from "@/assets/theme-sample-01.png.asset.json";
import sample2 from "@/assets/theme-sample-02.png.asset.json";
import sample3 from "@/assets/theme-sample-03.png.asset.json";
import sample4 from "@/assets/theme-sample-04.png.asset.json";
import sample5 from "@/assets/theme-sample-05.png.asset.json";
import sample6 from "@/assets/theme-sample-06.png.asset.json";
import sample7 from "@/assets/theme-sample-07.png.asset.json";
import sample8 from "@/assets/theme-sample-08.png.asset.json";
import sample9 from "@/assets/theme-sample-09.png.asset.json";
import sample10 from "@/assets/theme-sample-10.png.asset.json";
import sample11 from "@/assets/theme-sample-11.png.asset.json";
import sample12 from "@/assets/theme-sample-12.png.asset.json";
import sample13 from "@/assets/theme-sample-13.png.asset.json";
import sample14 from "@/assets/theme-sample-14.png.asset.json";
import sample15 from "@/assets/theme-sample-15.png.asset.json";
import sample16 from "@/assets/theme-sample-16.png.asset.json";
import sample17 from "@/assets/theme-sample-17.png.asset.json";
import sample18 from "@/assets/theme-sample-18.png.asset.json";
import sample19 from "@/assets/theme-sample-19.png.asset.json";
import sample20 from "@/assets/theme-sample-20.png.asset.json";
import sample21 from "@/assets/theme-sample-21.png.asset.json";
import sample22 from "@/assets/theme-sample-22.png.asset.json";
import sample23 from "@/assets/theme-sample-23.png.asset.json";
import sample24 from "@/assets/theme-sample-24.png.asset.json";
import sample25 from "@/assets/theme-sample-25.png.asset.json";
import sample26 from "@/assets/theme-sample-26.png.asset.json";
import sample27 from "@/assets/theme-sample-27.png.asset.json";
import sample28 from "@/assets/theme-sample-28.png.asset.json";
import sample29 from "@/assets/theme-sample-29.png.asset.json";
import sample30 from "@/assets/theme-sample-30.png.asset.json";
import { gradientPaint, solidPaint, type WebsiteTheme } from "./website-theme";

export type WebsiteThemePreset = { id: string; name: string; image: string; theme: WebsiteTheme };

function makePreset(index: number, name: string, image: string, palette: [string, string, string, string, string, string, string, string], light: boolean): WebsiteThemePreset {
  const [bg, header, footer, card, secondary, action, edge, edge2] = palette;
  const id = `sample-${String(index).padStart(2, "0")}`;
  return { id, name, image, theme: { enabled: true, presetId: id, font: solidPaint(light ? "#172b24" : "#fff8ee"), header: gradientPaint(header, secondary, undefined, 90), footer: gradientPaint(footer, secondary, undefined, 90), button: gradientPaint(action, edge2, undefined, 90), card: gradientPaint(card, secondary, undefined, 90), background: gradientPaint(bg, secondary, bg, 145), border: gradientPaint(edge, edge2, undefined, 90), glow: index > 20 ? 14 : light ? 2 : 8, buttonText: light ? "#102c24" : "#fffaf0" } };
}

export const WEBSITE_THEME_PRESETS: WebsiteThemePreset[] = [
  makePreset(1, "Emerald Purple Gold", sample1.url, ["#004124", "#350859", "#003e24", "#00612e", "#27114e", "#ffd943", "#28d748", "#a450df"], false),
  makePreset(2, "Mint Green Violet", sample2.url, ["#dcf9d8", "#350757", "#006d27", "#e9fae3", "#744acc", "#effd42", "#40d94a", "#ab58ed"], true),
  makePreset(3, "Sky Blue Coral", sample3.url, ["#e4faff", "#0087d5", "#006ca7", "#ecfaff", "#82d9f2", "#ff6939", "#19c8f0", "#ffd559"], true),
  makePreset(4, "Golden Teal", sample4.url, ["#433200", "#00645b", "#006440", "#755000", "#056d64", "#ffdf4d", "#e8b329", "#36d0bc"], false),
  makePreset(5, "Lavender Pink", sample5.url, ["#f5d5fb", "#700571", "#381074", "#efb5f9", "#4b12a0", "#ffa3da", "#da54df", "#8d30ff"], true),
  makePreset(6, "Night Blue Magenta", sample6.url, ["#051531", "#003946", "#003d67", "#081735", "#761084", "#fa3cab", "#09d8ed", "#cb34c6"], false),
  makePreset(7, "Forest Green Beige", sample7.url, ["#fff1ce", "#064622", "#8d1912", "#fbefc6", "#116b32", "#f7df54", "#bd9e38", "#49d752"], true),
  makePreset(8, "Orange Indigo", sample8.url, ["#160c28", "#532100", "#463000", "#180b29", "#094b75", "#f7c444", "#ff9516", "#036cdd"], false),
  makePreset(9, "Ice Blue Purple", sample9.url, ["#eafaff", "#06256b", "#007526", "#e6f3ff", "#9a64e6", "#9050e7", "#497dfa", "#b136f1"], true),
  makePreset(10, "Multi Gradient", sample10.url, ["#fff573", "#1248b7", "#06446b", "#fafe85", "#e561fc", "#f4cb32", "#11cddc", "#a519f1"], true),
  makePreset(11, "White Green Theme", sample11.url, ["#f6fff8", "#effff3", "#c9f3d0", "#f3fff7", "#b5eebf", "#11bc22", "#10ae28", "#d0ebd8"], true),
  makePreset(12, "Green Purple Theme", sample12.url, ["#120325", "#d7cefa", "#190739", "#210743", "#3f0b72", "#7d00da", "#a05be7", "#a42ee9"], false),
  makePreset(13, "Blue Neon Theme", sample13.url, ["#001539", "#c8ecff", "#013769", "#03194d", "#035fb4", "#0066ff", "#1687f6", "#16bdf4"], false),
  makePreset(14, "Gold Premium Theme", sample14.url, ["#1c1301", "#fff2ba", "#261a00", "#231b02", "#514100", "#ffcb32", "#a57a00", "#ffda37"], false),
  makePreset(15, "Clean White Theme", sample15.url, ["#ffffff", "#fafffb", "#e1f9e8", "#ffffff", "#f2fff6", "#16b73a", "#a9d5bb", "#c9e6d5"], true),
  makePreset(16, "Teal Gradient Theme", sample16.url, ["#e4ffff", "#eaffff", "#a7f7f2", "#e9ffff", "#cef8fc", "#08b9b8", "#1fd8d3", "#7edcd7"], true),
  makePreset(17, "Pink Gradient Theme", sample17.url, ["#ffe5fc", "#fff0ff", "#ec78da", "#ffdcf8", "#efb4f6", "#dd00b7", "#ef67d8", "#ea93dc"], true),
  makePreset(18, "Purple Blue Theme", sample18.url, ["#e8ddff", "#f0edff", "#8b67f7", "#d2c8ff", "#a4a6f9", "#5930f5", "#8062ed", "#6347df"], true),
  makePreset(19, "Orange Theme", sample19.url, ["#fff6dd", "#fffaf0", "#ffdba4", "#fff5dc", "#ffe1a9", "#ff9906", "#ffb529", "#ffce80"], true),
  makePreset(20, "Mix Gradient Theme", sample20.url, ["#e2faff", "#e8ffff", "#55e0ed", "#d9f9fa", "#d1b5f7", "#007be8", "#1cd6dd", "#9828e8"], true),
  makePreset(21, "Violet Glow", sample21.url, ["#110520", "#251143", "#1d0630", "#18092c", "#320f51", "#8f37eb", "#a953f2", "#762adc"], false),
  makePreset(22, "Green Glow", sample22.url, ["#d9fae4", "#e7fff4", "#05a226", "#defcea", "#86e9ac", "#0ed449", "#10cc47", "#effff4"], true),
  makePreset(23, "Electric Blue Glow", sample23.url, ["#020f27", "#01132a", "#061d48", "#02102d", "#06224c", "#009aff", "#00b4ff", "#087ae8"], false),
  makePreset(24, "Amber Gold Glow", sample24.url, ["#100e01", "#171304", "#271f02", "#141002", "#342502", "#ffd340", "#ecc02c", "#ffda42"], false),
  makePreset(25, "Hot Pink Glow", sample25.url, ["#230318", "#480829", "#410327", "#28041f", "#680b40", "#fa1597", "#ff35b8", "#ed3ca7"], false),
  makePreset(26, "Aqua Glow", sample26.url, ["#001921", "#01282d", "#03353a", "#01171e", "#003943", "#09deed", "#0ce6e8", "#118fab"], false),
  makePreset(27, "Orange Glow", sample27.url, ["#231000", "#482000", "#431c00", "#271000", "#633000", "#ff9c17", "#ff8c09", "#efb636"], false),
  makePreset(28, "Clean Lavender Glow", sample28.url, ["#f4edff", "#eff0ff", "#e8dcff", "#f5efff", "#e8defc", "#753bfa", "#b99dfb", "#d6c8fc"], true),
  makePreset(29, "Green Purple Glow", sample29.url, ["#072c13", "#162078", "#006b29", "#122641", "#751586", "#50e712", "#63f01e", "#8c1dee"], false),
  makePreset(30, "Night Blue Glow", sample30.url, ["#031126", "#071b3c", "#052b55", "#04132a", "#082652", "#0aa5fa", "#08c5fa", "#175dcb"], false),
];
