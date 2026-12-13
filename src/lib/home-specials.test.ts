import { describe, expect, it } from "vitest";
import { autoCategory, eventCode, findTarget, flagUrl, normalizeVendor, parseMatch, splitSpecials } from "./home-specials";

const row = (name: string, gameId: string, cat = "jili", img = "x.png") => ({ id: name, name, img, cat, gameId });

describe("home special codes", () => {
  it("reads a live cricket match code", () => {
    const m = parseMatch("MATCH: Cricket | South Africa | Bangladesh | 400/10 (101.2 ov) | Day 3: Stumps | live | Aviator");
    expect(m).toMatchObject({ team1: "South Africa", team2: "Bangladesh", score: "400/10 (101.2 ov)", info: "Day 3: Stumps", live: true, target: "Aviator" });
  });

  it("keeps match, event and provider rows out of the game list", () => {
    const r = splitSpecials([
      row("Pak vs SL", "MATCH: 20 | Pakistan | Sri Lanka | 145/3 | 190 | live | 11539", "hot"),
      row("Promo", "EVENT: /m/promotion", "hot", "banner.png"),
      row("PSG", "PROVIDER:psg", "jili", "psg.png"),
      row("Fortune Ox", "8db4eb6d"),
    ]);
    expect(r.games.map((g) => g.name)).toEqual(["Fortune Ox"]);
    expect(r.matches).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ href: "/m/promotion", img: "banner.png" });
    expect(r.providers.get("psg")?.img).toBe("psg.png");
  });

  it("treats vendor spellings with spaces or dashes as one provider", () => {
    expect(normalizeVendor("evolution-live asia")).toBe(normalizeVendor("evolutionliveasia"));
  });

  it("opens the match game by code, then by name", () => {
    const games = [row("9Wicket", "11539", "sports"), row("Aviator", "abc", "crash")];
    expect(findTarget(games, "11539")?.name).toBe("9Wicket");
    expect(findTarget(games, "aviator")?.name).toBe("Aviator");
  });

  it("shows real flags for country teams", () => {
    expect(flagUrl("Bangladesh")).toBe("https://flagcdn.com/w80/bd.png");
    expect(flagUrl("Unknown XI")).toBeNull();
  });

  it("reads an event's link, description and games, and keeps old event codes working", () => {
    const r = splitSpecials([row("Tower", eventCode("/m/promotion", "Climb | win", ["Tower", "Pharaoh"]), "hot")]);
    expect(r.events[0]).toMatchObject({ href: "/m/promotion", info: "Climb / win", games: ["Tower", "Pharaoh"] });
    expect(splitSpecials([row("Old", "EVENT: /m/vip", "hot")]).events[0]).toMatchObject({ href: "/m/vip", info: "", games: [] });
  });
});


describe("archive category classification", () => {
  it("routes provider fishing titles to fish", () => {
    expect(autoCategory("jili", "Ocean King", "JILI")).toBe("pg");
  });
  it("routes provider table titles to PVC", () => {
    expect(autoCategory("jili", "Teen Patti", "JILI")).toBe("pvc");
  });
  it("preserves owner-assigned manual categories", () => {
    expect(autoCategory("jili", "Ocean King", "manual")).toBe("jili");
  });
  it("preserves other categories and ordinary slot titles", () => {
    expect(autoCategory("sports", "Ocean King", "JILI")).toBe("sports");
    expect(autoCategory("jili", "Fortune Ox", "PG")).toBe("jili");
  });
});
