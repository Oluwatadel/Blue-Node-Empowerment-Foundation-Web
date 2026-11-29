import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_COOKIE = "bluenode_admin_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60;

function getCookie(req, name) {
  const cookies = String(req.headers?.cookie || "").split(";");
  const entry = cookies.map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

function signatureFor(expiry) {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  return createHmac("sha256", secret).update(`admin:${expiry}`).digest("hex");
}

export function verifyAdminSession(req) {
  if ((process.env.ADMIN_SESSION_SECRET || "").length < 32) return false;
  const value = getCookie(req, SESSION_COOKIE);
  const [expiryText, suppliedSignature] = value.split(".");
  const expiry = Number(expiryText);
  if (!Number.isFinite(expiry) || expiry <= Math.floor(Date.now() / 1000) || !suppliedSignature) return false;

  const expectedSignature = signatureFor(expiry);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function setAdminSessionCookie(res) {
  const expiry = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${expiry}.${signatureFor(expiry)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`
  );
}

export function clearAdminSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
}
