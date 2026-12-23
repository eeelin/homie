import { createInterface } from "node:readline/promises";
import qr from "qrcode-terminal";
import { forgetAccount, readAccount, saveAccount } from "#channels/weixin/account.js";
import { login } from "#channels/weixin/login.js";
import { initialize, lockGateway, profile } from "#gateway/profile.js";
import { connect } from "./gateway.js";

export async function weixin(action: string) {
  const { home } = profile();
  await initialize();
  if (action === "status") {
    const api = await connect();
    const state = api ? api.status.weixin ?? "unsupported" :
      await readAccount(home) ? "linked, Gateway stopped" : "disabled";
    console.log(`Weixin: ${state}.`);
    return;
  }
  if (action !== "login" && action !== "logout") throw new Error("Expected login, status or logout.");
  if (await connect()) throw new Error("Run homie gateway stop before changing the Weixin binding.");
  const unlock = await lockGateway();
  try {
    if (action === "logout") {
      await forgetAccount(home);
      console.log("Removed the local Weixin binding.");
      return;
    }
    const account = await login({
      display(content) {
        console.log("Scan with Weixin and confirm on your phone. Keep this QR code private.");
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
    }).catch(() => {
      throw new Error("Weixin sign-in failed or expired. Check your connection and retry login.");
    });
    await saveAccount(home, account);
    console.log("Weixin linked. Run homie gateway start to receive private text messages.");
  } finally {
    await unlock();
  }
}
