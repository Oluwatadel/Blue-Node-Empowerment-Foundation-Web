import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { getPool } from "./_db.js";
import { verifyAdminSession } from "./_auth.js";
import { escapeEmailHtml, sendResendEmail } from "./_resend.js";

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
          `SELECT v.id, v.name, v.status, v.photo_url, v.volunteer_code, v.position, v.profile_token, v.card_template,
                  t.name AS template_name, t.primary_color, t.accent_color, t.tagline,
                  t.founder_name, t.founder_title, t.contact_email, t.front_html, t.back_html
           FROM volunteers v
           LEFT JOIN volunteer_card_templates t ON t.id = v.card_template
           WHERE v.profile_token = $1 AND v.status = 'active' AND v.public_profile_consent = TRUE LIMIT 1`,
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
            cardTemplate: row.card_template || "classic",
            cardTemplateConfig: row.template_name ? {
              id: row.card_template,
              name: row.template_name,
              primaryColor: row.primary_color,
              accentColor: row.accent_color,
              tagline: row.tagline,
              founderName: row.founder_name,
              founderTitle: row.founder_title,
              contactEmail: row.contact_email,
              frontHtml: row.front_html || "",
              backHtml: row.back_html || ""
            } : null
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

      const escapedName = escapeEmailHtml(name);
      const applicantEmailStatus = await sendResendEmail({
        to: email,
        subject: "We received your Blue Node volunteer application",
        text: `Hello ${name}, we received your volunteer application. The Blue Node team will review it and contact you about the next steps.`,
        html: `<p>Hello ${escapedName},</p><p>We received your volunteer application. The Blue Node team will review it and contact you about the next steps.</p><p>Your public volunteer profile will only be created if your application is approved and activated.</p><p>Blue Node Foundation</p>`
      });
      const adminEmailStatus = await sendResendEmail({
        to: process.env.VOLUNTEER_ADMIN_EMAIL,
        subject: `New volunteer application: ${name}`,
        text: `New volunteer application from ${name}. Location: ${location}. Email: ${email}. Phone: ${phoneNumber}. Photo: ${photoUrl}`,
        html: `<h2>New volunteer application</h2><p><strong>Name:</strong> ${escapedName}</p><p><strong>Location:</strong> ${escapeEmailHtml(location)}</p><p><strong>Email:</strong> ${escapeEmailHtml(email)}</p><p><strong>Phone:</strong> ${escapeEmailHtml(phoneNumber)}</p><p><a href="${escapeEmailHtml(photoUrl)}">View submitted photo</a></p><p>Sign in to the Blue Node dashboard to review the application.</p>`
      });

      const volunteers = await loadVolunteers(pool);
      sendJson(res, 200, {
        volunteer: volunteers.find((entry) => entry.id === id) ?? null,
        emailDelivery: { applicant: applicantEmailStatus, admin: adminEmailStatus }
      });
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
      const nextCardTemplate = body?.cardTemplate === undefined ? null : String(body.cardTemplate).trim();
      if (nextCardTemplate) {
        const templateResult = await pool.query("SELECT id FROM volunteer_card_templates WHERE id = $1", [nextCardTemplate]);
        if (!templateResult.rows.length) {
          sendJson(res, 400, { error: "Choose an available ID card template." });
          return;
        }
      }
      const existingResult = await pool.query(
        "SELECT status, public_profile_consent, volunteer_code, position, photo_url, name, email FROM volunteers WHERE id = $1",
        [id]
      );
      const existingVolunteer = existingResult.rows[0];

      if (nextStatus === "active") {
        const volunteerCode = body?.volunteerCode === undefined ? existingVolunteer?.volunteer_code : String(body.volunteerCode).trim();
        const position = body?.position === undefined ? existingVolunteer?.position : String(body.position).trim();
        if (!existingVolunteer?.public_profile_consent) {
          sendJson(res, 400, { error: "This volunteer has not consented to a public profile." });
          return;
        }
        if (!volunteerCode || !position || !isCloudinaryPhotoUrl(existingVolunteer.photo_url || "")) {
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
          nextCardTemplate
        ]
      );

      const volunteers = await loadVolunteers(pool);
      const nextVolunteer = volunteers.find((entry) => entry.id === id) ?? null;
      let emailDelivery = null;
      if (
        nextVolunteer && nextStatus === "active" &&
        (existingVolunteer?.status !== "active" || body?.resendApprovalEmail === true)
      ) {
        const forwardedHost = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost:5173";
        const forwardedProtocol = req.headers?.["x-forwarded-proto"] || (process.env.NODE_ENV === "production" ? "https" : "http");
        const siteUrl = String(process.env.PUBLIC_SITE_URL || `${forwardedProtocol}://${forwardedHost}`).replace(/\/$/, "");
        const profileUrl = `${siteUrl}/volunteer/${nextVolunteer.profileToken}#download-volunteer-id`;
        const safeName = escapeEmailHtml(nextVolunteer.name);
        const safePosition = escapeEmailHtml(nextVolunteer.position);
        const safeCode = escapeEmailHtml(nextVolunteer.volunteerCode);
        const safeUrl = escapeEmailHtml(profileUrl);
        emailDelivery = await sendResendEmail({
          to: nextVolunteer.email,
          subject: "Your Blue Node volunteer profile is approved",
          text: `Congratulations ${nextVolunteer.name}, your Blue Node volunteer application has been approved. Your public profile lists your volunteer role and ID. Open the link below and choose “Download ID as PDF” to save both sides of your ID: ${profileUrl}`,
          html: `<p>Congratulations ${safeName},</p><p>Your Blue Node volunteer application has been approved.</p><p><strong>Position:</strong> ${safePosition}<br><strong>Volunteer ID:</strong> ${safeCode}</p><p>Your public profile and ID are ready. Open the link and choose <strong>Download ID as PDF</strong> to save the front and back:</p><p><a href="${safeUrl}">Open your profile and download your ID</a></p><p>Blue Node Foundation</p>`
        });
      }
      sendJson(res, 200, { volunteer: nextVolunteer, emailDelivery });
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
