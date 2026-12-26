import { Type, type Static } from "@sinclair/typebox";

export const ChannelStatusSchema = Type.Union([
  Type.Literal("failed"), Type.Literal("disabled"), Type.Literal("connecting"), Type.Literal("polling"),
  Type.Literal("retrying"), Type.Literal("login-required"), Type.Literal("storage-error"),
]);
export type ChannelStatus = Static<typeof ChannelStatusSchema>;
