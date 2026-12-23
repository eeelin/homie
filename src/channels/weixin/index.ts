import type { Channel } from "../channel.js";
import { forgetAccount, readAccount, saveAccount } from "./account.js";
import { login } from "./login.js";
import { monitor } from "./monitor.js";

export const weixin: Channel = {
  id: "weixin",
  label: "Weixin",
  linked: async home => Boolean(await readAccount(home)),
  async login(home, prompt) {
    const account = await login(prompt).catch(() => {
      throw new Error("Weixin sign-in failed or expired. Check your connection and retry login.");
    });
    await saveAccount(home, account);
  },
  logout: forgetAccount,
  async run(home, chat, signal, status) {
    const account = await readAccount(home).catch(() => null);
    if (account === null) return status("storage-error");
    if (!account) return status("disabled");
    if (!signal.aborted) await monitor(home, account, chat, signal, status);
  },
};
