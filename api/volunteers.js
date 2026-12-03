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
    userId: row.member_user_id || row.user_id || "",
    name: row.user_name ?? row.name,
    location: row.user_location ?? row.location,
    phoneNumber: row.user_phone_number ?? row.phone_number ?? "",
    email: row.user_email ?? row.email ?? "",
    status: row.status,
    createdAt: row.created_at,
    photoUrl: row.user_photo_url ?? row.photo_url ?? "",
    volunteerCode: row.user_volunteer_code ?? row.volunteer_code ?? "",
    position: row.user_position ?? row.position ?? "",
    profileToken: row.user_profile_token ?? row.profile_token ?? "",
    idDownloadToken: row.user_id_download_token ?? row.id_download_token ?? "",
    idIssuedAt: row.id_issued_at || "",
    cardTemplate: row.user_card_template ?? row.card_template ?? "classic",
    publicProfileConsent: Boolean(row.user_public_profile_consent ?? row.public_profile_consent),
    publicDetailsConsent: Boolean(row.user_public_details_consent ?? row.public_details_consent),
    about: row.user_about ?? row.about ?? "",
    occupation: row.user_occupation ?? row.occupation ?? "",
    birthDay: row.user_birth_day == null ? (row.birth_day == null ? "" : String(row.birth_day)) : String(row.user_birth_day),
    birthMonth: row.user_birth_month == null ? (row.birth_month == null ? "" : String(row.birth_month)) : String(row.user_birth_month),
    birthYear: row.user_birth_year == null ? (row.birth_year == null ? "" : String(row.birth_year)) : String(row.user_birth_year),
    address: row.user_address ?? row.address ?? "",
    socialLinks: normalizeSocialLinks(row.user_social_links ?? row.social_links) || {}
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
    `SELECT v.id, v.name, v.location, v.phone_number, v.email, v.status, v.created_at,
            v.photo_url, v.volunteer_code, v.position, v.profile_token, v.id_download_token,
            v.card_template, v.public_profile_consent, v.public_details_consent, v.about,
            v.occupation, v.birth_day, v.birth_month, v.birth_year, v.address, v.social_links,
            v.user_id, u.id AS member_user_id, u.name AS user_name,
            u.volunteer_location AS user_location, u.phone_number AS user_phone_number,
            u.email AS user_email, u.image_url AS user_photo_url, u.volunteer_code AS user_volunteer_code,
            u.position AS user_position, u.profile_token AS user_profile_token,
            u.id_download_token AS user_id_download_token, u.id_issued_at,
            u.card_template AS user_card_template, u.public_profile_consent AS user_public_profile_consent,
            u.public_details_consent AS user_public_details_consent, u.about AS user_about,
            u.occupation AS user_occupation, u.birth_day AS user_birth_day, u.birth_month AS user_birth_month,
            u.birth_year AS user_birth_year, u.address AS user_address, u.social_links AS user_social_links
     FROM volunteers v
     LEFT JOIN users u ON u.volunteer_id = v.id AND u.user_type = 'volunteer'
     ORDER BY v.created_at DESC`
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
          `SELECT u.name, u.image_url AS photo_url, u.volunteer_code, u.position, u.profile_token, u.card_template,
                  t.name AS template_name, t.primary_color, t.accent_color, t.tagline,
                  t.founder_name, t.founder_title, t.contact_email, t.founder_signature_url, t.front_html, t.back_html
           FROM users u
           LEFT JOIN volunteer_card_templates t ON t.id = u.card_template
           WHERE u.id_download_token = $1 AND u.user_type = 'volunteer'
             AND u.member_status = 'active' AND u.public_profile_consent = TRUE
             AND u.id_issued_at IS NOT NULL LIMIT 1`,
          [idDownloadToken]
        );
        const row = result.rows[0];
        if (!row) {
          sendJson(res, 404, { error: "This member ID card has not been issued or is no longer active." });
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
          `SELECT u.name, u.member_status AS status, u.image_url AS photo_url, u.position,
                  u.volunteer_location AS location, u.occupation, u.about, u.social_links,
                  u.public_details_consent
           FROM users u
           WHERE u.profile_token = $1 AND u.user_type = 'volunteer'
             AND u.member_status = 'active' AND u.public_profile_consent = TRUE LIMIT 1`,
          [profileToken]
        );
        const row = result.rows[0];
        if (!row) {
          sendJson(res, 404, { error: "This member profile is not active." });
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
        `SELECT v.*, u.id AS member_user_id, u.profile_token AS member_profile_token,
                u.id_download_token AS member_id_download_token, u.id_issued_at
         FROM volunteers v
         LEFT JOIN users u ON u.volunteer_id = v.id AND u.user_type = 'volunteer'
         WHERE v.id = $1`,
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
      const volunteerCode = body?.volunteerCode === undefined ? existingVolunteer.volunteer_code : String(body.volunteerCode).trim();
      const position = body?.position === undefined ? existingVolunteer.position : String(body.position).trim();
      const profileToken = existingVolunteer.member_profile_token || existingVolunteer.profile_token || randomUUID();
      const idDownloadToken = nextStatus === "active"
        ? existingVolunteer.member_id_download_token || existingVolunteer.id_download_token || randomUUID()
        : "";

      if (nextStatus === "active") {
        if (!existingVolunteer?.public_profile_consent) {
          sendJson(res, 400, { error: "This volunteer has not consented to a public profile." });
          return;
        }
        if (!volunteerCode || !position || !isCloudinaryPhotoUrl(existingVolunteer.photo_url || "")) {
          sendJson(res, 400, { error: "Assign a volunteer ID, position, and Cloudinary photo before activation." });
          return;
        }
        const duplicateCode = await pool.query(
          "SELECT 1 FROM volunteers WHERE volunteer_code = $1 AND id <> $2 LIMIT 1",
          [volunteerCode, id]
        );
        if (duplicateCode.rows.length) {
          sendJson(res, 409, { error: "That volunteer ID is already assigned. Choose a unique ID number before activating this profile." });
          return;
        }
      }

      const client = await pool.connect();
      let memberUserId = existingVolunteer.member_user_id || existingVolunteer.user_id || "";
      let shouldEmailId = false;
      try {
        await client.query("BEGIN");
        await client.query(
          `UPDATE volunteers
           SET status = $2, volunteer_code = $3, position = $4,
               card_template = COALESCE($5, card_template), profile_token = $6,
               id_download_token = $7, about = $8, occupation = $9,
               birth_day = $10, birth_month = $11, birth_year = $12,
               address = $13, social_links = $14::jsonb
           WHERE id = $1`,
          [id, nextStatus, volunteerCode, position, nextCardTemplate, profileToken, idDownloadToken,
            about, occupation, birthDay, birthMonth, birthYear, address, JSON.stringify(socialLinks)]
        );

        if (nextStatus === "active") {
          memberUserId = memberUserId || `volunteer-user-${randomUUID()}`;
          const memberResult = await client.query(
            `INSERT INTO users
               (id, name, portfolio, portfolio_id, image_url, phone_number, email, career, display_order,
                user_type, volunteer_id, member_status, volunteer_location, volunteer_code, position,
                profile_token, id_download_token, card_template, public_profile_consent,
                public_details_consent, about, occupation, birth_day, birth_month, birth_year, address, social_links)
             VALUES
               ($1, $2, 'Volunteers', '', $3, $4, $5, $6, 1, 'volunteer', $7, 'active', $8, $9, $10,
                $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22::jsonb)
             ON CONFLICT (volunteer_id) DO UPDATE SET
               name = EXCLUDED.name, image_url = EXCLUDED.image_url,
               phone_number = EXCLUDED.phone_number, email = EXCLUDED.email,
               career = EXCLUDED.career, member_status = 'active',
               volunteer_location = EXCLUDED.volunteer_location,
               volunteer_code = EXCLUDED.volunteer_code, position = EXCLUDED.position,
               profile_token = EXCLUDED.profile_token,
               id_download_token = EXCLUDED.id_download_token,
               card_template = EXCLUDED.card_template,
               public_profile_consent = EXCLUDED.public_profile_consent,
               public_details_consent = EXCLUDED.public_details_consent,
               about = EXCLUDED.about, occupation = EXCLUDED.occupation,
               birth_day = EXCLUDED.birth_day, birth_month = EXCLUDED.birth_month,
               birth_year = EXCLUDED.birth_year, address = EXCLUDED.address,
               social_links = EXCLUDED.social_links
             RETURNING id, id_issued_at`,
            [memberUserId, existingVolunteer.name, existingVolunteer.photo_url, existingVolunteer.phone_number,
              existingVolunteer.email, occupation, id, existingVolunteer.location, volunteerCode, position,
              profileToken, idDownloadToken, nextCardTemplate || existingVolunteer.card_template || "classic",
              existingVolunteer.public_profile_consent, existingVolunteer.public_details_consent,
              about, occupation, birthDay, birthMonth, birthYear, address, JSON.stringify(socialLinks)]
          );
          memberUserId = memberResult.rows[0].id;
          await client.query("UPDATE volunteers SET user_id = $2 WHERE id = $1", [id, memberUserId]);

          shouldEmailId = body?.issueIdCard === true || body?.resendIdEmail === true;
          if (shouldEmailId) {
            await client.query(
              "UPDATE users SET id_issued_at = COALESCE(id_issued_at, NOW()) WHERE id = $1 AND member_status = 'active'",
              [memberUserId]
            );
          }
        } else if (memberUserId) {
          await client.query("UPDATE users SET member_status = 'inactive', id_download_token = '', id_issued_at = NULL WHERE id = $1 AND user_type = 'volunteer'", [memberUserId]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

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
        const profileUrl = `${siteUrl}/member/${nextVolunteer.profileToken}`;
        const safeName = escapeEmailHtml(nextVolunteer.name);
        const safePosition = escapeEmailHtml(nextVolunteer.position);
        const safeCode = escapeEmailHtml(nextVolunteer.volunteerCode);
        const safeProfileUrl = escapeEmailHtml(profileUrl);
        emailDelivery = await sendResendEmail({
          to: nextVolunteer.email,
          subject: "Your Blue Node volunteer profile is approved",
          text: `Congratulations ${nextVolunteer.name}, your Blue Node volunteer application has been approved and your member profile is active: ${profileUrl}. Your ID card will be issued separately by the Blue Node team.`,
          html: `<p>Congratulations ${safeName},</p><p>Your Blue Node volunteer application has been approved and your member profile is active.</p><p><strong>Position:</strong> ${safePosition}<br><strong>Member ID:</strong> ${safeCode}</p><p><a href="${safeProfileUrl}">Open your member profile</a></p><p>Your ID card will be issued separately by the Blue Node team.</p><p>Blue Node Foundation</p>`
        });
      }
      if (nextVolunteer && nextStatus === "active" && shouldEmailId) {
        const forwardedHost = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost:5173";
        const forwardedProtocol = req.headers?.["x-forwarded-proto"] || (process.env.NODE_ENV === "production" ? "https" : "http");
        const siteUrl = String(process.env.PUBLIC_SITE_URL || `${forwardedProtocol}://${forwardedHost}`).replace(/\/$/, "");
        const idDownloadUrl = `${siteUrl}/member-id/${nextVolunteer.idDownloadToken}`;
        const safeName = escapeEmailHtml(nextVolunteer.name);
        const safeIdDownloadUrl = escapeEmailHtml(idDownloadUrl);
        idEmailDelivery = await sendResendEmail({
          to: nextVolunteer.email,
          subject: "Your Blue Node member ID card is ready",
          text: `Hello ${nextVolunteer.name}, your Blue Node member ID card is ready to download as a PDF: ${idDownloadUrl}. Keep this link private.`,
          html: `<p>Hello ${safeName},</p><p>Your Blue Node member ID card is ready.</p><p><a href="${safeIdDownloadUrl}">Download your ID card as a PDF</a></p><p>Keep this link private. Blue Node Foundation</p>`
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

      await pool.query("DELETE FROM users WHERE volunteer_id = $1 AND user_type = 'volunteer'", [id]);
      await pool.query("DELETE FROM volunteers WHERE id = $1", [id]);
      sendJson(res, 200, { success: true });
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    if (error?.code === "23505" && String(error?.constraint || "").includes("volunteer_code")) {
      sendJson(res, 409, { error: "That volunteer ID is already assigned. Choose a unique ID number." });
      return;
    }
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : "Unexpected server error"
    });
  }
}
