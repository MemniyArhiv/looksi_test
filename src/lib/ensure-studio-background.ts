import { fal } from "@fal-ai/client";
import sharp from "sharp";
import { studioSvg } from "@/lib/studio";

type FalImageResult = {
  image?: { url?: string };
};

async function compositeOnStudio(foreground: Buffer) {
  const { width = 1, height = 1 } = await sharp(foreground).metadata();
  const background = await sharp(Buffer.from(studioSvg(width, height)))
    .png()
    .toBuffer();
  const cutout = await sharp(foreground).ensureAlpha().png().toBuffer();

  return sharp(background)
    .composite([{ input: cutout, blend: "over" }])
    .jpeg({ quality: 90 })
    .toBuffer();
}

async function removeBackground(imageUrl: string) {
  const result = await fal.subscribe("fal-ai/imageutils/rembg", {
    input: {
      image_url: imageUrl,
      crop_to_bbox: false,
    },
  });
  const url = (result.data as FalImageResult | undefined)?.image?.url;
  if (!url) {
    throw new Error("rembg returned no image");
  }
  return url;
}

async function fetchBuffer(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function placeOnStudio(imageUrl: string) {
  try {
    let sourceUrl = imageUrl;
    try {
      sourceUrl = await removeBackground(imageUrl);
    } catch (error) {
      console.error("rembg failed, compositing original:", error);
    }

    const cutout = await fetchBuffer(sourceUrl);
    const flattened = await compositeOnStudio(cutout);
    const file = new File([new Uint8Array(flattened)], "looksi-try-on.jpg", {
      type: "image/jpeg",
    });
    return fal.storage.upload(file);
  } catch (error) {
    console.error("studio background fallback:", error);
    return imageUrl;
  }
}
