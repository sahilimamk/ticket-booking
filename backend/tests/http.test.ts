import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

let server: ChildProcess;
let baseUrl: string;

before(async () => {
  const entryPoint = fileURLToPath(new URL("../src/server.ts", import.meta.url));
  server = spawn(process.execPath, [entryPoint], {
    env: { ...process.env, PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });

  const [output] = await once(server.stdout!, "data", { signal: AbortSignal.timeout(5_000) });
  const port = /Backend listening on port (\d+)/.exec(output.toString())?.[1];
  assert.ok(port, "The backend should report its listening port");
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  const stopped = once(server, "exit");
  server.kill();
  await stopped;
});

test("the health route confirms the backend is running", async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("an unknown API route returns a JSON error", async () => {
  const response = await fetch(`${baseUrl}/api/missing`);

  assert.equal(response.status, 404);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
  assert.deepEqual(await response.json(), {
    error: { code: "NOT_FOUND", message: "API endpoint not found." },
  });
});
