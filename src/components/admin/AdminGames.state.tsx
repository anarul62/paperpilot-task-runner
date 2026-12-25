import { adminPass } from "@/lib/admin-data";
import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Code2, Gamepad2, Link2, List } from "lucide-react";
import { admInput } from "./AdminShell";
import { addSiteGame, addSiteGamesFromCode, deleteSiteGame, deleteAllSiteGames, listSiteGames, setSiteGameLock, setSiteGameLaunchUrl, updateSiteGame } from "@/lib/site.functions";
import { getGameLaunchSetting, saveGameLaunchUrl } from "@/lib/game-launch.functions";

import { allCategories, categoryKey, type CustomCategory } from "@/lib/game-center";
import { listGameCategories, saveGameCategories } from "@/lib/site.functions";
import type { GamePosition } from "@/lib/game-position";
export function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("error", () => reject(new Error("Failed to read image")));
    reader.addEventListener("load", () => {
      const img = new Image();
      img.addEventListener("error", () => reject(new Error("Failed to load image")));
      img.addEventListener("load", () => {
        const max = 480;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Failed to process image"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      });
      img.src = migrationText(reader.result);
    });
    reader.readAsDataURL(file);
  });
}

export type Cat = string;

export const POSITIONS: { key: GamePosition; label: string }[] = [
  { key: "first", label: "First" },
  { key: "last", label: "At the end (Last)" },
  { key: "slot", label: "Slot Number" },
];

