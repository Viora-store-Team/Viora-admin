import { useEffect, useState } from "react";
import { History, MessagesSquare, RefreshCw } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Modal from "@/components/ui/Modal";
import Spinner from "@/components/ui/Spinner";
import { fetchChatMessages, type AdminChatMessage } from "@/lib/admin/chat";
import { mergeMessages } from "@/lib/admin/chatFormat";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/strings";
import ChatMessageBubble from "./ChatMessageBubble";

const copy = t.admin.chats;
type Direction = "older" | "newer";

interface Timeline {
  messages: AdminChatMessage[];
  hasOlder: boolean;
  hasNewer: boolean;
}

export default function ChatTranscript({ conversationId }: { conversationId: number }) {
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [initialError, setInitialError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState({ older: false, newer: false });
  const [pageError, setPageError] = useState("");
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void fetchChatMessages(conversationId, { limit: 30 }).then((response) => {
      if (!active) return;
      if (!response.success || !response.messages) {
        setInitialError(response.message || t.admin.common.loadFailed);
        return;
      }
      setTimeline({
        messages: mergeMessages([], response.messages),
        hasOlder: response.hasMore === true,
        hasNewer: false,
      });
    });

    return () => { active = false; };
  }, [conversationId, retry]);

  async function load(direction: Direction) {
    if (!timeline || pending[direction]) return;
    const beforeSeq = timeline.messages[0]?.seq;
    const afterSeq = timeline.messages.at(-1)?.seq ?? 0;
    if (direction === "older" && beforeSeq === undefined) return;

    setPageError("");
    setPending((current) => ({ ...current, [direction]: true }));
    const response = await fetchChatMessages(conversationId, {
      ...(direction === "older" ? { beforeSeq } : { afterSeq }),
      limit: 30,
    });
    setPending((current) => ({ ...current, [direction]: false }));

    if (!response.success || !response.messages) {
      setPageError(response.message || t.admin.common.loadFailed);
      return;
    }
    const page = response.messages;
    // Functional updates keep either response when older and newer requests overlap.
    setTimeline((current) => {
      if (!current) return current;
      return direction === "older"
        ? { ...current, messages: mergeMessages(page, current.messages), hasOlder: response.hasMore === true }
        : { ...current, messages: mergeMessages(current.messages, page), hasNewer: response.hasMore === true };
    });
  }

  return (
    <section aria-labelledby="chat-transcript-heading" className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <h2 id="chat-transcript-heading" className="font-bold text-heading">{copy.transcript}</h2>
        {timeline && (
          <Button
            variant="secondary"
            size="sm"
            loading={pending.newer}
            onClick={() => void load("newer")}
            icon={<RefreshCw className="size-4" aria-hidden="true" />}
          >
            {copy.refresh}
          </Button>
        )}
      </div>

      {initialError ? (
        <ErrorBanner message={initialError} onRetry={() => {
          setInitialError("");
          setRetry((attempt) => attempt + 1);
        }} />
      ) : !timeline ? <Spinner /> : (
        <>
          <ErrorBanner message={pageError} className="mb-3" />
          {timeline.hasOlder && (
            <div className="mb-4 text-center">
              <Button
                variant="secondary"
                size="sm"
                loading={pending.older}
                onClick={() => void load("older")}
                icon={<History className="size-4" aria-hidden="true" />}
              >
                {copy.loadOlder}
              </Button>
            </div>
          )}
          {timeline.messages.length === 0 ? (
            <EmptyState icon={MessagesSquare} title={copy.noMessages} />
          ) : (
            <ol aria-label={copy.transcript} className="space-y-3">
              {timeline.messages.map((message, index) => {
                const previous = timeline.messages[index - 1];
                const day = formatDate(message.createdAt);
                return (
                  <li key={message.seq}>
                    {(!previous || formatDate(previous.createdAt) !== day) && (
                      <div role="separator" aria-label={day} className="mb-3 flex items-center gap-3 text-xs text-text-secondary">
                        <span className="h-px flex-1 bg-border" />
                        <span className="rounded-full bg-surface-muted px-3 py-1">{day}</span>
                        <span className="h-px flex-1 bg-border" />
                      </div>
                    )}
                    <ChatMessageBubble message={message} onOpenImage={setImage} />
                  </li>
                );
              })}
            </ol>
          )}
          {timeline.hasNewer && <p role="status" className="mt-3 text-sm text-text-secondary">{copy.moreNewer}</p>}
        </>
      )}

      <Modal open={image !== null} onClose={() => setImage(null)} title={copy.messageImage} size="xl">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={copy.messageImage} className="mx-auto max-h-[70dvh] max-w-full rounded-xl object-contain" />
        )}
      </Modal>
    </section>
  );
}
