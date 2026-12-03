import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, MessagesSquare } from "lucide-react";
import Badge from "@/components/ui/Badge";
import { TableShell, Td, Thead, Tr } from "@/components/ui/Table";
import type { AdminChatConversation } from "@/lib/admin/chat";
import { sideLabel } from "@/lib/admin/chatFormat";
import { formatDateTime, formatNumber } from "@/lib/format";
import { t } from "@/lib/strings";

const copy = t.admin.chats;
const columns = [copy.sides.STORE, copy.sides.CUSTOMER, copy.preview, copy.activity, copy.attempts];
const relativeTime = new Intl.RelativeTimeFormat("ar-PS-u-nu-latn", { numeric: "auto" });

const minutesPerDay = 24 * 60;
const relativeUnits = [
  ["year", 365 * minutesPerDay],
  ["month", 30 * minutesPerDay],
  ["day", minutesPerDay],
  ["hour", 60],
  ["minute", 1],
] as const;

function ActivityTime({ at, now }: { at: string; now: number }) {
  const elapsed = (Date.parse(at) - now) / 60_000;
  const [unit, minutes] = relativeUnits.find(([, minutes]) => Math.abs(elapsed) >= minutes) ?? ["minute", 1];
  const label = Number.isFinite(elapsed)
    ? relativeTime.format(Math.round(elapsed / minutes) || 0, unit)
    : t.admin.common.none;
  return <time dateTime={at} title={formatDateTime(at)}>{label}</time>;
}

function Preview({ lastMessage }: Pick<AdminChatConversation, "lastMessage">) {
  if (!lastMessage) return <span className="text-text-secondary">{copy.attemptsOnly}</span>;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <Badge tone={lastMessage.side === "STORE" ? "primary" : "neutral"} className="px-2 py-0.5">
        {sideLabel(lastMessage.side)}
      </Badge>
      <bdi className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{lastMessage.preview ?? copy.noPreview}</bdi>
    </div>
  );
}

function AttemptCount({ count }: { count: number }) {
  return count > 0
    ? <Badge tone="warning">{copy.attemptCount(formatNumber(count))}</Badge>
    : null;
}

export default function ChatConversationsTable({
  conversations,
  onOpen,
}: {
  conversations: AdminChatConversation[];
  onOpen: (id: number) => void;
}) {
  const [now] = useState(Date.now);

  return (
    <>
      <div className="hidden md:block">
        <TableShell minWidth="table-fixed">
          <Thead columns={columns} />
          <tbody className="divide-y divide-border">
            {conversations.map(({ id, store, customer, lastMessage, lastContactAttemptAt, createdAt, contactAttemptCount }) => (
              <Tr key={id} onClick={() => onOpen(id)}>
                <Td className="font-bold text-heading [overflow-wrap:anywhere]"><bdi>{store.name}</bdi></Td>
                <Td className="[overflow-wrap:anywhere]"><bdi>{customer.name}</bdi></Td>
                <Td><Preview lastMessage={lastMessage} /></Td>
                <Td className="text-xs text-text-secondary">
                  <ActivityTime at={lastMessage?.at ?? lastContactAttemptAt ?? createdAt} now={now} />
                </Td>
                <Td><AttemptCount count={contactAttemptCount} /></Td>
              </Tr>
            ))}
          </tbody>
        </TableShell>
      </div>

      <ul className="grid gap-3 md:hidden">
        {conversations.map(({ id, store, customer, lastMessage, lastContactAttemptAt, createdAt, contactAttemptCount }) => (
          <li key={id}>
            <Link href={`/chats/${id}`} className="block rounded-2xl border border-border bg-surface p-4 transition-colors hover:bg-primary-subtle">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <MessagesSquare className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                  <bdi className="block font-bold text-heading">{store.name}</bdi>
                  <bdi className="mt-0.5 block text-text-secondary">{customer.name}</bdi>
                </div>
                <ChevronLeft className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
              </div>
              <div className="mt-3 border-t border-border pt-3 text-sm">
                <Preview lastMessage={lastMessage} />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                  <ActivityTime at={lastMessage?.at ?? lastContactAttemptAt ?? createdAt} now={now} />
                  <AttemptCount count={contactAttemptCount} />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
