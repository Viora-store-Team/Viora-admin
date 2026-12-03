import { t } from "@/lib/strings";
import type { AdminChatMessage, ChatSide } from "./chat";

const kindLabels = new Map(Object.entries(t.admin.chats.kinds));

export function attemptKindLabel(kind: string): string {
  return kindLabels.get(kind) ?? kind;
}

export function sideLabel(side: ChatSide): string {
  return t.admin.chats.sides[side];
}

export function mergeMessages(a: AdminChatMessage[], b: AdminChatMessage[]): AdminChatMessage[] {
  const bySequence = new Map(a.map((message) => [message.seq, message]));
  for (const message of b) bySequence.set(message.seq, message);
  return [...bySequence.values()].sort((left, right) => left.seq - right.seq);
}
