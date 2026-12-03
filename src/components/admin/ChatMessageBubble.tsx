import { ImageIcon, ShoppingBag, ZoomIn } from "lucide-react";
import Badge from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import type { AdminChatMessage } from "@/lib/admin/chat";
import { sideLabel } from "@/lib/admin/chatFormat";
import { formatPrice } from "@/lib/format";
import { t } from "@/lib/strings";

const copy = t.admin.chats;
const clock = new Intl.DateTimeFormat("ar-PS-u-nu-latn", { hour: "2-digit", minute: "2-digit" });

function ReplyQuote({ reply }: { reply: NonNullable<AdminChatMessage["replyTo"]> }) {
  return (
    <blockquote className="mb-3 flex items-center gap-3 rounded-lg border-s-2 border-primary bg-surface/75 p-2.5 text-sm">
      {reply.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={reply.imageUrl} alt="" loading="lazy" className="size-10 shrink-0 rounded-md object-cover" />
      )}
      <div className="min-w-0">
        <div className="text-xs font-bold text-primary">{sideLabel(reply.side)}</div>
        {reply.type === "IMAGE" && <div className="mt-0.5 text-text-secondary">{copy.image}</div>}
        <p dir="auto" className="line-clamp-2 text-start text-text-secondary [overflow-wrap:anywhere]">
          {reply.text ?? reply.productName ?? (reply.type === "IMAGE" ? null : copy.noPreview)}
        </p>
      </div>
    </blockquote>
  );
}

function ProductAttachment({ product }: { product: NonNullable<AdminChatMessage["product"]> }) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-surface p-2.5">
      {product.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.imageUrl} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover sm:size-14" />
      ) : (
        <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-surface-muted text-text-secondary sm:size-14">
          <ShoppingBag className="size-5" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0">
        <bdi className="block text-sm font-bold text-heading [overflow-wrap:anywhere]">{product.name}</bdi>
        {product.price !== null && <bdi className="text-xs font-bold text-primary">{formatPrice(product.price)}</bdi>}
        {(product.color || product.size) && (
          <div className="my-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-secondary">
            {product.color && (
              <span className="inline-flex max-w-full items-center gap-1.5">
                <span className="size-3 shrink-0 rounded-full border border-border" style={{ backgroundColor: product.color.hex }} aria-hidden="true" />
                <bdi className="[overflow-wrap:anywhere]">{product.color.name ?? product.color.hex}</bdi>
              </span>
            )}
            {product.size && <bdi className="[overflow-wrap:anywhere]">{product.size.name}</bdi>}
          </div>
        )}
        {!product.isAvailable && <Badge tone="warning">{copy.productUnavailable}</Badge>}
      </div>
    </div>
  );
}

export default function ChatMessageBubble({
  message,
  onOpenImage,
}: {
  message: AdminChatMessage;
  onOpenImage: (url: string) => void;
}) {
  const { side, replyTo, image, product, text, reactions, createdAt } = message;
  const store = side === "STORE";
  const time = new Date(createdAt);
  const emojis = [
    { side: "CUSTOMER" as const, emoji: reactions.customer },
    { side: "STORE" as const, emoji: reactions.store },
  ];

  return (
    <div className={cn("flex", store ? "justify-end" : "justify-start")}>
      <div className="min-w-0 max-w-[92%] sm:max-w-[85%] xl:max-w-[78%]">
        <article className={cn(
          "rounded-2xl border border-border/60 px-3 py-2.5 sm:px-4 sm:py-3",
          store ? "rounded-ee-sm bg-primary-soft" : "rounded-es-sm bg-surface-muted",
        )}>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <span className={cn("font-bold", store ? "text-primary" : "text-heading")}>{sideLabel(side)}</span>
            <time dateTime={createdAt} className="text-text-secondary">
              {Number.isNaN(time.getTime()) ? t.admin.common.none : clock.format(time)}
            </time>
          </div>

          {replyTo && <ReplyQuote reply={replyTo} />}
          {image && (
            <button
              type="button"
              aria-label={copy.enlargeImage}
              onClick={() => onOpenImage(image.url)}
              className="group relative block max-w-full overflow-hidden rounded-xl bg-surface outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary"
            >
              {/* عرض ثابت بنسبة الصورة: صورة صغيرة الأبعاد ما بتطلع نقطة، والكبيرة ما بتفلت */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={copy.messageImage} loading="lazy"
                className="max-h-64 w-56 max-w-full object-cover"
                style={image.width && image.height ? { aspectRatio: `${image.width} / ${image.height}` } : undefined} />
              <span className="absolute end-1.5 bottom-1.5 grid size-7 place-items-center rounded-md bg-surface text-heading shadow-card group-hover:text-primary">
                <ZoomIn className="size-4" aria-hidden="true" />
              </span>
            </button>
          )}
          {product && <ProductAttachment product={product} />}
          {text && (
            <p dir="auto" className={cn(
              "whitespace-pre-wrap text-start text-sm leading-relaxed text-heading [overflow-wrap:anywhere]",
              (image || product) && "mt-2",
            )}>
              {text}
            </p>
          )}
          {!text && !product && !image && message.type === "IMAGE" && (
            <span className="flex items-center gap-1.5 text-sm text-text-secondary">
              <ImageIcon className="size-4" aria-hidden="true" /> {copy.image}
            </span>
          )}
        </article>
        {(reactions.customer || reactions.store) && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {emojis.map(({ side: reactionSide, emoji }) => emoji && (
              <Badge key={reactionSide} className="border border-border bg-surface px-2 py-0.5">
                <span role="img" aria-label={copy.reactionBy(sideLabel(reactionSide), emoji)} title={sideLabel(reactionSide)}>{emoji}</span>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
