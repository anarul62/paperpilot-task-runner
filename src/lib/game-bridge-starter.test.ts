// @vitest-environment node
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { describe, it, expect } from "vitest";

const exec = promisify(execFile);
describe("downloaded cPanel launch bridge", () => {
  it("authenticates, validates and fails closed without an implemented provider", async () => {
    const folder = await mkdtemp(join(tmpdir(), "game-bridge-test-"));
    try {
      const server = await readFile("public/downloads/game-api/server.txt", "utf8");
      const adapter = await readFile("public/downloads/game-api/provider-adapter.txt", "utf8");
      await writeFile(join(folder, "provider-adapter.mjs"), adapter);
      // Keep the actual handler, but the test owns the ephemeral listener.
      await writeFile(join(folder, "server.mjs"), server.replace("server.listen(Number(process.env.PORT || 3000), '0.0.0.0');", "export { server };"));
      await writeFile(join(folder, "check.mjs"), `
import assert from 'node:assert/strict';
import { server } from './server.mjs';
import { launchGame } from './provider-adapter.mjs';
process.env.BRIDGE_TOKEN = 'test-bridge-token-only-not-a-real-key';
server.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const body = { token: process.env.BRIDGE_TOKEN, user_id: '1000000', game_uid: 'real-code', balance: 100, return: 'https://site.example/' };
async function send(value, headers = { 'content-type': 'application/json' }) {
 return fetch(base + '/launch', { method: 'POST', headers, body: typeof value === 'string' ? value : JSON.stringify(value) });
}
try {
 assert.equal((await fetch(base + '/launch')).status, 405);
 assert.equal((await fetch(base + '/other')).status, 404);
 assert.equal((await send(body, { 'content-type': 'text/plain' })).status, 415);
 assert.equal((await send('{')).status, 400);
 assert.equal((await send({ ...body, token: 'wrong' })).status, 401);
 assert.equal((await send({ ...body, user_id: 'someone-else' })).status, 400);
 assert.equal((await send({ ...body, balance: -1 })).status, 400);
 assert.equal((await send({ ...body, return: 'javascript:alert(1)' })).status, 400);
 assert.equal((await send({ ...body, game_uid: 'x'.repeat(17000) })).status, 413);
 const result = await send(body);
 assert.equal(result.status, 502);
 assert.deepEqual(await result.json(), { code: 1, msg: 'provider_launch_failed' });
 await assert.rejects(launchGame({}), /provider_not_implemented/);
 console.log('all bridge guards pass');
} finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
`);
      const { stdout } = await exec(process.execPath, [join(folder, "check.mjs")], { timeout: 15000 });
      expect(stdout).toContain("all bridge guards pass");
    } finally { await rm(folder, { recursive: true, force: true }); }
  });
});
