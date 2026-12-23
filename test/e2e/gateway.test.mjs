import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync, writeFileSync, utimesSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { spawn } from "node:child_process";
import { executable, terminal } from "./terminal.mjs";

test("Gateway outlives clients, shares a session across directories and stops independently", async t => {
  const { home, run, cli } = terminal(t);
  assert.match(cli("gateway", "status"), /stopped/);
  assert.match(run(["chat"]).stderr, /gateway start/);
  assert.match(cli("gateway", "start"), /Gateway started/);
  const runtime = join(home, "gateway.json");
  if (process.getuid) assert.equal(statSync(runtime).mode & 0o777, 0o600);
  const { token, port } = JSON.parse(readFileSync(runtime, "utf8"));
  assert.equal(cli("gateway", "status").includes(token), false);
  for (const method of ["GET", "DELETE"]) {
    const response = await fetch(`http://127.0.0.1:${port}/gateway`, { method });
    assert.equal(response.status, 401);
  }
  assert.match(run(["gateway", "start"]).stderr, /already running/);
  assert.match(run(["chat"], "One\n/exit\n").stdout, /turn 1/);
  assert.match(run(["chat"], "Two\n", process.cwd()).stdout, /turn 2/);
  assert.match(run(["chat"], "/reset\n").stdout, /cleared/);
  assert.match(run(["chat"], "Three\n").stdout, /turn 1/);
  cli("gateway", "stop");
  assert.equal(existsSync(runtime), false);
  assert.match(cli("gateway", "stop"), /stopped/);
  cli("gateway", "start");
  assert.notEqual(JSON.parse(readFileSync(runtime, "utf8")).token, token);
  assert.match(run(["chat"], "Four\n").stdout, /turn 1/);
});

test("initialization preserves settings and a failed startup allows explicit recovery", t => {
  const { home, run, cli } = terminal(t);
  cli("init");
  const config = join(home, "agent.json");
  const original = readFileSync(config);
  writeFileSync(config, "invalid");
  cli("init");
  assert.equal(readFileSync(config, "utf8"), "invalid");
  assert.match(run(["gateway", "start"]).stderr, /Invalid JSON/);
  assert.match(run(["gateway", "status"]).stdout, /stopped/);
  writeFileSync(join(home, "custom.json"), original);
  assert.match(cli("gateway", "start", "--config", "custom.json"), /mock\/echo/);
  assert.match(run(["chat", "--config", "custom.json"]).stderr, /gateway start/);
});

test("Gateway recovers a stale profile after an abrupt exit", t => {
  const { home, cli, run } = terminal(t);
  const started = cli("gateway", "start");
  const pid = Number(/PID (\d+)/.exec(started)[1]);
  process.kill(pid, "SIGKILL");
  assert.match(run(["gateway", "status"]).stderr, /locked but unreachable/);
  assert.match(run(["gateway", "stop"]).stderr, /locked but unreachable/);
  // Simulate expiry of the lock heartbeat without sleeping for ten seconds.
  utimesSync(join(home, "gateway.lock"), 1, 1);
  assert.match(cli("gateway", "start"), /started/);
  assert.match(cli("gateway", "status"), /running/);
});

test("a pending model request blocks reset, a second turn and shutdown", async t => {
  const { home, cli } = terminal(t, { HOMIE_TEST_KEY: "synthetic" });
  const provider = createServer();
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  t.after(() => {
    provider.closeAllConnections();
    provider.close();
  });
  const endpoint = `http://127.0.0.1:${provider.address().port}/v1/chat/completions`;
  writeFileSync(join(home, "agent.json"), JSON.stringify({
    provider: "openai", model: "test", auth: { type: "api-key", env: "HOMIE_TEST_KEY", endpoint },
  }));
  cli("gateway", "start");
  const { token, port } = JSON.parse(readFileSync(join(home, "gateway.json"), "utf8"));
  const base = `http://127.0.0.1:${port}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const turn = { method: "POST", headers, body: JSON.stringify({ text: "Hello" }) };
  const waiting = once(provider, "request", { signal: AbortSignal.timeout(5000) });
  const pending = fetch(base + "/session/messages", { ...turn, headers: { ...headers, "X-Homie-Trace": "1" } });
  const [, reply] = await waiting;
  try {
    for (const path of ["/session/messages", "/gateway"]) {
      const response = await fetch(base + path, { method: "DELETE", headers });
      assert.equal(response.status, 409);
    }
    const second = await fetch(base + "/session/messages", turn);
    assert.equal(second.status, 409);
    assert.equal((await second.json()).trace, undefined);
  } finally {
    reply.writeHead(503).end();
  }
  const failed = await pending;
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).trace.at(-1).outcome, "error");
  assert.equal((await fetch(base + "/session/messages", { method: "DELETE", headers })).status, 204);
});

test("saved OAuth credentials and the Gateway lock can coexist in one profile", t => {
  const { home, run, cli } = terminal(t);
  writeFileSync(join(home, "agent.json"), JSON.stringify({
    provider: "openai", model: "test", auth: { type: "chatgpt-oauth" },
  }));
  writeFileSync(join(home, "chatgpt-registration.json"), JSON.stringify({
    hostId: "synthetic", clientId: "synthetic",
    credentials: { accessToken: "synthetic", refreshToken: "synthetic", expiresAt: Date.now() + 600_000 },
  }));
  assert.match(cli("gateway", "start"), /openai\/test/);
  assert.match(run(["gateway", "start"]).stderr, /already running/);
  assert.match(cli("gateway", "stop"), /stopped/);
  assert.equal(existsSync(join(home, "gateway.lock")), false);
  assert.match(cli("gateway", "start"), /openai\/test/);
});

test("pending OAuth can be stopped and restarted without leaving a detached process", async t => {
  const { home, cli, run } = terminal(t);
  writeFileSync(join(home, "agent.json"), JSON.stringify({
    provider: "openai", model: "test", auth: { type: "chatgpt-oauth" },
  }));

  for (const cancel of ["stop", "interrupt"]) {
    const child = spawn(process.execPath, [executable, "gateway", "start", "--reauthorize"], {
      env: { ...process.env, HOMIE_HOME: home }, stdio: ["ignore", "pipe", "ignore"], timeout: 10_000,
    });
    const exited = once(child, "exit");
    // Wait for the browser prompt without logging the authorization URL.
    await once(child.stdout, "data", { signal: AbortSignal.timeout(5000) });
    assert.match(cli("gateway", "status"), /Gateway starting/);
    assert.match(run(["chat"]).stderr, /still starting/);
    assert.match(run(["gateway", "start"]).stderr, /already running/);
    if (cancel === "stop") {
      assert.match(cli("gateway", "stop"), /stopped/);
    } else {
      child.kill("SIGINT");
    }
    await exited;
    await t.waitFor(() => {
      assert.equal(existsSync(join(home, "gateway.json")), false);
      assert.equal(existsSync(join(home, "gateway.lock")), false);
      assert.equal(existsSync(home + ".lock"), false);
    });
    assert.match(cli("gateway", "status"), /stopped/);
  }
});
