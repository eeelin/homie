import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Value } from "@sinclair/typebox/value";
import { ChatErrorSchema, ChatMessageSchema, ChatReplySchema } from "../../../schema/agent/api/chat.js";
import type { composeChatPreview } from "../../app/composition.js";

export function createChatServer(chat: ReturnType<typeof composeChatPreview>, token: string) {
  let busy = false;
  return createServer(async (request, response) => {
    const fail = (status: number, error: string) => sendJson(response, status, Value.Encode(ChatErrorSchema, { error }));
    if (request.headers.authorization !== `Bearer ${token}`) return fail(401, "Unauthorized.");
    if (request.url !== "/session/messages") return fail(404, "Route not found.");
    if (request.method !== "POST" && request.method !== "DELETE") {
      response.setHeader("Allow", "POST, DELETE");
      return fail(405, "Method not allowed.");
    }
    if (busy) return fail(409, "A message is already being processed.");
    if (request.method === "DELETE") {
      chat.reset();
      response.writeHead(204).end();
      return;
    }
    if (request.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
      return fail(415, "Expected application/json.");
    }
    busy = true;
    try {
      const message = await readJson(request);
      if (!Value.Check(ChatMessageSchema, message)) return fail(400, "Invalid chat message.");
      const reply = await chat.send(message);
      sendJson(response, 200, Value.Encode(ChatReplySchema, reply));
    } catch (error) {
      if (error instanceof InvalidBody) return fail(error.status, error.message);
      fail(502, error instanceof Error ? error.message : "Model request failed.");
    } finally {
      busy = false;
    }
  });
}

class InvalidBody extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;
    if (size > 128 * 1024) {
      request.resume();
      throw new InvalidBody(413, "Request body is too large.");
    }
    chunks.push(bytes);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new InvalidBody(400, "Invalid JSON.");
  }
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(JSON.stringify(payload));
}
