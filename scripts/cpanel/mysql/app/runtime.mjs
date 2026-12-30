import path from "node:path";
import { openDatabase } from "../database.mjs";
import { fileStore } from "./files.mjs";
import { memberAccounts, memberAuthHandler, memberToken, memberUser } from "./members.mjs";
import { dataClient } from "./query.mjs";

let runtime;

/** One pool per process, opened on first use so a build never needs a database. */
export function siteRuntime() {
  if (runtime) return runtime;
  const secret = process.env["APP_SECRET"];
  if (!secret || secret.length < 32) throw new Error("APP_SECRET is missing. Start the website through app.cjs.");
  const db = openDatabase(process.env);
  const accounts = memberAccounts(db);
  const files = fileStore(path.resolve(process.env["STORAGE_DIR"] || "storage"), secret);
  const forMember = (id) => dataClient(db, id);
  runtime = { db, accounts, files, forMember, admin: { ...dataClient(db), storage: { from: files.from } }, auth: memberAuthHandler(accounts, forMember) };
  return runtime;
}

export const supabaseAdmin = {
  from: (table) => siteRuntime().admin.from(table),
  rpc: (name, input) => siteRuntime().admin.rpc(name, input),
  storage: { from: (bucket) => siteRuntime().admin.storage.from(bucket) },
};

/** The signed-in member of a request, with a client limited to that member's data. */
export async function requestMember(request) {
  const { accounts, forMember } = siteRuntime();
  const member = await accounts.session(memberToken(request));
  if (!member) return null;
  const user = memberUser(member);
  return { userId: member.id, claims: { sub: member.id, email: user.email },
    supabase: { ...forMember(member.id), auth: { getUser: () => Promise.resolve({ data: { user }, error: null }) } } };
}

export const handleAuth = (request) => siteRuntime().auth(request);
export const handleFile = (request) => siteRuntime().files.handle(request);
