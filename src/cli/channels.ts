import { createInterface } from "node:readline/promises";
import qr from "qrcode-terminal";
import { channels } from "#channels/index.js";
import { initialize, lockGateway, profile } from "#gateway/profile.js";
import { connect } from "./gateway.js";

export async function channelCommand(id: string, action: string) {
  const channel = channels.find(entry => entry.id === id);
  if (!channel) throw new Error("Unknown channel. Run homie --help for usage.");
  const { label } = channel;
  const { home } = profile();
  await initialize();
  if (action === "status") {
    const api = await connect();
    const state = api ? api.status.channels?.[id] ?? "unsupported" :
      await channel.linked(home) ? "linked, Gateway stopped" : "disabled";
    console.log(`${label}: ${state}.`);
    return;
  }
  if (action !== "login" && action !== "logout") throw new Error("Expected login, status or logout.");
  if (await connect()) throw new Error(`Run homie gateway stop before changing the ${label} binding.`);
  const unlock = await lockGateway();
  try {
    if (action === "logout") {
      await channel.logout(home);
      console.log(`Removed the local ${label} binding.`);
      return;
    }
    await channel.login(home, {
      display(content) {
        console.log(`Scan with ${label} and confirm on your phone. Keep this QR code private.`);
        qr.generate(content, { small: true });
      },
      async pin(signal) {
        const input = createInterface({ input: process.stdin, terminal: false });
        try {
          process.stdout.write("Enter the PIN shown on your phone: ");
          return (await input.question("", { signal })).trim();
        } finally {
          input.close();
        }
      },
    });
    console.log(`${label} linked. Run homie gateway start to receive private text messages.`);
  } finally {
    await unlock();
  }
}
