import assert from "node:assert/strict";
import { test } from "node:test";
import { Type } from "@sinclair/typebox";
import { ToolRegistry } from "#agent/tool-registry.js";
import { clockTool } from "#agent/tools/clock.js";

test("registration rejects duplicate names, malformed descriptors and missing schemas", () => {
  const registry = new ToolRegistry();
  const definition = clockTool();
  registry.register(definition);
  assert.throws(() => registry.register(definition), /Duplicate tool name/);
  assert.throws(() => registry.register({ ...definition, name: "bad name" }), /Invalid tool descriptor/);
  assert.throws(() => registry.register({ ...definition, name: "missing", outputSchema: undefined }), /Invalid tool schema/);
  assert.throws(() => registry.register({ ...definition, name: "array", inputSchema: Type.Array(Type.String()) }), /Invalid tool schema/);
});
