"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MessagesSquare, X } from "lucide-react";
import ChatAttemptsPanel, { ChatAttemptStores } from "@/components/admin/ChatAttemptsPanel";
import ChatConversationsTable from "@/components/admin/ChatConversationsTable";
import EmptyState from "@/components/ui/EmptyState";
import ErrorBanner from "@/components/ui/ErrorBanner";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import SearchInput from "@/components/ui/SearchInput";
import Spinner from "@/components/ui/Spinner";
import Tabs from "@/components/ui/Tabs";
import Toggle from "@/components/ui/Toggle";
import { fetchChatConversations, type AdminChatConversation, type ChatParty } from "@/lib/admin/chat";
import { useAdminList } from "@/lib/admin/useAdminList";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/strings";

const copy = t.admin.chats;
const tabs = [
  { key: "conversations", label: t.admin.nav.chats },
  { key: "attempts", label: copy.attempts },
];

function filterId(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label={copy.removeFilter(label)}
      onClick={onRemove}
      className="inline-flex max-w-full items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-start text-xs font-medium text-primary hover:bg-primary-subtle"
    >
      <span dir="auto" className="[overflow-wrap:anywhere]">{label}</span>
      <X className="size-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

function Conversations({
  storeId,
  customerId,
  removeFilter,
}: {
  storeId?: number;
  customerId?: number;
  removeFilter: (field: "storeId" | "customerId") => void;
}) {
  const router = useRouter();
  const list = useAdminList<AdminChatConversation>({
    fetcher: ({ page, q, filters }) => fetchChatConversations({
      storeId, customerId, page, q, hasAttempts: filters.hasAttempts === "true",
    }),
    select: (response) => response.conversations as AdminChatConversation[] | undefined,
    initialFilters: { storeId: String(storeId ?? ""), customerId: String(customerId ?? ""), hasAttempts: "" },
  });
  const [searchError, setSearchError] = useState(false);
  const first = list.rows[0];
  const hasAttempts = list.filters.hasAttempts === "true";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={list.q} debounceMs={300} placeholder={copy.search} onChange={(value) => {
          const length = value.trim().length;
          const invalid = length === 1 || length > 100;
          setSearchError(invalid);
          if (!invalid) list.changeQuery(value);
        }} />
        <div className="flex h-12 items-center gap-2.5 rounded-xl border border-border bg-surface px-3 text-sm text-heading">
          <Toggle checked={hasAttempts} label={copy.hasAttempts} onChange={(checked) => list.changeFilter("hasAttempts", checked ? "true" : "")} />
          <span>{copy.hasAttempts}</span>
        </div>
      </div>
      {searchError && <p role="status" className="text-sm text-text-secondary">{copy.searchLength}</p>}
      {(storeId || customerId) && (
        <div className="flex flex-wrap gap-2">
          {storeId && <FilterChip label={copy.storeFilter(first?.store.name ?? formatNumber(storeId))} onRemove={() => removeFilter("storeId")} />}
          {customerId && <FilterChip label={copy.customerFilter(first?.customer.name ?? formatNumber(customerId))} onRemove={() => removeFilter("customerId")} />}
        </div>
      )}

      <ErrorBanner
        message={list.unauthorized ? t.admin.common.sessionInvalid : list.error}
        onRetry={list.unauthorized ? undefined : list.reload}
      />
      {list.loading ? <Spinner /> : list.error ? null : list.rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface">
          <EmptyState
            icon={MessagesSquare}
            title={list.isFiltered || storeId || customerId ? t.admin.common.noResults : copy.noConversations}
          />
        </div>
      ) : (
        <>
          <ChatConversationsTable conversations={list.rows} onOpen={(id) => router.push(`/chats/${id}`)} />
          {list.pagination && <Pagination pagination={list.pagination} onChange={list.changePage} />}
        </>
      )}
    </div>
  );
}

function Attempts({ initialStoreId }: { initialStoreId?: number }) {
  const [store, setStore] = useState<ChatParty | undefined>(() => initialStoreId
    ? { id: initialStoreId, name: formatNumber(initialStoreId) }
    : undefined);

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <ChatAttemptStores selectedId={store?.id} onSelect={(next) => setStore((selected) => selected?.id === next.id ? undefined : next)} />
      <section aria-labelledby="chat-recent-attempts" className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <h2 id="chat-recent-attempts" className="mb-3 font-bold text-heading">{copy.recentAttempts}</h2>
        {store && <div className="mb-3"><FilterChip label={copy.storeFilter(store.name)} onRemove={() => setStore(undefined)} /></div>}
        <ChatAttemptsPanel key={store?.id ?? "all"} storeId={store?.id} />
      </section>
    </div>
  );
}

function ChatMonitor() {
  const router = useRouter();
  const params = useSearchParams();
  const storeId = filterId(params.get("storeId"));
  const customerId = filterId(params.get("customerId"));
  const tab = params.get("tab") === "attempts" ? "attempts" : "conversations";

  function updateUrl(field: string, value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value);
    else next.delete(field);
    router.push(next.size ? `/chats?${next}` : "/chats", { scroll: false });
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PageHeader title={t.admin.nav.chats} subtitle={copy.subtitle} />
      <Tabs items={tabs} active={tab} onChange={(next) => updateUrl("tab", next === "attempts" ? next : undefined)} />
      {tab === "attempts" ? <Attempts key={storeId} initialStoreId={storeId} /> : (
        <Conversations key={`${storeId}/${customerId}`} storeId={storeId} customerId={customerId} removeFilter={updateUrl} />
      )}
    </div>
  );
}

export default function AdminChatsPage() {
  return <Suspense fallback={<Spinner />}><ChatMonitor /></Suspense>;
}
