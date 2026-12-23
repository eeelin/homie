import type { Channel } from "./channel.js";
import { weixin } from "./weixin/index.js";

export const channels: readonly Channel[] = [weixin];
