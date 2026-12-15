import type { ModelProvider } from "../provider-types.js";
import { parseJsonArguments, parseReply, parseToolTurn } from "../parse-turn.js";

export const mockProvider: ModelProvider = {
  async next({ history, tools }) {
    const count = history.filter(({ role }) => role === "member").length;
    const last = history.at(-1);
    if (last?.role === "tool") return parseReply(JSON.stringify(last.value));
    const command = last?.role === "member" && /^\/tool (\S+) (.+)$/s.exec(last.text);
    if (command && tools.some(tool => tool.name === command[1])) {
      return parseToolTurn(`mock-${history.length}`, command[1], parseJsonArguments(command[2]));
    }
    return parseReply(`[mock, turn ${count}] ${last?.text ?? ""}`);
  },
};
