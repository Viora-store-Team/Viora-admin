import { cropFileName, cropMime, cropOutputSize, type CropRect } from "./squareCrop";

function canvasToBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) return resolve(blob);
      if (mime === "image/jpeg") return reject(new Error("toBlob"));
      // متصفح ما بيرمّز WebP/PNG → JPEG احتياط
      canvas.toBlob((fallback) => (fallback ? resolve(fallback) : reject(new Error("toBlob"))), "image/jpeg", 0.92);
    }, mime, 0.92);
  });
}

/** بيرسم الجزء الظاهر بس وبيرجّعه ملف جاهز للرفع */
export async function fileFromCrop(
  image: HTMLImageElement,
  sourceName: string,
  sourceType: string,
  crop: CropRect,
): Promise<File> {
  const mime = cropMime(sourceType);
  const size = cropOutputSize(crop.size);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, crop.x, crop.y, crop.size, crop.size, 0, 0, size, size);
    const blob = await canvasToBlob(canvas, mime);
    const type = blob.type || mime;
    return new File([blob], cropFileName(sourceName, type), { type });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
