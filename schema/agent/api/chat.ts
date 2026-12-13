import { Type, type Static } from "@sinclair/typebox";

export const ChatMessageSchema = Type.Object({
  text: Type.String({ pattern: "\\S", maxLength: 16_384 }),
}, { additionalProperties: false });

export const ChatReplySchema = Type.Object({ text: Type.String() }, { additionalProperties: false });
export const ChatErrorSchema = Type.Object({ error: Type.String() }, { additionalProperties: false });

export type ChatMessage = Static<typeof ChatMessageSchema>;
export type ChatReply = Static<typeof ChatReplySchema>;
