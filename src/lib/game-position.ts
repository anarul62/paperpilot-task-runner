/** Where newly added games appear in the game list. */
export type GamePosition = "first" | "last" | "slot";

/**
 * Returns the sort number for the first new game; the rest follow as start+1, start+2...
 * Lists are ordered by ascending sort number, so "first" goes below the current minimum
 * and "last" goes above the current maximum.
 */
export function startSlotFor(
  position: GamePosition,
  slot: number,
  count: number,
  bounds: { min: number; max: number } | null,
): number {
  if (position === "slot") return slot;
  if (!bounds) return 0;
  return position === "first" ? bounds.min - Math.max(1, count) : bounds.max + 1;
}
