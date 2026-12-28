import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";

test("sign-in persists across restarts and respects logout, expiry and password changes", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/wins-auth-");
  const path = dir + "/db.sqlite";
  const password = "test + & = ✓";
  let server;
  async function stop() {
    if (server && server.exitCode === null && !server.signalCode) {
      server.kill();
      await once(server, "exit");
    }
  }
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true });
  });
  async function start(secret) {
    await stop();
    server = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0", WINS_DB: path, WINS_PASSWORD: secret },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const [line] = await once(server.stdout, "data", {
      signal: AbortSignal.timeout(5000),
    });
    return "http://127.0.0.1:" + line.toString().trim().split(":").at(-1);
  }
  let base = await start(password);
  const post = (route, body, headers) =>
    fetch(base + route, { method: "POST", body, headers, redirect: "manual" });
  const form = new URLSearchParams({ username: "wins", password });
  async function signIn() {
    const response = await post("/login", form, { origin: base });
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), "/");
    const cookie = response.headers.get("set-cookie");
    assert.match(
      cookie,
      /^__Host-wins=.+; Max-Age=2592000; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
    );
    return cookie.split(";")[0];
  }
  const api = (cookie) => fetch(base + "/api", { headers: { cookie } });
  const guest = await api("");
  assert.equal(guest.status, 401);
  assert.equal(guest.headers.get("www-authenticate"), null);
  assert.match(
    await (await fetch(base + "/login")).text(),
    /autocomplete="current-password"/,
  );
  assert.equal(
    (
      await post(
        "/login",
        new URLSearchParams({ username: "wins", password: "wrong" }),
      )
    ).status,
    401,
  );
  assert.equal(
    (await post("/login", form, { origin: "https://other.example" })).status,
    403,
  );
  const first = await signIn();
  const second = await signIn();
  assert.notEqual(first, second);
  base = await start(password);
  assert.match(
    await (await fetch(base + "/", { headers: { cookie: first } })).text(),
    /data-mode="private"/,
  );
  assert.equal((await api(first)).status, 200);
  const logout = await post("/logout", new URLSearchParams(), {
    cookie: first,
  });
  assert.equal(logout.status, 303);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await api(first)).status, 401);
  assert.equal((await api(second)).status, 200);
  const db = new DatabaseSync(path);
  db.exec("UPDATE sessions SET expires=0");
  db.close();
  assert.equal((await api(second)).status, 401);
  const third = await signIn();
  base = await start("rotated");
  assert.equal((await api(third)).status, 401);
});
