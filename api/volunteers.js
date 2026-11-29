import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { getPool } from "./_db.js";
import { verifyAdminSession } from "./_auth.js";

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(payload);
}

async function readJsonBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function normalizeVolunteerRow(row) {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    phoneNumber: row.phone_number || "",
    email: row.email || "",
    status: row.status,
    createdAt: row.created_at,
    photoUrl: row.photo_url || "",
    volunteerCode: row.volunteer_code || "",
    position: row.position || "",
    profileToken: row.profile_token || "",
    cardTemplate: row.card_template || "classic",
    publicProfileConsent: Boolean(row.public_profile_consent)
  };
}

function isCloudinaryPhotoUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /^res\.cloudinary\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

async function loadVolunteers(pool) {
  const result = await pool.query(
    "SELECT id, name, location, phone_number, email, status, created_at, photo_url, volunteer_code, position, profile_token, card_template, public_profile_consent FROM volunteers ORDER BY created_at DESC"
  );

  return result.rows.map(normalizeVolunteerRow);
}

export default async function handler(req, res) {
  const method = req.method || "GET";

  try {
    const pool = getPool();

    if (method === "GET") {
      const url = new URL(req.url || "/api/volunteers", "http://localhost");
      const profileToken = String(url.searchParams.get("profile") || "").trim();
      if (profileToken) {
        const result = await pool.query(
          `SELECT id, name, status, photo_url, volunteer_code, position, profile_token, card_template
           FROM volunteers WHERE profile_token = $1 AND status = 'active' AND public_profile_consent = TRUE LIMIT 1`,
          [profileToken]
        );
        const row = result.rows[0];
        if (!row) {
          sendJson(res, 404, { error: "This volunteer profile is not active." });
          return;
        }
        sendJson(res, 200, {
          volunteer: {
            name: row.name,
            photoUrl: row.photo_url || "",
            volunteerCode: row.volunteer_code || "",
            position: row.position || "",
            profileToken: row.profile_token,
            cardTemplate: row.card_template || "classic"
          }
        });
        return;
      }
      if (!verifyAdminSession(req)) {
        sendJson(res, 401, { error: "Admin sign-in required." });
        return;
      }
      const volunteers = await loadVolunteers(pool);
      sendJson(res, 200, { volunteers });
      return;
    }

    if (method === "POST") {
      const body = await readJsonBody(req);
      const name = String(body?.name || "").trim();
      const location = String(body?.location || "").trim();
      const phoneNumber = String(body?.phoneNumber || "").trim();
      const email = String(body?.email || "").trim();
      const photoUrl = String(body?.photoUrl || "").trim();
      const publicProfileConsent = body?.publicProfileConsent === true;

      if (!name || !location || !phoneNumber || !email || !isCloudinaryPhotoUrl(photoUrl) || !publicProfileConsent) {
        sendJson(res, 400, { error: "Complete all required fields and consent to the public volunteer profile." });
        return;
      }

      const id = body?.id || `volunteer-${Date.now()}`;
      const createdAt = body?.createdAt || new Date().toISOString();
      const profileToken = randomUUID();

      await pool.query(
        `
          INSERT INTO volunteers (id, name, location, phone_number, email, status, created_at, photo_url, profile_token, public_profile_consent)
          VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9)
        `,
        [id, name, location, phoneNumber, email, createdAt, photoUrl, profileToken, publicProfileConsent]
      );

      const volunteers = await loadVolunteers(pool);
      sendJson(res, 200, { volunteer: volunteers.find((entry) => entry.id === id) ?? null });
      return;
    }

    if (method === "PATCH") {
      if (!verifyAdminSession(req)) {
        sendJson(res, 401, { error: "Admin sign-in required." });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body?.id || "").trim();
      const status = String(body?.status || "").trim().toLowerCase();

      if (!id) {
        sendJson(res, 400, { error: "Volunteer id is required." });
        return;
      }

      const allowedStatuses = new Set(["pending", "active", "inactive", "converted"]);
      const nextStatus = allowedStatuses.has(status) ? status : "pending";

      if (nextStatus === "active") {
        const result = await pool.query(
          "SELECT public_profile_consent, volunteer_code, position, photo_url FROM volunteers WHERE id = $1",
          [id]
        );
        const volunteer = result.rows[0];
        const volunteerCode = body?.volunteerCode === undefined ? volunteer?.volunteer_code : String(body.volunteerCode).trim();
        const position = body?.position === undefined ? volunteer?.position : String(body.position).trim();
        if (!volunteer?.public_profile_consent) {
          sendJson(res, 400, { error: "This volunteer has not consented to a public profile." });
          return;
        }
        if (!volunteerCode || !position || !isCloudinaryPhotoUrl(volunteer.photo_url || "")) {
          sendJson(res, 400, { error: "Assign a volunteer ID, position, and Cloudinary photo before activation." });
          return;
        }
      }

      await pool.query(
        `
          UPDATE volunteers
          SET status = $2,
              volunteer_code = COALESCE($3, volunteer_code),
              position = COALESCE($4, position),
              card_template = COALESCE($5, card_template)
          WHERE id = $1
        `,
        [
          id,
          nextStatus,
          body?.volunteerCode === undefined ? null : String(body.volunteerCode).trim(),
          body?.position === undefined ? null : String(body.position).trim(),
          body?.cardTemplate === undefined ? null : (body.cardTemplate === "modern" ? "modern" : "classic")
        ]
      );

      const volunteers = await loadVolunteers(pool);
      sendJson(res, 200, { volunteer: volunteers.find((entry) => entry.id === id) ?? null });
      return;
    }

    if (method === "DELETE") {
      if (!verifyAdminSession(req)) {
        sendJson(res, 401, { error: "Admin sign-in required." });
        return;
      }
      const body = await readJsonBody(req);
      const id = String(body?.id || "").trim();

      if (!id) {
        sendJson(res, 400, { error: "Volunteer id is required." });
        return;
      }

      await pool.query("DELETE FROM volunteers WHERE id = $1", [id]);
      sendJson(res, 200, { success: true });
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : "Unexpected server error"
    });
  }
}
