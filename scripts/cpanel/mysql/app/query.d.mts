type Reply = { data: unknown; error: unknown; count?: number | null };
type Input = Record<string, unknown>;
export interface Query extends PromiseLike<Reply> {
  select(columns?: string, options?: { count?: "exact"; head?: boolean }): Query;
  insert(rows: Input | Input[]): Query;
  upsert(rows: Input | Input[], options?: { onConflict?: string; ignoreDuplicates?: boolean }): Query;
  update(patch: Input): Query;
  delete(): Query;
  eq(column: string, value: unknown): Query;
  neq(column: string, value: unknown): Query;
  or(filters: string): Query;
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): Query;
  range(from: number, to: number): Query;
  single(): Query;
  maybeSingle(): Query;
}
export function dataClient(db: unknown, member?: string | null): {
  from(table: string): Query;
  rpc(name: string, input?: Input): Promise<Reply>;
};
