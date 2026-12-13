import type { ModelProvider } from "../provider-types.js";
import { parseToolCall } from "../tool-call.js";

export const mockProvider: ModelProvider = {
  async next({ history, tools }) {
    const count = history.filter(({ role }) => role === "member").length;
    const last = history.at(-1);
    if (last?.role === "tool") return { kind: "reply", text: JSON.stringify(last.value) };
    const command = last?.role === "member" && /^\/tool (\S+) (.+)$/s.exec(last.text);
    if (command && tools.some(tool => tool.name === command[1])) {
      return { kind: "tool", call: parseToolCall(`mock-${history.length}`, command[1], command[2]) };
    }
    return { kind: "reply", text: `[mock, turn ${count}] ${last?.text ?? ""}` };
  },
};
