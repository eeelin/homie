import { readFileSync, rmSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

// Keep local model settings out of the package and error output.
const expected = { provider: "mock", model: "echo", auth: { type: "none" } };
let config;
try {
  config = JSON.parse(readFileSync("agent.json", "utf8"));
} catch {
  throw new Error("Cannot read the default mock configuration.");
}
if (!isDeepStrictEqual(config, expected)) throw new Error("Only the default mock configuration can be packaged.");

// Exclude stale compiler output left by renamed or removed modules.
for (const directory of ["dist/src", "dist/schema"]) {
  rmSync(directory, { recursive: true, force: true });
}
