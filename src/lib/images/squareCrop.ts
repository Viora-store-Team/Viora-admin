/*
  حساب قص مربّع لصورة (صورة التصنيف) — منطق صافي بلا DOM عشان ينفحص بوحدات.
  الإطار ثابت والصورة هي اللي بتتحرك: التكبير 1 بيغطّي الإطار كامل بلا فراغ،
  والسحب بيوقف عند حافة الصورة. منقول من قص شعار المتجر بـ Viora-Dashboard.
*/

/** أقصى تكبير فوق تغطية الإطار. 4 يعني المربع الظاهر ربع ضلع الصورة. */
export const CROP_MIN_ZOOM = 1;
export const CROP_MAX_ZOOM = 4;
/** ضلع الملف الناتج — التطبيق بيعرض صورة التصنيف أصغر من هيك بكتير */
export const CROP_OUTPUT_MAX = 1024;

export interface CropInput {
  imageWidth: number;
  imageHeight: number;
  frameSize: number;
  zoom: number;
  panX: number;
  panY: number;
}

export interface CropRect {
  x: number;
  y: number;
  size: number;
}

export interface CropView {
  zoom: number;
  panX: number;
  panY: number;
  /** الجزء الظاهر بإحداثيات الصورة الأصلية */
  crop: CropRect;
  /** موقع وحجم الصورة المعروضة بالنسبة لزاوية الإطار */
  imageLeft: number;
  imageTop: number;
  imageWidth: number;
  imageHeight: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** بيحافظ على نفس نقطة الصورة تحت وسط الإطار لما يتغير التكبير */
export function scalePan(pan: number, fromZoom: number, toZoom: number) {
  if (!(fromZoom > 0) || !Number.isFinite(pan) || !Number.isFinite(toZoom)) return 0;
  return pan * (toZoom / fromZoom);
}

/** ضلع الملف الناتج: حجم الجزء الظاهر بلا تكبير اصطناعي، وبسقف 1024 */
export function cropOutputSize(sourceSize: number) {
  if (!(sourceSize > 0) || !Number.isFinite(sourceSize)) return 1;
  return Math.max(1, Math.min(CROP_OUTPUT_MAX, Math.floor(sourceSize)));
}

/** PNG وWebP بيضلّوا زي ما هم (ممكن فيهم شفافية)، والباقي JPEG */
export function cropMime(sourceType: string): "image/png" | "image/webp" | "image/jpeg" {
  if (sourceType === "image/png") return "image/png";
  if (sourceType === "image/webp") return "image/webp";
  return "image/jpeg";
}

const FILE_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/webp": ".webp",
  "image/jpeg": ".jpg",
};

export function cropFileName(originalName: string, type: string) {
  const base = originalName.replace(/\.[^./\\]+$/, "") || "image";
  return `${base}${FILE_EXT[type] ?? ".jpg"}`;
}

export function cropView(input: CropInput): CropView | null {
  const { imageWidth, imageHeight, frameSize } = input;
  if (!(imageWidth > 0) || !(imageHeight > 0) || !(frameSize > 0)) return null;
  if (!Number.isFinite(imageWidth) || !Number.isFinite(imageHeight) || !Number.isFinite(frameSize)) return null;

  const zoom = clamp(Number.isFinite(input.zoom) ? input.zoom : CROP_MIN_ZOOM, CROP_MIN_ZOOM, CROP_MAX_ZOOM);
  const cover = Math.max(frameSize / imageWidth, frameSize / imageHeight);
  const scale = cover * zoom;
  const displayW = imageWidth * scale;
  const displayH = imageHeight * scale;
  const maxPanX = (displayW - frameSize) / 2;
  const maxPanY = (displayH - frameSize) / 2;
  const panX = clamp(Number.isFinite(input.panX) ? input.panX : 0, -maxPanX, maxPanX);
  const panY = clamp(Number.isFinite(input.panY) ? input.panY : 0, -maxPanY, maxPanY);
  const imageLeft = (frameSize - displayW) / 2 + panX;
  const imageTop = (frameSize - displayH) / 2 + panY;
  const size = Math.min(imageWidth, imageHeight, frameSize / scale);
  const x = clamp(-imageLeft / scale, 0, Math.max(0, imageWidth - size));
  const y = clamp(-imageTop / scale, 0, Math.max(0, imageHeight - size));

  return {
    zoom,
    panX,
    panY,
    crop: { x, y, size },
    imageLeft,
    imageTop,
    imageWidth: displayW,
    imageHeight: displayH,
  };
}
