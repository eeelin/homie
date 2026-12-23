import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// pnpm exports its own settings, which npm does not recognize.
for (const key of ["npm_config_verify_deps_before_run", "npm_config_npm_globalconfig", "npm_config__jsr_registry"]) {
  delete process.env[key];
}

const sandbox = mkdtempSync(join(tmpdir(), "homie-package-"));
const prefix = join(sandbox, "prefix");
const executable = join(prefix, "bin", "homie");
const options = { cwd: sandbox, stdio: "pipe", encoding: "utf8", timeout: 90_000 };
const cli = (args, input = "") => execFileSync(executable, args, { ...options, input, timeout: 10_000,
  env: { ...process.env, HOMIE_HOME: join(sandbox, "profile") } });

function install(archive) {
  execFileSync("npm", [
    "install", "--global", "--prefix", prefix, "--ignore-scripts", "--no-audit", "--no-fund", archive,
  ], options);
}

try {
  const [archive] = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", sandbox], {
    encoding: "utf8", timeout: 60_000,
  }));
  for (const { path } of archive.files) {
    assert.match(path, /^(?:dist\/(?:src|schema)\/.+\.js|agent\.json|package\.json|LICENSE|README\.md|(?:SECURITY|AGENTS|CONTRIBUTING)\.md|docs\/[a-z-]+\.md)$/);
  }
  console.log(`Checked ${archive.filename} (${archive.files.length} files).`);

  // Simulate a previous version locally without publishing either archive.
  execFileSync("tar", ["-xzf", archive.filename], options);
  const previous = join(sandbox, "package");
  const manifest = join(previous, "package.json");
  const metadata = JSON.parse(readFileSync(manifest, "utf8"));
  writeFileSync(manifest, JSON.stringify({ ...metadata, version: "0.0.0" }));
  const [old] = JSON.parse(execFileSync("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", sandbox],
    { ...options, cwd: previous }));
  install(join(sandbox, old.filename));
  assert.equal(cli(["--version"]).trim(), "0.0.0");
  install(join(sandbox, archive.filename));
  assert.equal(cli(["--version"]).trim(), archive.version);
  assert.match(cli(["--help"]), /homie chat/);
  console.log(`Global install and upgrade passed (0.0.0 to ${archive.version}).`);

  // The installed CLI must ignore configuration in an unrelated working directory.
  writeFileSync(join(sandbox, "agent.json"), "invalid");
  cli(["init"]);
  assert.match(cli(["channels", "weixin", "status"]), /disabled/);
  cli(["gateway", "start"]);
  const output = cli(["chat"], "Hello\nWhat day is it?\n/reset\n/exit\n");
  assert.match(output, /\[mock, turn 1\] Hello/);
  assert.match(output, /Today is \w+\./);
  assert.match(output, /Conversation cleared/);
  assert.match(cli(["gateway", "status"]), /Gateway running/);
  cli(["gateway", "stop"]);
  const custom = join(sandbox, "custom.json");
  writeFileSync(custom, JSON.stringify({ provider: "mock", model: "echo", auth: { type: "none" } }));
  assert.match(cli(["gateway", "start", "--config", custom]), /mock\/echo/);
  cli(["gateway", "stop"]);
  assert.throws(() => cli(["gateway", "start", "--config", "agent.json"]), /Invalid JSON in agent config/);
  assert.throws(() => cli(["invalid"]), /Unknown command/);
  console.log("Installed help, mock chat, clock, reset and explicit configuration passed.");
  mkdirSync("test-results/package", { recursive: true });
  copyFileSync(join(sandbox, archive.filename), join("test-results/package", archive.filename));
} finally {
  try { cli(["gateway", "stop"]); } catch { /* Installation may have failed. */ }
  rmSync(sandbox, { recursive: true, force: true });
}
