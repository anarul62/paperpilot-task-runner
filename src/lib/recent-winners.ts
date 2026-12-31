import { z } from "zod";

const imageUrl = z.string().max(2048).refine((value) => !value || value.startsWith("/assets/") || value.startsWith("/__l5e/") || value.startsWith("https://"), "Use an HTTPS image URL");
export const winnerRowSchema = z.object({
  id: z.string().min(1).max(80), game: z.string().trim().min(1).max(100),
  nickname: z.string().max(100), amount: z.number().finite().nonnegative().max(1e12),
  image: imageUrl, winTime: z.string().max(40),
});
export type WinnerRow = z.infer<typeof winnerRowSchema>;
export const winnerRowsSchema = z.array(winnerRowSchema).max(500).refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length, "Duplicate winner IDs");
export const winnersSnapshotSchema = z.object({ rows: winnerRowsSchema, version: z.number().int().nonnegative() });
const uploadedRow = z.object({ typeName: z.string().trim().min(1).max(100), nickName: z.string().min(1).max(100), amount: z.number().finite().nonnegative().max(1e12), imgUrl: imageUrl.optional().default(""), winTime: z.string().max(40).optional().default("") });
export function maskWinnerName(name: string) { return `*****${name.slice(-3)}`; }
/** Parse JSON only, never execute the uploaded PHP-shaped reference. */
export function parseWinnerUpload(text: string): WinnerRow[] {
  if (new TextEncoder().encode(text).length > 1024 * 1024) throw new Error("JSON must be under 1 MB");
  const input: unknown = JSON.parse(text);
  const rows = z.union([z.array(uploadedRow).min(1).max(500), z.object({ data: z.object({ dataList: z.array(uploadedRow).min(1).max(500) }) }).transform((value) => value.data.dataList)]).parse(input);
  return rows.map((row, index) => ({ id: `winner-${index}`, game: row.typeName, nickname: maskWinnerName(row.nickName), amount: row.amount, image: row.imgUrl, winTime: row.winTime }));
}
export function rankedWinners(rows: WinnerRow[]) { return rows.toSorted((a, b) => b.amount - a.amount).slice(0, 3); }
export const WINNERS_QUERY_KEY = ["recent-winners"];
