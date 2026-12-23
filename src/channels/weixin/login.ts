import { setTimeout as delay } from "node:timers/promises";
import type { WeixinAccount } from "#schema/channels/weixin/account.js";
import { loginOrigin, pollLogin, requestQr, trustedOrigin } from "./ilink.js";

interface LoginPrompt {
  display(content: string): void;
  pin(signal: AbortSignal): Promise<string>;
}

export async function login(prompt: LoginPrompt): Promise<WeixinAccount> {
  const deadline = AbortSignal.timeout(300_000);
  const qr = await requestQr(AbortSignal.timeout(15_000));
  prompt.display(qr.qrcode_img_content);
  const query = new URLSearchParams({ qrcode: qr.qrcode });
  let origin = loginOrigin;
  while (!deadline.aborted) {
    const signal = AbortSignal.any([deadline, AbortSignal.timeout(35_000)]);
    const result = await pollLogin(origin, query, signal).catch(error => {
      if (!signal.aborted) throw error;
    });
    if (!result) continue;
    if (result.status === "confirmed") {
      const { bot_token, ilink_bot_id, ilink_user_id } = result;
      if (!bot_token || !ilink_bot_id || !ilink_user_id) throw new Error("Incomplete Weixin binding.");
      return {
        origin: trustedOrigin(result.baseurl || origin), token: bot_token, bot: ilink_bot_id,
        owner: ilink_user_id, cursor: "", recent: [],
      };
    }
    if (result.status.includes("need_verifycode")) {
      const pin = await prompt.pin(deadline);
      if (!/^\d+$/.test(pin)) throw new Error("Expected a numeric PIN.");
      query.set("verify_code", pin);
    } else if (result.status === "scaned_but_redirect" && result.redirect_host) {
      origin = trustedOrigin(`https://${result.redirect_host}`);
    } else if (result.status === "scaned") {
      query.delete("verify_code");
    } else if (result.status !== "wait") {
      throw new Error("Weixin binding expired or was declined.");
    }
    await delay(500, undefined, { signal: deadline });
  }
  throw new Error("Weixin login timed out.");
}
