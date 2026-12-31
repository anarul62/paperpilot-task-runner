import { describe, expect, it } from "vitest";
import { maskWinnerName, parseWinnerUpload, rankedWinners, winnerRowsSchema } from "./recent-winners";
const row = { typeName: "JILI", nickName: "MemberRMMWDBRN", amount: 78.5, imgUrl: "https://example.com/game.jpg", winTime: "2026-07-29 09:22:00" };
describe("uploaded recent winners", () => {
  it("reads the supplied PHP-shaped JSON envelope without exposing the full nickname", () => {
    const rows = parseWinnerUpload(JSON.stringify({ data: { dataList: [row] }, code: 0 }));
    expect(rows[0]).toEqual({ id: "winner-0", game: "JILI", nickname: "*****BRN", amount: 78.5, image: row.imgUrl, winTime: row.winTime });
  });
  it("also accepts a plain JSON array", () => expect(parseWinnerUpload(JSON.stringify([row]))).toHaveLength(1));
  it("rejects executable PHP and malformed JSON", () => expect(() => parseWinnerUpload("<?php echo 'hello';")).toThrow());
  it("rejects negative and nonnumeric winnings", () => { for (const amount of [-1, "78.50"]) expect(() => parseWinnerUpload(JSON.stringify([{ ...row, amount }]))).toThrow(); });
  it("rejects unsafe image schemes", () => expect(() => parseWinnerUpload(JSON.stringify([{ ...row, imgUrl: "javascript:alert(1)" }]))).toThrow());
  it("rejects more than 500 rows", () => expect(() => parseWinnerUpload(JSON.stringify(Array.from({ length: 501 }, () => row)))).toThrow());
  it("rejects files over 1 MB", () => expect(() => parseWinnerUpload(" ".repeat(1024 * 1024 + 1))).toThrow("1 MB"));
  it("supports clearing and rejects duplicate IDs", () => { expect(winnerRowsSchema.parse([])).toEqual([]); const rows = parseWinnerUpload(JSON.stringify([row])); expect(winnerRowsSchema.safeParse([...rows, ...rows]).success).toBe(false); });
  it("ranks the top three by amount without changing upload order", () => { const rows = parseWinnerUpload(JSON.stringify([10, 100, 50, 80].map((amount) => ({ ...row, amount })))); expect(rankedWinners(rows).map((item) => item.amount)).toEqual([100, 80, 50]); expect(rows[0]?.amount).toBe(10); });
  it("masking remains safe on repeated reads", () => expect(maskWinnerName(maskWinnerName(row.nickName))).toBe("*****BRN"));
});
