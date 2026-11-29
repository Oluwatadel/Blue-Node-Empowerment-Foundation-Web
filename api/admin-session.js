import { createHash, timingSafeEqual } from "node:crypto";
import { clearAdminSessionCookie, setAdminSessionCookie, verifyAdminSession } from "./_auth.js";

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

function safeEqual(left, right) {
  return timingSafeEqual(createHash("sha256").update(String(left)).digest(), createHash("sha256").update(String(right)).digest());
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  const method = req.method || "GET";
  if (method === "GET") {
    sendJson(res, 200, { authenticated: verifyAdminSession(req) });
    return;
  }

  if (method === "DELETE") {
    clearAdminSessionCookie(res);
    sendJson(res, 200, { authenticated: false });
    return;
  }

  if (method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || (process.env.ADMIN_SESSION_SECRET || "").length < 32) {
    sendJson(res, 503, { error: "Admin login is not configured on the server." });
    return;
  }

  try {
    const body = await readJsonBody(req);
    if (!safeEqual(body?.username || "", process.env.ADMIN_USERNAME) || !safeEqual(body?.password || "", process.env.ADMIN_PASSWORD)) {
      sendJson(res, 401, { error: "Invalid admin username or password." });
      return;
    }
    setAdminSessionCookie(res);
    sendJson(res, 200, { authenticated: true });
  } catch {
    sendJson(res, 400, { error: "Invalid login request." });
  }
}
