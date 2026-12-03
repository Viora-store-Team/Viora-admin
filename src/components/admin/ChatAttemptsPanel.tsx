import Link from "next/link";
import { ChevronLeft, ShieldAlert } from "lucide-react";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Pagination from "@/components/ui/Pagination";
import Spinner from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import {
  fetchChatAttempts, fetchChatAttemptStores,
  type AdminChatAttempt, type AdminChatAttemptStore, type ChatParty,
} from "@/lib/admin/chat";
import { attemptKindLabel, sideLabel } from "@/lib/admin/chatFormat";
import { useAdminList } from "@/lib/admin/useAdminList";
import type { ApiResponse } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { t } from "@/lib/strings";

const copy = t.admin.chats;

export default function ChatAttemptsPanel({
  storeId,
  conversationId,
}: {
  storeId?: number;
  conversationId?: number;
}) {
  const list = useAdminList<AdminChatAttempt>({
    fetcher: ({ page }) => fetchChatAttempts({ page, storeId, conversationId }),
    select: (response) => response.attempts as AdminChatAttempt[] | undefined,
    initialFilters: { scope: `${storeId ?? ""}/${conversationId ?? ""}` },
  });

  if (list.loading) return <Spinner />;
  if (list.error) {
    return (
      <ErrorBanner
        message={list.unauthorized ? t.admin.common.sessionInvalid : list.error}
        onRetry={list.unauthorized ? undefined : list.reload}
      />
    );
  }
  if (list.rows.length === 0) return <EmptyState icon={ShieldAlert} title={copy.noAttempts} />;

  return (
    <>
      <ul className="grid gap-3">
        {list.rows.map((attempt) => {
          const details = (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={attempt.senderSide === "STORE" ? "primary" : "neutral"}>
                  {sideLabel(attempt.senderSide)}
                </Badge>
                {attempt.kinds.map((kind) => (
                  <Badge key={kind} tone="warning" className="max-w-full whitespace-normal [overflow-wrap:anywhere]">
                    {attemptKindLabel(kind)}
                  </Badge>
                ))}
              </div>
              <p dir="auto" className="my-2 whitespace-pre-wrap text-start text-sm leading-relaxed text-heading [overflow-wrap:anywhere]">
                {attempt.text}
              </p>
              <time dateTime={attempt.createdAt} className="block text-xs text-text-secondary">
                {formatDateTime(attempt.createdAt)}
              </time>
            </>
          );

          return (
            <li key={attempt.id} className="min-w-0 rounded-xl border border-border bg-surface">
              {conversationId !== undefined ? (
                <div className="p-3">{details}</div>
              ) : (
                <Link href={`/chats/${attempt.conversationId}`} className="block rounded-xl p-3 transition-colors hover:bg-surface-muted">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <p className="min-w-0 text-sm font-bold text-heading [overflow-wrap:anywhere]">
                      <bdi>{attempt.store.name}</bdi> · <bdi>{attempt.customer.name}</bdi>
                    </p>
                    <ChevronLeft className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                  </div>
                  {details}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {list.pagination && <Pagination pagination={list.pagination} onChange={list.changePage} />}
    </>
  );
}

export function ChatAttemptStores({
  selectedId,
  onSelect,
}: {
  selectedId?: number;
  onSelect: (store: ChatParty) => void;
}) {
  const list = useAdminList<AdminChatAttemptStore>({
    fetcher: ({ page }) => fetchChatAttemptStores({ page }),
    select: (response: ApiResponse) => response.stores as AdminChatAttemptStore[] | undefined,
  });

  return (
    <section aria-labelledby="chat-ranked-stores" className="min-w-0 self-start rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 id="chat-ranked-stores" className="mb-3 font-bold text-heading">{copy.rankedStores}</h2>
      {list.loading ? <Spinner /> : list.error ? (
        <ErrorBanner
          message={list.unauthorized ? t.admin.common.sessionInvalid : list.error}
          onRetry={list.unauthorized ? undefined : list.reload}
        />
      ) : list.rows.length === 0 ? (
        <EmptyState icon={ShieldAlert} title={copy.noRankedStores} />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {list.rows.map(({ store, attempts, lastAttemptAt }) => (
              <li key={store.id} className="py-1">
                <button
                  type="button"
                  aria-pressed={selectedId === store.id}
                  onClick={() => onSelect(store)}
                  className={cn(
                    "flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-start transition-colors hover:bg-primary-subtle",
                    selectedId === store.id && "bg-primary-soft",
                  )}
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <bdi className="block text-sm font-bold text-heading">{store.name}</bdi>
                    <time dateTime={lastAttemptAt} className="mt-0.5 block text-xs text-text-secondary">{formatDateTime(lastAttemptAt)}</time>
                  </span>
                  <Badge tone="warning">{copy.attemptCount(formatNumber(attempts))}</Badge>
                </button>
              </li>
            ))}
          </ul>
          {list.pagination && <Pagination pagination={list.pagination} onChange={list.changePage} />}
        </>
      )}
    </section>
  );
}
