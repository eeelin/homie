# Weixin ClawBot private chat

Homie connects directly to the [Tencent iLink protocol](https://github.com/Tencent/openclaw-weixin/blob/main/docs/protocol.md).
The Gateway makes outbound HTTPS requests. No public webhook, OpenClaw
installation or separate bot process is required. This feature is opt-in.

## Connect one account

Use the alpha.4 candidate or a newer build with Node.js 24. For a source
checkout run `pnpm install --frozen-lockfile` and `pnpm run build`, then
replace `homie` below with `node dist/src/cli/index.js`.

1. Use a private terminal on the machine that will run the Gateway.
   Stop a running Gateway before changing the binding. Stopping clears
   in-memory conversations. Use a fresh profile for a mock-only trial.
2. Run the commands below. Scan the QR with your own Weixin account
   and confirm on the phone. If prompted, enter the phone PIN locally.
   Keep the QR and PIN private. An expired code requires a new login.

```sh
export HOMIE_HOME="$HOME/.config/homie-weixin-trial"
homie init
homie channels weixin login
homie gateway start
homie channels weixin status
```

3. Send `Hello` to the linked ClawBot in a private chat. Expect
   `[mock, turn 1] Hello` on a fresh mock profile. Ask `What day is it?`
   to exercise the clock. Send `/reset` to clear just this conversation.
   Run `homie chat` from the same shell to check the independent CLI session.

Use the same absolute `HOMIE_HOME` for later commands. Omit the export to
use the default profile. Both channels use the [configured model](chat.md).
Linking enables automatic replies while the Gateway runs. With an external
model, accepted message text and the private session history go to that
provider. Only link an account whose messages you want processed this way.

## Status and recovery

| Status | Action |
| --- | --- |
| disabled | Run login to link a profile. |
| linked, Gateway stopped | Start the Gateway to receive messages. |
| connecting | Waiting for the first long poll. |
| polling | The channel is active. |
| retrying | Check connectivity. Requests retry with backoff up to 30 seconds. A pending delivery blocks later messages. |
| login-required | Stop the Gateway, log in again and restart. |
| failed | Restart the Gateway and check the channel status again. |
| storage-error | Check the profile permissions and available disk space before restarting. |

To remove local access, run

```sh
homie gateway stop
homie channels weixin logout
```

Logout deletes the local binding. Manage remote access separately in Weixin.
Do not share `weixin.json`. This owner-only file holds the bot token, account
IDs, service origin, poll cursor and up to 128 recently delivered message ID
hashes. Keep one poller per account. Concurrent deployments may compete
for messages.

## Current limits

Only the scanning account's private text with a message identifier and
reply context is accepted. Group messages, media, bot echoes and other
senders are ignored. The model cannot select another recipient. There is
no proactive sending. The poll cursor advances after delivery. A retry uses
the same client ID. A crash between remote delivery and local checkpointing
can still cause a repeat. The Gateway forgets conversation history on restart.
