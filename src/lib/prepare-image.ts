import { fillStudioBackdrop } from "@/lib/studio";

const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.86;

export type ImageBackdrop = "studio" | "white";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function isAllowedFile(file: File): boolean {
  if (file.type && ALLOWED_TYPES.has(file.type.toLowerCase())) return true;
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

async function bitmapFromFile(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // HEIC or iOS decode fallback
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sizeOf(source: ImageBitmap | HTMLImageElement) {
  return { width: source.width, height: source.height };
}

export async function prepareImage(
  file: File,
  options: { backdrop?: ImageBackdrop } = {},
): Promise<File> {
  if (!isAllowedFile(file)) {
    throw new Error("Нужно изображение: JPG, PNG, WEBP или HEIC.");
  }

  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new Error("Файл слишком большой. Максимум 20 МБ.");
  }

  const source = await bitmapFromFile(file);
  const { width: srcW, height: srcH } = sizeOf(source);

  if (!srcW || !srcH) {
    throw new Error("Не удалось прочитать изображение. Попробуйте другой файл.");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    throw new Error("Не удалось обработать изображение.");
  }

  if (options.backdrop === "studio") {
    fillStudioBackdrop(ctx, width, height);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(source, 0, 0, width, height);

  if ("close" in source && typeof source.close === "function") {
    source.close();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("compress"));
      },
      "image/jpeg",
      JPEG_QUALITY,
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}
