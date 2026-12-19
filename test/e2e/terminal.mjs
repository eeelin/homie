import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const executable = fileURLToPath(new URL("../../dist/src/cli/index.js", import.meta.url));

export function terminal(t, environment = {}) {
  const home = mkdtempSync(join(tmpdir(), "homie-e2e-"));
  const run = (args, input = "", cwd = home) => {
    const result = spawnSync(process.execPath, [executable, ...args], {
      cwd, env: { ...process.env, ...environment, HOMIE_HOME: home },
      input, encoding: "utf8", timeout: 10_000,
    });
    assert.ifError(result.error);
    return result;
  };
  const cli = (...args) => {
    const result = run(args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  t.after(() => {
    run(["gateway", "stop"]);
    rmSync(home, { recursive: true, force: true });
  });
  return { home, run, cli };
}
