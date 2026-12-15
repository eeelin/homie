import { Type } from "@sinclair/typebox";

export const ClockInputSchema = Type.Object({}, { additionalProperties: false });
export const ClockOutputSchema = Type.Object({
  utc: Type.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$" }),
}, { additionalProperties: false });
