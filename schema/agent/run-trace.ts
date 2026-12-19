import { Type, type Static } from "@sinclair/typebox";

export const TraceIdSchema = Type.String({
  pattern: "^[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}$",
});

const common = {
  runId: TraceIdSchema,
  step: Type.Integer({ minimum: 0 }),
  elapsedMs: Type.Integer({ minimum: 0 }),
};
const closed = { additionalProperties: false };

export const RunTraceSchema = Type.Union([
  Type.Object({ ...common, event: Type.Literal("run.start"), eventId: Type.Optional(TraceIdSchema) }, closed),
  Type.Object({ ...common, event: Type.Literal("model.start") }, closed),
  Type.Object({
    ...common, event: Type.Literal("tool.start"),
    tool: Type.Optional(Type.String({ pattern: "^[a-zA-Z0-9_-]{1,64}$" })),
  }, closed),
  Type.Object({ ...common, event: Type.Literal("tool.end") }, closed),
  Type.Object({
    ...common, event: Type.Literal("run.end"),
    outcome: Type.Union([
      Type.Literal("reply"), Type.Literal("waiting"), Type.Literal("yield"),
      Type.Literal("step_limit"), Type.Literal("deadline"), Type.Literal("tool_timeout"),
      Type.Literal("cancelled"), Type.Literal("error"),
    ]),
  }, closed),
]);

export type RunTrace = Static<typeof RunTraceSchema>;
