import { localFileError } from "../media-upload";
import { BROADCAST_IMAGE_MAX_BYTES, BROADCAST_MESSAGES, fitWithin } from "./broadcast";

/** تجهيز محلي فقط، قبل طلب تذكرة الرفع. */
export async function prepareBroadcastImage(file: File): Promise<File> {
  const error = localFileError(file);
  if (error) throw new Error(error);

  const bitmap = await createImageBitmap(file);
  try {
    if (file.size <= BROADCAST_IMAGE_MAX_BYTES && bitmap.width <= 1024) return file;
    const canvas = document.createElement("canvas");
    const size = fitWithin(bitmap.width, bitmap.height);
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذّر تجهيز الصورة، جرّب صورة ثانية");
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new Error("تعذّر تجهيز الصورة، جرّب صورة ثانية");
    if (blob.size > BROADCAST_IMAGE_MAX_BYTES) throw new Error(BROADCAST_MESSAGES.imageTooLarge);
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
