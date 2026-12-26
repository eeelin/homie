#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { initialize } from "#gateway/profile.js";
import { gateway } from "./gateway.js";
import { channelCommand } from "./channels.js";
import { channels } from "#channels/index.js";
import { chat } from "./chat.js";

// The executable lives at dist/src/cli/index.js in both source builds and npm installs.
const root = new URL("../../../", import.meta.url);
const help = `Usage: homie init
       homie gateway start [--config <file>] [--reauthorize]
       homie gateway status
       homie gateway stop
       homie channels ${channels.map(channel => channel.id).join("|")} <login|status|logout>
       homie chat [--trace]
       homie --help
       homie --version

  --config <file>  Select a configuration for this Gateway start
  --trace          Print run events to stderr
  --reauthorize    Sign in again with ChatGPT OAuth

In chat, type /reset to clear history or /exit to disconnect.`;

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
  if (values.version) {
    console.log(JSON.parse(readFileSync(new URL("package.json", root), "utf8")).version);
    return;
  }
  if (values.help || positionals.length === 0) {
    console.log(help);
    return;
  }
  const [command, action] = positionals;
  const starting = command === "gateway" && action === "start";
  if (!starting && (values.config !== undefined || values.reauthorize)) {
    throw new Error("Use --config and --reauthorize with homie gateway start.");
  }
  if (command !== "chat" && values.trace) throw new Error("Use --trace with homie chat.");
  if (command === "init" && positionals.length === 1) {
    console.log(`Gateway configuration: ${await initialize()}`);
  } else if (command === "gateway" && positionals.length === 2 && action && ["start", "stop", "status"].includes(action)) {
    await gateway(action, values.config, values.reauthorize);
  } else if (command === "channels" && action && positionals.length === 3) {
    await channelCommand(action, positionals[2]!);
  } else if (command === "chat" && positionals.length === 1) {
    await chat(values.trace);
  } else {
    throw new Error("Unknown command. Run homie --help for usage.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to start Homie.");
  process.exitCode = 1;
});
