"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowRightLeft, ChevronDown, MessagesSquare, ShieldAlert } from "lucide-react";
import ChatAttemptsPanel from "@/components/admin/ChatAttemptsPanel";
import ChatTranscript from "@/components/admin/ChatTranscript";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Spinner from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { fetchChatConversation, type AdminChatConversation } from "@/lib/admin/chat";
import { formatDate, formatNumber } from "@/lib/format";
import { t } from "@/lib/strings";

const copy = t.admin.chats;

function BackToConversations() {
  return (
    <Link href="/chats" className="inline-flex w-fit items-center gap-2 rounded-lg text-sm font-medium text-primary hover:underline">
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.backToConversations}
    </Link>
  );
}

function ConversationNotFound() {
  return (
    <div className="rounded-2xl border border-border bg-surface">
      <EmptyState icon={MessagesSquare} title={copy.conversationNotFound} action={<BackToConversations />} />
    </div>
  );
}

function ConversationHeader({ conversation }: { conversation: AdminChatConversation }) {
  return (
    <header className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <MessagesSquare className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-bold text-heading sm:text-xl">
          <Link href={`/stores/${conversation.store.id}`} className="min-w-0 [overflow-wrap:anywhere] hover:text-primary hover:underline">
            <bdi>{conversation.store.name}</bdi>
          </Link>
          <ArrowRightLeft className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
          <Link href={`/users/${conversation.customer.id}`} className="min-w-0 [overflow-wrap:anywhere] hover:text-primary hover:underline">
            <bdi>{conversation.customer.name}</bdi>
          </Link>
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {copy.startedAt} <time dateTime={conversation.createdAt}>{formatDate(conversation.createdAt)}</time>
        </p>
      </div>
    </header>
  );
}

function ConversationAttempts({ conversationId, count }: { conversationId: number; count: number }) {
  const [expanded, setExpanded] = useState(false);
  const title = (
    <>
      <ShieldAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
      <span>{copy.attempts}</span>
      <Badge tone="warning" className="px-2">{formatNumber(count)}</Badge>
    </>
  );

  return (
    <aside className="min-w-0 self-start rounded-2xl border border-border bg-surface lg:order-last">
      <h2 className="hidden flex-wrap items-center gap-2 border-b border-border px-4 py-3 font-bold text-heading lg:flex">
        {title}
      </h2>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="conversation-contact-attempts"
        onClick={() => setExpanded((open) => !open)}
        className="flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-start text-sm font-bold text-heading lg:hidden"
      >
        {title}
        <ChevronDown className={cn("ms-auto size-4 shrink-0 text-text-secondary transition-transform", expanded && "rotate-180")} aria-hidden="true" />
      </button>
      <div id="conversation-contact-attempts" className={cn("px-3 pb-3 lg:block lg:pt-3", !expanded && "hidden")}>
        <ChatAttemptsPanel conversationId={conversationId} />
      </div>
    </aside>
  );
}

function ConversationDetail({ id }: { id: number }) {
  const [response, setResponse] = useState<Awaited<ReturnType<typeof fetchChatConversation>>>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchChatConversation(id).then((result) => {
      if (active) setResponse(result);
    });
    return () => { active = false; };
  }, [id, retry]);

  if (response?.status === 404) return <ConversationNotFound />;
  const conversation = response?.success ? response.conversation : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackToConversations />
      {conversation ? <ConversationHeader conversation={conversation} /> : !response ? <Spinner /> : (
        <ErrorBanner message={response.message || t.admin.common.loadFailed} onRetry={() => {
          setResponse(undefined);
          setRetry((attempt) => attempt + 1);
        }} />
      )}
      {/* Start all three reads together, while keeping details hidden until the header resolves. */}
      {(!response || conversation) && (
        <div className={cn(
          "min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,33%)]",
          conversation ? "grid" : "hidden",
        )}>
          <ConversationAttempts conversationId={id} count={conversation?.contactAttemptCount ?? 0} />
          <ChatTranscript conversationId={id} />
        </div>
      )}
    </div>
  );
}

export default function AdminChatConversationPage() {
  const { id } = useParams<{ id: string }>();
  const numericId = /^\d+$/.test(id) ? Number(id) : NaN;
  return Number.isSafeInteger(numericId) && numericId > 0
    ? <ConversationDetail key={numericId} id={numericId} />
    : <ConversationNotFound />;
}
