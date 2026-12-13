import type { ModelProvider } from "../index.js";

export const mockProvider: ModelProvider = {
  async next({ history }) {
    const count = history.filter(({ role }) => role === "member").length;
    return { kind: "reply", text: `[mock, turn ${count}] ${history.at(-1)?.text ?? ""}` };
  },
};
