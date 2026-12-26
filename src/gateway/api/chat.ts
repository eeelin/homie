import type { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Value } from "@sinclair/typebox/value";
import { ChatErrorSchema, ChatMessageSchema, ChatReplySchema } from "#schema/agent/api/chat.js";
import { GatewayStatusSchema, type GatewayStatus } from "#schema/gateway/runtime.js";
import type { RunTrace } from "#schema/agent/run-trace.js";
import type { TurnQueue } from "../turn-queue.js";
import type { ChatOperations } from "../chat-session.js";

interface GatewayApi {
  turns: TurnQueue;
  getChat(): ChatOperations | undefined;
  token: string;
  status: GatewayStatus;
  stop(): Promise<void>;
  trace: AsyncLocalStorage<RunTrace[]>;
}

export function createChatApi({ turns, getChat, token, status, stop, trace }: GatewayApi) {
  let busy = false;
  let stopping = false;
  return createServer(async (request, response) => {
    const events = request.headers["x-homie-trace"] === "1" ? [] as RunTrace[] : undefined;
    const diagnostic = events ? { trace: events } : {};
    const fail = (code: number, error: string) =>
      sendJson(response, code, Value.Encode(ChatErrorSchema, { error, ...diagnostic }));
    if (request.headers.authorization !== `Bearer ${token}`) return fail(401, "Unauthorized.");
    if (stopping) return fail(503, "Gateway is stopping.");
    if (request.url === "/gateway") {
      if (request.method === "GET") return sendJson(response, 200, Value.Encode(GatewayStatusSchema, status));
      if (request.method !== "DELETE") {
        response.setHeader("Allow", "GET, DELETE");
        return fail(405, "Method not allowed.");
      }
      if (busy) return fail(409, "A message is already being processed.");
      stopping = true;
      try {
        await stop();
        response.writeHead(204, { Connection: "close" }).end();
      } catch {
        fail(500, "Gateway shutdown failed.");
      }
      return;
    }
    if (request.url !== "/session/messages") return fail(404, "Route not found.");
    const chat = getChat();
    if (!chat) return fail(503, "Gateway is still starting.");
    if (request.method !== "POST" && request.method !== "DELETE") {
      response.setHeader("Allow", "POST, DELETE");
      return fail(405, "Method not allowed.");
    }
    if (busy || turns.busy) return fail(409, "A message is already being processed.");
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
      const reply = await turns.run(() => events ? trace.run(events, () => chat.send(message)) : chat.send(message));
      sendJson(response, 200, Value.Encode(ChatReplySchema, { ...reply, ...diagnostic }));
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
