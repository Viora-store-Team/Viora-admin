"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import Spinner from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";
import { CROP_MAX_ZOOM, CROP_MIN_ZOOM, cropView, scalePan } from "@/lib/images/squareCrop";
import { fileFromCrop } from "@/lib/images/squareCropFile";
import { t } from "@/lib/strings";

/** الإطار من عرض المسرح — الباقي هامش معتّم بيبيّن شو انقص */
const FRAME_RATIO = 0.84;
const ZOOM_STEP = 0.2;
/** زوايا الإطار قريبة من مربع صفحة التصنيفات بالتطبيق */
const FRAME_RADIUS_RATIO = 0.12;

interface ImageCropperProps {
  file: File;
  /** الرفع شغّال برّا — بيقفل الأزرار */
  busy?: boolean;
  onCancel: () => void;
  /** بياخد الملف المقصوص (مربّع، أقصاه 1024) */
  onConfirm: (file: File) => void | Promise<void>;
}

/**
 * قص مربّع لصورة التصنيف: سحب للتحريك، عجلة/شريط/قرص للتكبير، والأسهم و+/-.
 * التطبيق بيعرض الصورة مربّعة بصفحة التصنيفات ودائرة بالرئيسية، فالدائرة
 * المنقّطة بتبيّن شو بيضل ظاهر هناك.
 */
