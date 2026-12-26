

import { toast } from "@/lib/i18n/toast";
import { Code2, Link2, Lock, LockOpen, Search, Trash2, Upload } from "lucide-react";
import { AdminCard, admBtn, admInput } from "./AdminShell";


import { gameSlug } from "@/lib/game-slug";



import type { useAdminGamesState } from "./AdminGames.state";
import { PositionPicker } from "./AdminGames.state";
export function AdminGamesView({ rows, name, setName, image, setImage, category, setCategory, customCats, newCat, setNewCat, CATEGORIES, persistCats, addCat, hot, setHot, locked, setLocked, slot, setSlot, position, setPosition, gameCode, setGameCode, gameUrl, setGameUrl, busy, code, setCode, replace, setReplace, codeBusy, launchUrl, setLaunchUrl, launchBusy, tab, setTab, vendorPick, setVendorPick, search, setSearch, fCat, setFCat, fVendor, setFVendor, links, setLinks, saveLaunch, wipe, importCode, onPickFile, add, toggleLock, saveGameLink, editOf, patchEdit, onEditFile, saveEdit, remove, catList, vendorList, shown, removeShown, TABS }: ReturnType<typeof useAdminGamesState>) {
return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-[13px] font-bold active:scale-95 ${
              tab === t.key ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>
      {tab === "manual" || tab === "code" ? (
        <AdminCard title="Game Categories (Game Center)">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => {
                const custom = customCats.some((x) => x.key === c.key);
                return (
                  <span key={c.key} className="flex items-center gap-1 rounded-lg bg-adm-red-dark px-2 py-1 text-[12px] font-bold">
                    {c.label}
                    {custom ? (
                      <button
                        type="button"
                        aria-label={`Remove ${c.label}`}
                        onClick={() => {
                          if (confirm(`Remove category "${c.label}"? Games stay saved.`))
                            void persistCats(customCats.filter((x) => x.key !== c.key));
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </span>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                placeholder="New category name, e.g. Table Games"
                aria-label="New category name"
                className={admInput}
              />
              <button type="button" onClick={addCat} className={`${admBtn} shrink-0 px-4`}>
                Add
              </button>
            </div>
          </div>
        </AdminCard>
      ) : null}
      {tab === "launch" ? (
      <AdminCard title="Game Launch Link">
        <div className="space-y-2">
          <p className="text-[12px] opacity-80">
            A game's custom link takes priority over the global manual link. Manual links open for signed-in members
            without adding wallet balance, member identity, or callback tokens. Locked games stay blocked.
            API games and wallet callbacks still require provider verification. The game website must allow iframe embedding.
          </p>
          <input
            value={launchUrl}
            onChange={(e) => setLaunchUrl(e.target.value)}
            placeholder="https://raxclub1.world/"
            aria-label="Game launch URL"
            className={admInput}
          />
          <button
            type="button"
            disabled={launchBusy}
            onClick={saveLaunch}
            className={`${admBtn} w-full disabled:opacity-60`}
          >
            {launchBusy ? "Saving..." : "Save Launch Link"}
          </button>
        </div>
      </AdminCard>
      ) : null}

      {tab === "code" ? (
      <AdminCard title="Add Games by Code (JSON)">

        <div className="space-y-2">
          <p className="text-[12px] opacity-80">
            jili.json Upload a file like this or paste code. Select a category first।
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`rounded-lg px-1 py-2 text-[13px] font-bold ${
                  category === c.key ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-[12px] font-bold">Provider (game company)</p>
          <div className="grid grid-cols-4 gap-1.5">
            {["", "jili", "jdb", "pg", "pp", "cq9", "fc", "spribe"].map((v) => (
              <button
                key={v || "auto"}
                type="button"
                onClick={() => setVendorPick(v)}
                className={`rounded-lg px-1 py-2 text-[12px] font-bold ${
                  vendorPick === v ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
                }`}
              >
                {v ? v.toUpperCase() : "From code"}
              </button>
            ))}
          </div>
          <input
            value={vendorPick}
            onChange={(e) => setVendorPick(e.target.value.trim().toLowerCase())}
            placeholder="Other provider code (optional)"
            aria-label="Provider code"
            className={admInput}
          />
          <label className="block rounded-xl bg-adm-red-dark px-3 py-2.5 text-[14px] font-bold">
            <span className="flex items-center gap-2">
              <Upload className="h-4 w-4" /> JSON File Upload (jili.json)
            </span>
            <input
              type="file"
              accept=".json,.txt,application/json,text/plain"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setCode(await f.text());
                toast.success(`${f.name} loaded — Click Import`);
              }}
            />
          </label>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={6}
            placeholder={'{ "gameID": "800", "gameNameEn": "Aviator", "img": "https://...", "vendorCode": "TB_Chess" }'}
            aria-label="Game code JSON"
            className={`${admInput} font-mono text-[12px]`}
          />
          <PositionPicker value={position} onChange={setPosition} slot={slot} onSlot={setSlot} />
          <button
            type="button"
            onClick={() => setReplace((v) => !v)}
            className={`w-full rounded-xl px-3 py-2.5 text-[13px] font-bold ${
              replace ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
            }`}
          >
            Replace Old Game: {replace ? "ON — Existing games in this category will be replaced with new ones" : "OFF"}
          </button>
          <button
            type="button"
            disabled={codeBusy}
            onClick={importCode}
            className={`${admBtn} flex w-full items-center justify-center gap-2 disabled:opacity-60`}
          >
            <Code2 className="h-4 w-4" />
            {codeBusy ? "Adding..." : "Import Games from Code"}
          </button>
        </div>
      </AdminCard>
      ) : null}

      {tab === "manual" ? (
      <AdminCard title="Add Manual Game">
        <p className="mb-2 text-[12px] opacity-80">Manual games always show first on the home page and in the HOT list.</p>

        <div className="space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Game name (e.g. AVIATOR)"
            aria-label="Game name"
            className={admInput}
          />
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Game image link (https://...)"
            aria-label="Game image link"
            className={admInput}
          />
          <input
            value={gameCode}
            onChange={(e) => setGameCode(e.target.value)}
            placeholder="Game code (e.g. 800)"
            aria-label="Game code"
            className={admInput}
          />
          <input
            value={gameUrl}
            onChange={(e) => setGameUrl(e.target.value)}
            placeholder="Launcher URL (https://aviator-2019.lovable.app/)"
            aria-label="Launcher URL"
            className={admInput}
          />
          <label className="block rounded-xl bg-adm-red-dark px-3 py-2.5 text-[14px] font-bold">
            <span className="flex items-center gap-2">
              <Upload className="h-4 w-4" /> Upload image (from phone)
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={onPickFile} />
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`rounded-lg px-1 py-2 text-[13px] font-bold ${
                  category === c.key ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <PositionPicker value={position} onChange={setPosition} slot={slot} onSlot={setSlot} />
          <button
            type="button"
            onClick={() => setHot((v) => !v)}
            className={`w-full rounded-xl px-3 py-2.5 text-[14px] font-bold ${
              hot ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
            }`}
          >
            HOT {hot ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setLocked((v) => !v)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[14px] font-bold ${
              locked ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark"
            }`}
          >
            {locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
            Deposit Popup {locked ? "ON" : "OFF"}
          </button>
          {image ? (
            <img
              src={image}
              alt="preview"
              className="h-24 w-20 rounded-lg object-cover"
              onError={(e) => {
                (e.currentTarget).style.display = "none";
              }}
            />
          ) : null}
          <button type="button" disabled={busy} onClick={add} className={`${admBtn} w-full disabled:opacity-60`}>
            {busy ? "Adding..." : "Save Game"}
          </button>
        </div>
      </AdminCard>
      ) : null}

      {tab === "list" ? (
      <AdminCard title={`Games (${rows.length})`}>
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-adm-red-dark px-3">
          <Search className="h-4 w-4 shrink-0 opacity-70" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search game name, code or provider"
            aria-label="Search games"
            className="h-10 min-w-0 flex-1 bg-transparent text-[14px] outline-none"
          />
        </div>
        {(
          [
            ["Category", catList, fCat, setFCat],
            ["Vendor", vendorList, fVendor, setFVendor],
          ] as const
        ).map(([label, list, val, set]) => (
          <div key={label} className="mb-2">
            <p className="mb-1 text-[12px] font-bold opacity-80">{label}</p>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {["", ...list].map((v) => {
                const n = v ? rows.filter((g) => (label === "Category" ? g.category : g.vendor_code || "—") === v).length : rows.length;
                return (
                  <button
                    key={v || "all"}
                    type="button"
                    onClick={() => set(v)}
                    className={`rounded-full border px-3 py-1 text-[12px] font-bold backdrop-blur-md transition-all active:translate-y-0.5 active:shadow-none ${val === v ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_color-mix(in_oklab,var(--primary)_55%,black),0_6px_12px_-4px_color-mix(in_oklab,var(--primary)_60%,transparent)]" : "border-border/60 bg-adm-red-dark/70 shadow-[inset_0_1px_0_color-mix(in_oklab,var(--background)_60%,transparent),0_3px_0_color-mix(in_oklab,var(--foreground)_15%,transparent)]"}`}
                  >
                    {(label === "Category" ? (CATEGORIES.find((c) => c.key === v)?.label ?? v) : v || "All").toUpperCase() || "ALL"} ({n})
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {fCat || fVendor ? (
          <button
            type="button"
            onClick={removeShown}
            className="mb-2 flex w-full items-center justify-center gap-1 rounded-lg bg-adm-red px-2 py-2 text-[12px] font-bold"
          >
            <Trash2 className="h-4 w-4" /> Delete {shown.length} shown games ({[fCat, fVendor].filter(Boolean).join(" / ").toUpperCase()})
          </button>
        ) : null}
        <div className="mb-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => wipe("category")}
            className="flex items-center justify-center gap-1 rounded-lg bg-adm-red px-2 py-2 text-[12px] font-bold"
          >
            <Trash2 className="h-4 w-4" /> {category.toUpperCase()} Delete All
          </button>
          <button
            type="button"
            onClick={() => wipe("all")}
            className="flex items-center justify-center gap-1 rounded-lg bg-adm-red px-2 py-2 text-[12px] font-bold"
          >
            <Trash2 className="h-4 w-4" /> Delete All Games
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="text-[14px]">No games added yet — showing default games.</p>
        ) : (
          <ul className="space-y-2">
            {shown.map((g) => (
              <li key={g.id} className="rounded-xl bg-adm-red-dark p-2">
                <div className="flex items-center gap-2">
                <img src={g.image_url} alt="" aria-hidden="true" className="h-12 w-10 rounded object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">{g.name}</span>
                  <span className="block text-[12px] opacity-80">
                    {g.category.toUpperCase()} · slot {g.sort_order}
                    {g.hot ? " · HOT" : ""}
                    {g.locked ? " · POPUP" : ""}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`${g.name} Deposit Popup ${g.locked ? "off" : "Enabled"} Proceed`}
                  onClick={() => toggleLock(g)}
                  className={`shrink-0 rounded-lg px-2.5 py-2 active:scale-95 ${
                    g.locked ? "bg-adm-blue text-adm-bg" : "bg-adm-red"
                  }`}
                >
                  {g.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${g.name}`}
                  onClick={() => remove(g.id)}
                  className="shrink-0 rounded-lg bg-adm-red px-2.5 py-2 active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                </div>
                <div className="mt-2 space-y-1.5 rounded-lg bg-adm-bg/20 p-1.5">
                  <input
                    value={editOf(g).name}
                    onChange={(e) => patchEdit(g, { name: e.target.value })}
                    placeholder="Game name"
                    aria-label={`Edit name for ${g.name}`}
                    className={`${admInput} text-[12px]`}
                  />
                  <input
                    value={editOf(g).image_url.startsWith("data:") ? "" : editOf(g).image_url}
                    onChange={(e) => patchEdit(g, { image_url: e.target.value })}
                    placeholder={editOf(g).image_url.startsWith("data:") ? "Uploaded image" : "Logo image link"}
                    aria-label={`${g.name} Image Link`}
                    className={`${admInput} text-[12px]`}
                  />
                  <input
                    value={editOf(g).game_id}
                    onChange={(e) => patchEdit(g, { game_id: e.target.value })}
                    placeholder="Game code (enter new code if provider changes)"
                    aria-label={`${g.name} Game Code`}
                    className={`${admInput} text-[12px]`}
                  />
                  <input
                    value={editOf(g).vendor_code}
                    onChange={(e) => patchEdit(g, { vendor_code: e.target.value })}
                    placeholder="Vendor code (e.g. JILI)"
                    aria-label={`${g.name} Vendor Code`}
                    className={`${admInput} text-[12px]`}
                  />

                  <div className="flex items-center gap-1.5">
                    <label className="flex-1 rounded-lg bg-adm-red px-2 py-2 text-center text-[12px] font-bold">
                      <span className="flex items-center justify-center gap-1">
                        <Upload className="h-3.5 w-3.5" /> Logo Upload
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => onEditFile(g, e)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => saveEdit(g)}
                      className="shrink-0 rounded-lg bg-adm-blue px-3 py-2 text-[12px] font-bold text-adm-bg active:scale-95"
                    >
                      Save
                    </button>
                  </div>
                  <p className="text-[11px] opacity-70">
                    Game link: /game/{gameSlug(editOf(g).name, g.id)}
                  </p>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    value={links[g.id] ?? g.launch_url ?? ""}
                    onChange={(e) => setLinks((m) => ({ ...m, [g.id]: e.target.value }))}
                    placeholder={`Game link (code ${g.game_id || "-"})`}
                    aria-label={`${g.name} launch link`}
                    className={`${admInput} text-[12px]`}
                  />
                  <button
                    type="button"
                    onClick={() => saveGameLink(g)}
                    className="shrink-0 rounded-lg bg-adm-blue px-2.5 py-2 text-[12px] font-bold text-adm-bg active:scale-95"
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
      ) : null}
    </>
  );
}
