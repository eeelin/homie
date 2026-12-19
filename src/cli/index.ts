#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chat } from "./chat.js";

// The executable lives at dist/src/cli/index.js in both source builds and npm installs.
const root = new URL("../../../", import.meta.url);
const help = `Usage: homie chat [options]
       homie --help
       homie --version

  --config <file>  Load an explicit agent configuration (default: bundled mock)
  --trace          Print run events to stderr
  --reauthorize    Sign in again with ChatGPT OAuth

In chat, type /reset to clear history or /exit to quit.`;

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      config: { type: "string" },
      trace: { type: "boolean", default: false },
      reauthorize: { type: "boolean", default: false },
    },
  });
  if (positionals.length > 1 || (positionals.length === 1 && positionals[0] !== "chat")) {
    throw new Error("Unknown command. Run homie --help for usage.");
  }
  if (values.version) {
    console.log(JSON.parse(readFileSync(new URL("package.json", root), "utf8")).version);
    return;
  }
  if (values.help || positionals.length === 0) {
    console.log(help);
    return;
  }
  await chat({
    config: values.config ?? fileURLToPath(new URL("agent.json", root)),
    trace: values.trace,
    reauthorize: values.reauthorize,
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to start Homie.");
  process.exitCode = 1;
});
