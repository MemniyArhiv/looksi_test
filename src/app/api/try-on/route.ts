import { fal } from "@fal-ai/client";
import { NextResponse } from "next/server";
import { placeOnStudio } from "@/lib/ensure-studio-background";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

type FalTryOnResult = {
  images?: Array<{ url?: string }>;
};

function isAllowedUpload(file: File) {
  if (file.type && ALLOWED_TYPES.has(file.type.toLowerCase())) return true;
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const falKey = process.env.FAL_KEY;
  if (!falKey) {
    return errorResponse("Сервис временно недоступен. Не задан ключ API.", 500);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse("Не удалось прочитать загруженные файлы.");
  }

  const person = formData.get("person");
  const product = formData.get("product");

  if (!(person instanceof File) || !(product instanceof File)) {
    return errorResponse("Загрузите фото человека и фото одежды.");
  }

  if (!isAllowedUpload(person) || !isAllowedUpload(product)) {
    return errorResponse("Поддерживаются только изображения JPG, PNG, WEBP или HEIC.");
  }

  if (person.size > MAX_FILE_BYTES || product.size > MAX_FILE_BYTES) {
    return errorResponse("Изображение слишком большое. Сожмите файл и попробуйте снова.");
  }

  fal.config({ credentials: falKey });

  try {
    const [personUrl, productUrl] = await Promise.all([
      fal.storage.upload(person),
      fal.storage.upload(product),
    ]);

    const result = await fal.subscribe("google/virtual-try-on", {
      input: {
        person_image_url: personUrl,
        product_image_url: productUrl,
        num_images: 1,
      },
    });

    const imageUrl = (result.data as FalTryOnResult | undefined)?.images?.[0]?.url;
    if (!imageUrl) {
      return errorResponse("Модель не вернула изображение. Попробуйте другие фото.", 502);
    }

    const studioUrl = await placeOnStudio(imageUrl);
    return NextResponse.json({ imageUrl: studioUrl });
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Не удалось выполнить примерку.";

    console.error("fal virtual try-on failed:", error);
    return errorResponse(
      message.includes("Forbidden") || message.includes("Unauthorized")
        ? "Ошибка авторизации сервиса генерации."
        : "Не удалось сгенерировать примерку. Попробуйте ещё раз.",
      502,
    );
  }
}
