import { randomUUID } from "node:crypto";
import { admin, ApiError, endpoint, json, projectUrl, supabase } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";
const limit = 5 * 1024 * 1024;

function formatOf(bytes: Buffer) {
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (bytes.toString("ascii", 4, 12) === "ftypavif") return "avif";
  return null;
}

export const POST = endpoint(async request => {
  const token = await admin(request);
  if (Number(request.headers.get("content-length")) > limit + 65536)
    throw new ApiError(413, "Image must be 5 MB or smaller.");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") throw new ApiError(400, "Select an image first.");
  if (file.size > limit) throw new ApiError(413, "Image must be 5 MB or smaller.");
  const bytes = await file.arrayBuffer();
  const format = formatOf(Buffer.from(bytes));
  if (!format || file.type !== "image/" + format)
    throw new ApiError(415, "Upload a JPEG, PNG, WebP or AVIF image.");
  const path = "cg-images/" + randomUUID() + "." + format;
  await supabase("/storage/v1/object/" + path, {
    token, method: "POST", contentType: file.type, body: bytes,
  });
  return json({ url: projectUrl() + "/storage/v1/object/public/" + path }, 201);
});
