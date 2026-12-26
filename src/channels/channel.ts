import type { ChannelStatus } from "#schema/channels/status.js";
import type { PrivateTextChannel } from "./chat.js";

export interface LoginPrompt {
  display(content: string): void;
  pin(signal: AbortSignal): Promise<string>;
}

export interface Channel {
  readonly id: string;
  readonly label: string;
  linked(home: string): Promise<boolean>;
  login(home: string, prompt: LoginPrompt): Promise<void>;
  logout(home: string): Promise<void>;
  run(home: string, chat: PrivateTextChannel, signal: AbortSignal, status: (value: ChannelStatus) => void): Promise<void>;
}
