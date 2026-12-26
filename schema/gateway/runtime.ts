import { ChannelStatusSchema } from "#schema/channels/status.js";
import { Type, type Static } from "@sinclair/typebox";

export const GatewayConnectionSchema = Type.Object({
  pid: Type.Integer({ minimum: 1 }),
  port: Type.Integer({ minimum: 1, maximum: 65535 }),
  token: Type.String({ pattern: "^[A-Za-z0-9_-]{43}$" }),
}, { additionalProperties: false });

export const GatewayStatusSchema = Type.Object({
  label: Type.String(),
  channels: Type.Optional(Type.Record(Type.String(), ChannelStatusSchema)),
  starting: Type.Optional(Type.Boolean()),
  pid: Type.Integer({ minimum: 1 }),
}, { additionalProperties: false });

export type GatewayConnection = Static<typeof GatewayConnectionSchema>;
export type GatewayStatus = Static<typeof GatewayStatusSchema>;

export const StartupEventSchema = Type.Union([
  Type.Object({ kind: Type.Literal("authorize"), url: Type.String() }),
  Type.Object({ kind: Type.Literal("ready"), status: GatewayStatusSchema }),
  Type.Object({ kind: Type.Literal("error"), message: Type.String() }),
]);
export type StartupEvent = Static<typeof StartupEventSchema>;
