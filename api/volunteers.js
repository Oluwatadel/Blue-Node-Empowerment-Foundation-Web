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
    idDownloadToken: row.id_download_token || "",
    cardTemplate: row.card_template || "classic",
    publicProfileConsent: Boolean(row.public_profile_consent),
    publicDetailsConsent: Boolean(row.public_details_consent),
    about: row.about || "",
    occupation: row.occupation || "",
    birthDay: row.birth_day == null ? "" : String(row.birth_day),
    birthMonth: row.birth_month == null ? "" : String(row.birth_month),
    birthYear: row.birth_year == null ? "" : String(row.birth_year),
    address: row.address || "",
    socialLinks: normalizeSocialLinks(row.social_links) || {}
  };
}

const socialPlatforms = ["website", "facebook", "instagram", "linkedin", "x", "tiktok"];

function normalizeSocialLinks(value) {
  let source = value;
  if (typeof source === "string") {
    try { source = JSON.parse(source); } catch { source = {}; }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  return Object.fromEntries(socialPlatforms.map((platform) => [platform, String(source[platform] || "").trim()]).filter(([, href]) => href));
}

function validateSocialLinks(value) {
  const links = normalizeSocialLinks(value);
  for (const href of Object.values(links)) {
    try {
      const url = new URL(href);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return false;
    } catch { return false; }
  }
  return links;
}

function optionalInteger(value, current, minimum, maximum, label) {
  if (value === undefined) return current == null || current === "" ? null : Number(current);
  if (value === "" || value == null) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  }
  return number;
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
    "SELECT id, name, location, phone_number, email, status, created_at, photo_url, volunteer_code, position, profile_token, id_download_token, card_template, public_profile_consent, public_details_consent, about, occupation, birth_day, birth_month, birth_year, address, social_links FROM volunteers ORDER BY created_at DESC"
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
      const idDownloadToken = String(url.searchParams.get("id") || "").trim();
      if (idDownloadToken) {
        const result = await pool.query(
          `SELECT v.name, v.photo_url, v.volunteer_code, v.position, v.profile_token, v.card_template,
                  t.name AS template_name, t.primary_color, t.accent_color, t.tagline,
                  t.founder_name, t.founder_title, t.contact_email, t.founder_signature_url, t.front_html, t.back_html
           FROM volunteers v
           LEFT JOIN volunteer_card_templates t ON t.id = v.card_template
           WHERE v.id_download_token = $1 AND v.status = 'active' AND v.public_profile_consent = TRUE LIMIT 1`,
          [idDownloadToken]
        );
        const row = result.rows[0];
        if (!row) {
          sendJson(res, 404, { error: "This volunteer ID link is not active." });
          return;
        }
        sendJson(res, 200, { volunteer: {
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
            founderSignatureUrl: row.founder_signature_url || "",
            frontHtml: row.front_html || "",
            backHtml: row.back_html || ""
          } : null
        } });
        return;
      }
      if (profileToken) {
        const result = await pool.query(
          `SELECT v.name, v.status, v.photo_url, v.position, v.location, v.occupation, v.about,
                  v.social_links, v.public_details_consent
           FROM volunteers v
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
            position: row.position || "",
            occupation: row.public_details_consent ? row.occupation || "" : "",
            about: row.public_details_consent ? row.about || "" : "",
            location: row.public_details_consent ? row.location || "" : "",
            socialLinks: row.public_details_consent ? normalizeSocialLinks(row.social_links) : {}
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
      const publicDetailsConsent = body?.publicDetailsConsent === true;

      if (!name || !location || !phoneNumber || !email || !isCloudinaryPhotoUrl(photoUrl) || !publicProfileConsent) {
        sendJson(res, 400, { error: "Complete all required fields and consent to the public volunteer profile." });
        return;
      }

      const id = body?.id || `volunteer-${Date.now()}`;
      const createdAt = body?.createdAt || new Date().toISOString();
      const profileToken = randomUUID();
      const idDownloadToken = randomUUID();

      await pool.query(
        `
          INSERT INTO volunteers (id, name, location, phone_number, email, status, created_at, photo_url, profile_token, id_download_token, public_profile_consent, public_details_consent)
          VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9, $10, $11)
        `,
        [id, name, location, phoneNumber, email, createdAt, photoUrl, profileToken, idDownloadToken, publicProfileConsent, publicDetailsConsent]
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
        "SELECT status, public_profile_consent, volunteer_code, position, photo_url, name, email, id_download_token, about, occupation, birth_day, birth_month, birth_year, address, social_links FROM volunteers WHERE id = $1",
        [id]
      );
      const existingVolunteer = existingResult.rows[0];
      if (!existingVolunteer) {
        sendJson(res, 404, { error: "Volunteer record not found." });
        return;
      }

      const about = body?.about === undefined ? existingVolunteer.about || "" : String(body.about || "").trim().slice(0, 1000);
      const occupation = body?.occupation === undefined ? existingVolunteer.occupation || "" : String(body.occupation || "").trim().slice(0, 120);
      const address = body?.address === undefined ? existingVolunteer.address || "" : String(body.address || "").trim().slice(0, 300);
      const birthDay = optionalInteger(body?.birthDay, existingVolunteer.birth_day, 1, 31, "Birth day");
      const birthMonth = optionalInteger(body?.birthMonth, existingVolunteer.birth_month, 1, 12, "Birth month");
      const birthYear = optionalInteger(body?.birthYear, existingVolunteer.birth_year, 1900, new Date().getFullYear(), "Birth year");
      if (birthDay && birthMonth) {
        const daysInMonth = new Date(birthYear || 2000, birthMonth, 0).getDate();
        if (birthDay > daysInMonth) {
          sendJson(res, 400, { error: "The selected birth day does not exist in that month." });
          return;
        }
      }
      const socialLinks = validateSocialLinks(body?.socialLinks === undefined ? existingVolunteer.social_links : body.socialLinks);
      if (!socialLinks) {
        sendJson(res, 400, { error: "Social profile links must use valid HTTPS URLs." });
        return;
      }
      const idDownloadToken = existingVolunteer.id_download_token || randomUUID();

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
              card_template = COALESCE($5, card_template),
              id_download_token = $6,
              about = $7,
              occupation = $8,
              birth_day = $9,
              birth_month = $10,
              birth_year = $11,
              address = $12,
              social_links = $13::jsonb
          WHERE id = $1
        `,
        [
          id,
          nextStatus,
          body?.volunteerCode === undefined ? null : String(body.volunteerCode).trim(),
          body?.position === undefined ? null : String(body.position).trim(),
          nextCardTemplate,
          idDownloadToken,
          about,
          occupation,
          birthDay,
          birthMonth,
          birthYear,
          address,
          JSON.stringify(socialLinks)
        ]
      );

      const volunteers = await loadVolunteers(pool);
      const nextVolunteer = volunteers.find((entry) => entry.id === id) ?? null;
      let emailDelivery = null;
      let idEmailDelivery = null;
      if (
        nextVolunteer && nextStatus === "active" &&
        (existingVolunteer?.status !== "active" || body?.resendApprovalEmail === true)
      ) {
        const forwardedHost = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost:5173";
        const forwardedProtocol = req.headers?.["x-forwarded-proto"] || (process.env.NODE_ENV === "production" ? "https" : "http");
        const siteUrl = String(process.env.PUBLIC_SITE_URL || `${forwardedProtocol}://${forwardedHost}`).replace(/\/$/, "");
        const profileUrl = `${siteUrl}/volunteer/${nextVolunteer.profileToken}`;
        const idDownloadUrl = `${siteUrl}/volunteer-id/${nextVolunteer.idDownloadToken}`;
        const safeName = escapeEmailHtml(nextVolunteer.name);
        const safePosition = escapeEmailHtml(nextVolunteer.position);
        const safeCode = escapeEmailHtml(nextVolunteer.volunteerCode);
        const safeProfileUrl = escapeEmailHtml(profileUrl);
        const safeIdDownloadUrl = escapeEmailHtml(idDownloadUrl);
        emailDelivery = await sendResendEmail({
          to: nextVolunteer.email,
          subject: "Your Blue Node volunteer profile is approved",
          text: `Congratulations ${nextVolunteer.name}, your Blue Node volunteer application has been approved. Your public profile is here: ${profileUrl}. Your volunteer ID card can be downloaded as a PDF here: ${idDownloadUrl}`,
          html: `<p>Congratulations ${safeName},</p><p>Your Blue Node volunteer application has been approved.</p><p><strong>Position:</strong> ${safePosition}<br><strong>Volunteer ID:</strong> ${safeCode}</p><p><a href="${safeProfileUrl}">Open your public volunteer profile</a></p><p><a href="${safeIdDownloadUrl}">Download your volunteer ID as a PDF</a></p><p>The ID download link is private to your approval email. Blue Node Foundation</p>`
        });
      }
      if (nextVolunteer && nextStatus === "active" && body?.resendIdEmail === true) {
        const forwardedHost = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost:5173";
        const forwardedProtocol = req.headers?.["x-forwarded-proto"] || (process.env.NODE_ENV === "production" ? "https" : "http");
        const siteUrl = String(process.env.PUBLIC_SITE_URL || `${forwardedProtocol}://${forwardedHost}`).replace(/\/$/, "");
        const idDownloadUrl = `${siteUrl}/volunteer-id/${nextVolunteer.idDownloadToken}`;
        const safeName = escapeEmailHtml(nextVolunteer.name);
        const safeIdDownloadUrl = escapeEmailHtml(idDownloadUrl);
        idEmailDelivery = await sendResendEmail({
          to: nextVolunteer.email,
          subject: "Your Blue Node volunteer ID download link",
          text: `Hello ${nextVolunteer.name}, your Blue Node volunteer ID can be downloaded as a PDF here: ${idDownloadUrl}. Keep this link private.`,
          html: `<p>Hello ${safeName},</p><p>Here is your secure link to download your Blue Node volunteer ID as a PDF:</p><p><a href="${safeIdDownloadUrl}">Download your volunteer ID</a></p><p>Keep this link private. Blue Node Foundation</p>`
        });
      }
      sendJson(res, 200, { volunteer: nextVolunteer, emailDelivery, idEmailDelivery });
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
