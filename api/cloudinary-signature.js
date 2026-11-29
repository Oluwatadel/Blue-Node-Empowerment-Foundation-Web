import { createHash } from "node:crypto";

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_UPLOAD_PRESET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET || !CLOUDINARY_UPLOAD_PRESET) {
    sendJson(res, 503, { error: "Photo uploads are not configured yet." });
    return;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const parameters = {
    folder: "bluenode/volunteers",
    timestamp,
    upload_preset: CLOUDINARY_UPLOAD_PRESET
  };
  const parameterString = Object.keys(parameters)
    .sort()
    .map((key) => `${key}=${parameters[key]}`)
    .join("&");
  const signature = createHash("sha1")
    .update(`${parameterString}${CLOUDINARY_API_SECRET}`)
    .digest("hex");

  sendJson(res, 200, {
    cloudName: CLOUDINARY_CLOUD_NAME,
    apiKey: CLOUDINARY_API_KEY,
    timestamp,
    folder: parameters.folder,
    uploadPreset: CLOUDINARY_UPLOAD_PRESET,
    signature
  });
}