export function PositionPicker({
  value,
  onChange,
  slot,
  onSlot,
}: {
  value: GamePosition;
  onChange: (p: GamePosition) => void;
  slot: string;
  onSlot: (s: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[12px] font-bold opacity-80">Where to display games?</p>
      <div className="grid grid-cols-3 gap-1.5">
        {POSITIONS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(p.key)}
            className={`rounded-lg px-1 py-2 text-[12px] font-bold ${
              value === p.key ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {value === "slot" ? (
        <input
          value={slot}
          onChange={(e) => onSlot(e.target.value.replace(/[^\d]/g, ""))}
          inputMode="numeric"
          placeholder="Slot / position (1,2,3...)"
          aria-label="Slot position"
          className={admInput}
        />
      ) : null}
    </div>
  );
}

export type Row = {
  id: string;
  name: string;
  image_url: string;
  category: string;
  hot: boolean;
  sort_order: number;
  locked: boolean;
  game_id?: string;
  vendor_code?: string;
  launch_url?: string;
};

export function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
export function useAdminGamesState() {
const [rows, setRows] = useState<Row[]>([]);
const [name, setName] = useState("");
const [image, setImage] = useState("");
const [category, setCategory] = useState<Cat>("hot");
const [customCats, setCustomCats] = useState<CustomCategory[]>([]);
const [newCat, setNewCat] = useState("");
const CATEGORIES = allCategories(customCats);
useEffect(() => {
    listGameCategories().then(setCustomCats).catch(() => undefined);
  }, []);
const persistCats = async (next: CustomCategory[]) => {
    try {
      await saveGameCategories({ data: { password: adminPass(), categories: next } });
      setCustomCats(next);
      toast.success("Categories saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    }
  };
const addCat = () => {
    const label = newCat.trim();
    const key = categoryKey(label);
    if (!label || !key) { toast.error("Enter a category name (English letters)"); return; }
    if (CATEGORIES.some((c) => c.key === key)) { toast.error("Category already exists"); return; }
    setNewCat("");
    void persistCats([...customCats, { key, label }]);
  };
const [hot, setHot] = useState(false);
const [locked, setLocked] = useState(false);
const [slot, setSlot] = useState("1");
const [position, setPosition] = useState<GamePosition>("last");
const [gameCode, setGameCode] = useState("");
const [gameUrl, setGameUrl] = useState("");
const [busy, setBusy] = useState(false);
const [code, setCode] = useState("");
const [replace, setReplace] = useState(false);
const [codeBusy, setCodeBusy] = useState(false);
const [launchUrl, setLaunchUrl] = useState("");
const [launchBusy, setLaunchBusy] = useState(false);
const [tab, setTab] = useState<"list" | "code" | "manual" | "launch">("list");
const [vendorPick, setVendorPick] = useState("");
const [search, setSearch] = useState("");
const [fCat, setFCat] = useState("");
const [fVendor, setFVendor] = useState("");
const [links, setLinks] = useState<Record<string, string>>({});
const [edit, setEdit] = useState<
    Record<string, { name: string; image_url: string; game_id: string; vendor_code: string }>
  >({});
useEffect(() => {
    getGameLaunchSetting()
      .then((s) => setLaunchUrl(s.url))
      .catch(() => undefined);
  }, []);
const saveLaunch = async () => {
    setLaunchBusy(true);
    try {
      await saveGameLaunchUrl({ data: { password: adminPass(), url: launchUrl.trim() } });
      toast.success("Game launch link saved");
    } catch {
      toast.error("Enter a valid link");
    }
    setLaunchBusy(false);
  };
const wipe = async (scope: "all" | "category") => {
    const label = scope === "all" ? "All Games" : `All games in ${category.toUpperCase()} category`;
    const pw = window.prompt(`${label} will be deleted. Enter Admin password to confirm:`);
    if (!pw) return;
    try {
      const next = await deleteAllSiteGames({
        data: { password: adminPass(), confirm: pw, category: scope === "all" ? undefined : category },
      });
      setRows(next);
      toast.success(`${label} deleted`);
    } catch {
      toast.error("Wrong password or delete failed");
    }
  };
const importCode = async () => {
    if (code.trim().length < 2) {
      toast.error("Paste game code");
      return;
    }
    let pw = "";
    if (replace) {
      const typed = window.prompt(
        `All old games in category ${category.toUpperCase()} will be deleted and replaced with new games. Enter Admin password:`,
      );
      if (!typed) return;
      pw = typed;
    }
    setCodeBusy(true);
    try {
      if (replace) await deleteAllSiteGames({ data: { password: adminPass(), confirm: pw, category } });
      const next = await addSiteGamesFromCode({
        data: {
          password: adminPass(),
          code,
          category,
          locked,
          startSlot: Number(slot) || 0,
          position,
          vendor: vendorPick,
        },
      });
      setRows(next);
      setCode("");
      toast.success("Game added from code");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not be added from code");
    }
    setCodeBusy(false);
  };
const load = () => {
    listSiteGames()
      .then((r) => setRows(r as Row[]))
      .catch(() => undefined);
  };
useEffect(load, []);
const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImage(await fileToDataUrl(file));
      toast.success("Image added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image not uploaded");
    }
    e.target.value = "";
  };
const add = async () => {
    if (gameUrl.trim() && !/^https?:\/\//i.test(gameUrl.trim())) {
      toast.error("Enter a valid Launcher URL");
      return;
    }
    if (!name.trim() || !image.trim()) {
      toast.error("Enter game name and image link");
      return;
    }
    setBusy(true);
    try {
      const next = await addSiteGame({
        data: {
          password: adminPass(),
          name: name.trim(),
          image_url: image.trim(),
          category,
          hot,
          locked,
          sort_order: Number(slot) || 0,
          position,
          game_id: gameCode.trim(),
          launch_url: gameUrl.trim(),
          vendor_code: gameUrl.trim() ? "manual" : "",
        },
      });
      setRows(next);
      setName("");
      setImage("");
      setGameCode("");
      setGameUrl("");
      toast.success("Game added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add");
    }
    setBusy(false);
  };
const toggleLock = async (g: Row) => {
    try {
      const next = await setSiteGameLock({
        data: { password: adminPass(), id: g.id, locked: !g.locked },
      });
      setRows(next);
      toast.success(!g.locked ? "Deposit popup enabled for this game" : "Deposit Popup Off");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };
const saveGameLink = async (g: Row) => {
    const url = (links[g.id] ?? g.launch_url ?? "").trim();
    try {
      const next = await setSiteGameLaunchUrl({ data: { password: adminPass(), id: g.id, url } });
      setRows(next);
      toast.success(url ? "Game link saved" : "Game link deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Link not saved");
    }
  };
type Edit = { name: string; image_url: string; game_id: string; vendor_code: string };
const editOf = (g: Row): Edit =>
    edit[g.id] ?? {
      name: g.name,
      image_url: g.image_url,
      game_id: g.game_id ?? "",
      vendor_code: g.vendor_code ?? "",
    };
const patchEdit = (g: Row, patch: Partial<Edit>) =>
    setEdit((m) => ({ ...m, [g.id]: { ...editOf(g), ...patch } }));
const onEditFile = async (g: Row, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      patchEdit(g, { image_url: await fileToDataUrl(file) });
      toast.success("New image selected — press Save");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image not uploaded");
    }
    e.target.value = "";
  };
const saveEdit = async (g: Row) => {
    const next = editOf(g);
    if (!next.name.trim() || !next.image_url.trim()) {
      toast.error("Enter name and image");
      return;
    }
    try {
      const rowsNext = await updateSiteGame({
        data: {
          password: adminPass(),
          id: g.id,
          name: next.name.trim(),
          image_url: next.image_url.trim(),
          category: g.category,
          hot: g.hot,
          sort_order: g.sort_order,
          game_id: next.game_id.trim(),
          vendor_code: next.vendor_code.trim(),
        },
      });
      setRows(rowsNext);
      setEdit((m) => {
        const copy = { ...m };
        delete copy[g.id];
        return copy;
      });
      toast.success("Game updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };
const remove = async (id: string) => {
    try {
      const next = await deleteSiteGame({ data: { password: adminPass(), id } });
      setRows(next);
      toast.success("Game deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };
const q = search.trim().toLowerCase();
const catList = Array.from(new Set([...CATEGORIES.map((c) => c.key), ...rows.map((g) => g.category)]));
const vendorList = Array.from(new Set(rows.map((g) => g.vendor_code || "—"))).toSorted();
const shown = rows.filter(
    (g) =>
      (!fCat || g.category === fCat) &&
      (!fVendor || (g.vendor_code || "—") === fVendor) &&
      (!q ||
        g.name.toLowerCase().includes(q) ||
        (g.game_id ?? "").toLowerCase().includes(q) ||
        (g.vendor_code ?? "").toLowerCase().includes(q)),
  );
const removeShown = async () => {
    if (!fCat && !fVendor) return;
    const label = [fCat, fVendor].filter(Boolean).join(" / ");
    if (!confirm(`Delete ${shown.length} games (${label})?`)) return;
    let last: Row[] | null = null;
    try {
      for (const g of shown) {
        last = (await deleteSiteGame({ data: { password: adminPass(), id: g.id } }));
      }
      if (last) setRows(last);
      toast.success(`${shown.length} games deleted`);
    } catch (err) {
      if (last) setRows(last);
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };
const TABS = [
    { key: "list", label: `Game List (${rows.length})`, icon: List },
    { key: "manual", label: "Add Manual Game", icon: Gamepad2 },
    { key: "code", label: "Add by Code (JSON)", icon: Code2 },
    { key: "launch", label: "Launch Link", icon: Link2 },
  ] as const;
return { rows, name, setName, image, setImage, category, setCategory, customCats, newCat, setNewCat, CATEGORIES, persistCats, addCat, hot, setHot, locked, setLocked, slot, setSlot, position, setPosition, gameCode, setGameCode, gameUrl, setGameUrl, busy, code, setCode, replace, setReplace, codeBusy, launchUrl, setLaunchUrl, launchBusy, tab, setTab, vendorPick, setVendorPick, search, setSearch, fCat, setFCat, fVendor, setFVendor, links, setLinks, saveLaunch, wipe, importCode, onPickFile, add, toggleLock, saveGameLink, editOf, patchEdit, onEditFile, saveEdit, remove, catList, vendorList, shown, removeShown, TABS };
}
