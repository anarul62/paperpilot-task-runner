import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/i18n/context", () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

import { HomeSpecials } from "./HomeSpecials";
import { splitSpecials } from "@/lib/home-specials";

afterEach(cleanup);

const rows = [
  { id: "match", name: "Bangladesh match", img: "", cat: "hot", gameId: "MATCH: Cricket | Bangladesh | India | 100/2 | Day 1 | live | aviator-code" },
  { id: "game", name: "Aviator", img: "aviator.png", cat: "crash", gameId: "aviator-code" },
];

describe("match game actions", () => {
  it("opens the catalog game named by a match, never the display-only match record", () => {
    const special = splitSpecials(rows);
    const play = vi.fn();
    render(<HomeSpecials matches={special.matches} events={[]} games={special.games} onPlay={play} />);
    fireEvent.click(screen.getByRole("button", { name: "খেলুন ›" }));
    expect(play).toHaveBeenCalledExactlyOnceWith(rows[1]);
  });
  it("cannot open a missing target as an invented game", () => {
    const special = splitSpecials(rows);
    const play = vi.fn();
    render(<HomeSpecials matches={special.matches} events={[]} games={[]} onPlay={play} />);
    fireEvent.click(screen.getByRole("button", { name: "গেম উপলব্ধ নয় ›" }));
    expect(play).not.toHaveBeenCalled();
  });
});
