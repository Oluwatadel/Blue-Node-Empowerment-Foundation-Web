import { createHash } from "node:crypto";
import { verifyAdminSession } from "./_auth.js";

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_BODY_BYTES = 4_400_000;

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const error = new Error("The photo upload is too large. Choose a photo under 3 MB.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function hasExpectedFileSignature(buffer, mimeType) {
  if (mimeType === "image/jpeg") return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === "image/webp") return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

function createSignature(parameters, secret) {
  const parameterString = Object.keys(parameters)
    .sort()
    .map((key) => `${key}=${parameters[key]}`)
    .join("&");
  return createHash("sha1").update(`${parameterString}${secret}`).digest("hex");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    sendJson(res, 503, { error: "Photo uploads are not configured yet." });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const purpose = String(body?.purpose || "volunteer-photo");
    if (purpose !== "volunteer-photo" && purpose !== "founder-signature") {
      sendJson(res, 400, { error: "Choose a supported image upload type." });
      return;
    }
    if (purpose === "founder-signature" && !verifyAdminSession(req)) {
      sendJson(res, 401, { error: "Admin sign-in required to upload the founder signature." });
      return;
    }
    const mimeType = String(body?.mimeType || "").toLowerCase();
    const base64 = String(body?.base64 || "");
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(mimeType) || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
      sendJson(res, 400, { error: "Choose a valid JPG, PNG, or WebP photo." });
      return;
    }

    const image = Buffer.from(base64, "base64");
    if (image.length > MAX_FILE_BYTES) {
      sendJson(res, 413, { error: "The photo must be 3 MB or smaller." });
      return;
    }
    if (!hasExpectedFileSignature(image, mimeType)) {
      sendJson(res, 400, { error: "The selected file does not match its image type." });
      return;
    }

    const parameters = {
      folder: purpose === "founder-signature" ? "bluenode/id-cards/signatures" : "bluenode/volunteers",
      timestamp: Math.floor(Date.now() / 1000)
    };
    const data = new FormData();
    data.append("file", new Blob([image], { type: mimeType }), purpose === "founder-signature" ? "founder-signature" : "volunteer-photo");
    data.append("api_key", CLOUDINARY_API_KEY);
    data.append("folder", parameters.folder);
    data.append("timestamp", String(parameters.timestamp));
    data.append("signature", createSignature(parameters, CLOUDINARY_API_SECRET));

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: data
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.secure_url) {
      console.error("[api/cloudinary-upload] Cloudinary rejected a volunteer image upload.");
      sendJson(res, 502, { error: result?.error?.message || "Cloudinary could not save the photo. Please try again." });
      return;
    }

    sendJson(res, 200, { photoUrl: result.secure_url });
  } catch (error) {
    const statusCode = Number(error?.statusCode) || 400;
    sendJson(res, statusCode, {
      error: error instanceof Error ? error.message : "The photo could not be uploaded. Please try again."
    });
  }
}
