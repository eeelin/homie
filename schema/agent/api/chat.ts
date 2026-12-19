import { Type, type Static } from "@sinclair/typebox";
import { RunTraceSchema } from "../run-trace.js";

export const ChatMessageSchema = Type.Object({
  text: Type.String({ pattern: "\\S", maxLength: 16_384 }),
}, { additionalProperties: false });

const trace = Type.Optional(Type.Array(RunTraceSchema));
export const ChatReplySchema = Type.Object({ text: Type.String(), trace }, { additionalProperties: false });
export const ChatErrorSchema = Type.Object({ error: Type.String(), trace }, { additionalProperties: false });

export type ChatMessage = Static<typeof ChatMessageSchema>;
export type ChatReply = Static<typeof ChatReplySchema>;
