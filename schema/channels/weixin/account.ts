import { Type, type Static } from "@sinclair/typebox";

const required = Type.String({ pattern: "^\\S+$" });
export const WeixinAccountSchema = Type.Object({
  bot: required,
  owner: required,
  token: required,
  origin: required,
  cursor: Type.String(),
  recent: Type.Array(Type.String(), { maxItems: 128 }),
}, { additionalProperties: false });
export type WeixinAccount = Static<typeof WeixinAccountSchema>;

export const WeixinStatusSchema = Type.Union([
  Type.Literal("disabled"), Type.Literal("connecting"), Type.Literal("polling"),
  Type.Literal("retrying"), Type.Literal("login-required"), Type.Literal("storage-error"),
]);
export type WeixinStatus = Static<typeof WeixinStatusSchema>;