export default function ImageCropper({ file, busy = false, onCancel, onConfirm }: ImageCropperProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ id: number; x: number; y: number; panX: number; panY: number } | null>(null);
  const pinch = useRef<{ dist: number; zoom: number; panX: number; panY: number } | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [stageSize, setStageSize] = useState(0);
  const [zoom, setZoom] = useState(CROP_MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [dragging, setDragging] = useState(false);

  // أحدث قيم للمستمعين اللي ما بيتجددوا مع كل رندر (العجلة والسحب)
  const live = useRef({ zoom, pan, image, stageSize });
  useEffect(() => {
    live.current = { zoom, pan, image, stageSize };
  });

  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setPreviewUrl(url);
      setImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setError(t.admin.categories.cropReadFailed);
    };
    img.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageSize(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /** بيرجّع العرض المضبوط (التكبير والسحب ضمن الحدود) أو null قبل ما تنحمّل الصورة */
  const viewFor = useCallback((nextZoom: number, panX: number, panY: number) => {
    const { image: img, stageSize: size } = live.current;
    if (!img) return null;
    return cropView({
      imageWidth: img.naturalWidth,
      imageHeight: img.naturalHeight,
      frameSize: size * FRAME_RATIO,
      zoom: nextZoom,
      panX,
      panY,
    });
  }, []);

  const commitZoom = useCallback(
    (nextZoom: number, fromZoom: number, fromPan: { x: number; y: number }) => {
      const target = Math.min(CROP_MAX_ZOOM, Math.max(CROP_MIN_ZOOM, nextZoom));
      const from = fromZoom > 0 ? fromZoom : target;
      const next = viewFor(target, scalePan(fromPan.x, from, target), scalePan(fromPan.y, from, target));
      if (!next) return;
      setZoom(next.zoom);
      setPan({ x: next.panX, y: next.panY });
    },
    [viewFor],
  );

  // العجلة لازم passive:false عشان ما تمرّر الصفحة وهو بيكبّر
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !image) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const from = live.current.zoom;
      commitZoom(from * (event.deltaY < 0 ? 1.06 : 1 / 1.06), from, live.current.pan);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [commitZoom, image]);

  const locked = !image || busy || exporting;
  const frameSize = stageSize * FRAME_RATIO;
  const frameOrigin = (stageSize - frameSize) / 2;
  const view = image && frameSize > 0 ? cropView({
    imageWidth: image.naturalWidth,
    imageHeight: image.naturalHeight,
    frameSize,
    zoom,
    panX: pan.x,
    panY: pan.y,
  }) : null;

  const movePan = (panX: number, panY: number) => {
    const next = viewFor(live.current.zoom, panX, panY);
    if (next) setPan({ x: next.panX, y: next.panY });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // السحب بيكمل حتى لو المتصفح رفض يثبّت المؤشر
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
    const { zoom: z, pan: p } = live.current;
    if (pointers.current.size >= 2) {
      drag.current = null;
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: z, panX: p.x, panY: p.y };
      return;
    }
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: p.x, panY: p.y };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const start = pinch.current;
    if (pointers.current.size >= 2 && start && start.dist > 0) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      commitZoom(start.zoom * (dist / start.dist), start.zoom, { x: start.panX, y: start.panY });
      return;
    }

    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    movePan(current.panX + (event.clientX - current.x), current.panY + (event.clientY - current.y));
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (drag.current?.id === event.pointerId) drag.current = null;
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (locked) return;
    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      const step = event.shiftKey ? 32 : 12;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      movePan(live.current.pan.x + dx, live.current.pan.y + dy);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      commitZoom(zoom + ZOOM_STEP, zoom, pan);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      commitZoom(zoom - ZOOM_STEP, zoom, pan);
    }
  };

  const confirm = async () => {
    if (!image || !view || locked) return;
    setExporting(true);
    setError("");
    let cropped: File;
    try {
      cropped = await fileFromCrop(image, file.name, file.type, view.crop);
    } catch {
      setError(t.admin.categories.cropFailed);
      setExporting(false);
      return;
    }
    setExporting(false);
    await onConfirm(cropped);
  };

  const radius = frameSize * FRAME_RADIUS_RATIO;

  return (
    <div className="space-y-3">
      <p className="text-xs text-text-secondary">{t.admin.categories.cropHint}</p>

      <div
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label={t.admin.categories.cropStage}
        data-autofocus
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        dir="ltr"
        className={cn(
          "relative mx-auto aspect-square w-full max-w-[22rem] touch-none select-none overflow-hidden rounded-xl bg-heading outline-none focus-visible:ring-2 focus-visible:ring-primary",
          dragging ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        <span className="sr-only">{t.admin.categories.cropKeys}</span>
        {previewUrl && view && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              left: frameOrigin + view.imageLeft,
              top: frameOrigin + view.imageTop,
              width: view.imageWidth,
              height: view.imageHeight,
            }}
          />
        )}
        {frameSize > 0 && (
          <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
            <defs>
              <mask id="category-crop-mask">
                <rect width="100%" height="100%" fill="white" />
                <rect x={frameOrigin} y={frameOrigin} width={frameSize} height={frameSize} rx={radius} fill="black" />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="var(--color-heading)" opacity={0.68} mask="url(#category-crop-mask)" />
            <rect x={frameOrigin} y={frameOrigin} width={frameSize} height={frameSize} rx={radius} fill="none" stroke="var(--color-on-primary)" strokeWidth={2} />
            <circle cx={stageSize / 2} cy={stageSize / 2} r={frameSize / 2} fill="none" stroke="var(--color-on-primary)" strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="6 5" />
          </svg>
        )}
        {!image && !error && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner variant="inline" className="size-6 text-on-primary" />
          </div>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-[22rem] items-center gap-3">
        <IconButton
          label={t.admin.categories.zoomOut}
          icon={<Minus className="size-4" aria-hidden="true" />}
          size="sm"
          disabled={locked || zoom <= CROP_MIN_ZOOM}
          onClick={() => commitZoom(zoom - ZOOM_STEP, zoom, pan)}
        />
        <input
          type="range"
          min={CROP_MIN_ZOOM}
          max={CROP_MAX_ZOOM}
          step={0.01}
          value={zoom}
          dir="ltr"
          aria-label={t.admin.categories.zoom}
          disabled={locked}
          onChange={(e) => commitZoom(Number(e.target.value), zoom, pan)}
          className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
        />
        <IconButton
          label={t.admin.categories.zoomIn}
          icon={<Plus className="size-4" aria-hidden="true" />}
          size="sm"
          disabled={locked || zoom >= CROP_MAX_ZOOM}
          onClick={() => commitZoom(zoom + ZOOM_STEP, zoom, pan)}
        />
      </div>

      {error && <p role="alert" className="text-xs text-danger">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={busy || exporting}>
          {t.common.cancel}
        </Button>
        <Button size="sm" onClick={() => void confirm()} disabled={!view || locked} loading={busy || exporting}>
          {busy ? t.admin.categories.uploadingImage : t.admin.categories.cropConfirm}
        </Button>
      </div>
    </div>
  );
}
