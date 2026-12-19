import { Value } from "@sinclair/typebox/value";
import { ClockOutputSchema } from "#schema/agent/tools/clock.js";
import type { ModelProvider } from "../provider-types.js";
import { parseJsonArguments, parseReply, parseToolTurn } from "../parse-turn.js";

const weekdayQuestion = /^what day (?:of the week )?is (?:it|today)\??$/i;

export const mockProvider: ModelProvider = {
  async next({ history, tools }) {
    const count = history.filter(({ role }) => role === "member").length;
    const last = history.at(-1);
    if (last?.role === "tool") {
      const question = history.at(-2);
      if (last.turn.call.name === "get_current_time" && question?.role === "member" &&
          weekdayQuestion.test(question.text) && Value.Check(ClockOutputSchema, last.value)) {
        const weekday = new Intl.DateTimeFormat("en", { weekday: "long" }).format(new Date(last.value.utc));
        return parseReply(`Today is ${weekday}.`);
      }
      return parseReply(JSON.stringify(last.value));
    }
    if (last?.role === "member" && weekdayQuestion.test(last.text) &&
        tools.some(tool => tool.name === "get_current_time")) {
      return parseToolTurn(`mock-${history.length}`, "get_current_time", {});
    }
    const command = last?.role === "member" && /^\/tool (\S+) (.+)$/s.exec(last.text);
    if (command && tools.some(tool => tool.name === command[1])) {
      return parseToolTurn(`mock-${history.length}`, command[1], parseJsonArguments(command[2]));
    }
    return parseReply(`[mock, turn ${count}] ${last?.text ?? ""}`);
  },
};
