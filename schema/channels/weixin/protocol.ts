import { Type } from "@sinclair/typebox";

const field = Type.String({ minLength: 1, pattern: "\\S" });
export const ResultSchema = Type.Object({
  ret: Type.Optional(Type.Integer()),
  errcode: Type.Optional(Type.Integer()),
});

export const BindRequestSchema = Type.Object({ local_token_list: Type.Array(field) });
export const QrSchema = Type.Object({ qrcode: field, qrcode_img_content: field });
export const LoginSchema = Type.Object({
  status: field,
  redirect_host: Type.Optional(field),
  baseurl: Type.Optional(Type.String()),
  bot_token: Type.Optional(Type.String()),
  ilink_bot_id: Type.Optional(Type.String()),
  ilink_user_id: Type.Optional(Type.String()),
});

const metadata = Type.Object({ channel_version: field, bot_agent: field });
export const PollSchema = Type.Object({ get_updates_buf: Type.String(), base_info: metadata });
export const UpdatesSchema = Type.Object({
  get_updates_buf: Type.Optional(Type.String()),
  msgs: Type.Optional(Type.Array(Type.Unknown())),
  longpolling_timeout_ms: Type.Optional(Type.Integer()),
});

const textItem = Type.Object({ type: Type.Literal(1), text_item: Type.Object({ text: field }) });
export const DirectTextSchema = Type.Object({
  from_user_id: field,
  to_user_id: Type.Optional(Type.String()),
  group_id: Type.Optional(Type.Literal("")),
  message_type: Type.Literal(1),
  message_state: Type.Optional(Type.Union([Type.Literal(0), Type.Literal(2)])),
  message_id: Type.Optional(Type.Union([field, Type.Integer()])),
  client_id: Type.Optional(Type.String()),
  context_token: field,
  item_list: Type.Array(textItem, { minItems: 1 }),
});

export const ReplySchema = Type.Object({
  base_info: metadata,
  msg: Type.Object({
    from_user_id: Type.Literal(""),
    to_user_id: field,
    client_id: field,
    message_type: Type.Literal(2),
    message_state: Type.Literal(2),
    context_token: field,
    item_list: Type.Array(textItem, { minItems: 1 }),
  }),
});
