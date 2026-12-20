import sharp from "sharp";
import { AiError } from "./errors";
import { claudeResizedSize } from "./imageSize";

/** Long edge of the stored working copy (PRD S1). */
export const WORKING_MAX_EDGE = 2000;

export type WorkingImage = { jpeg: Buffer; width: number; height: number };

/**
 * S1: apply EXIF rotation, cap the long edge at 2000px, strip metadata (including GPS), JPEG q85.
 * Throws AiError("bad_image") for files sharp cannot decode, so the caller can return 422 without charging.
 */
export async function toWorkingImage(input: Buffer): Promise<WorkingImage> {
  try {
    const { data, info } = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: WORKING_MAX_EDGE, height: WORKING_MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    return { jpeg: data, width: info.width, height: info.height };
  } catch (err) {
    throw new AiError("bad_image", "Could not read this image", err);
  }
}

/**
 * The exact image we send to Claude: already at the size Claude would resize it to,
 * so the pixel boxes Claude returns are on this image and convert cleanly to 0-1000.
 */
export async function toClaudeImage(img: WorkingImage): Promise<WorkingImage> {
  const size = claudeResizedSize(img.width, img.height);
  if (size.width === img.width && size.height === img.height) return img;
  const jpeg = await sharp(img.jpeg).resize(size.width, size.height, { fit: "fill" }).jpeg({ quality: 85 }).toBuffer();
  return { jpeg, ...size };
}
