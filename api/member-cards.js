import { randomUUID } from "node:crypto";
import { getPool } from "./_db.js";
import { verifyAdminSession } from "./_auth.js";
import { escapeEmailHtml, sendResendEmail } from "./_resend.js";

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

const memberSelect = `SELECT u.id, u.name, u.email, u.image_url, u.career, u.position, u.volunteer_code,
    u.user_type, u.volunteer_id, u.member_status, u.id_download_token, u.id_issued_at,
    u.card_template, u.profile_token, u.display_order, v.status AS application_status
  FROM users u LEFT JOIN volunteers v ON v.id = u.volunteer_id`;

function normalizeMember(row) {
  return {
    id: row.id,
    name: row.name || "",
    email: row.email || "",
    photoUrl: row.image_url || "",
    position: row.position || row.career || "",
    volunteerCode: row.volunteer_code || "",
    userType: row.user_type,
    status: row.user_type === "volunteer" ? row.application_status || row.member_status : row.member_status,
    idDownloadToken: row.id_download_token || "",
    idIssuedAt: row.id_issued_at || "",
    cardTemplate: row.card_template || "classic",
    profileToken: row.profile_token || "",
    displayOrder: row.display_order || 1
  };
}

export default async function handler(req, res) {
  if (!verifyAdminSession(req)) {
    sendJson(res, 401, { error: "Admin sign-in required." });
    return;
  }

  const pool = getPool();
  try {
    if (req.method === "GET") {
      const result = await pool.query(`${memberSelect} WHERE u.user_type IN ('team', 'volunteer') ORDER BY u.name ASC`);
      sendJson(res, 200, { members: result.rows.map(normalizeMember) });
      return;
    }
    if (req.method !== "PATCH") {
      sendJson(res, 405, { error: "Method not allowed." });
      return;
    }

    const body = await readJsonBody(req);
    const memberId = String(body.memberId || "").trim();
    const action = String(body.action || "").trim().toLowerCase();
    if (!memberId || !["issue", "reissue", "revoke", "set-status", "set-template"].includes(action)) {
      sendJson(res, 400, { error: "Choose a member and a valid card action." });
      return;
    }

    const client = await pool.connect();
    let row;
    try {
      await client.query("BEGIN");
      const found = await client.query(`${memberSelect} WHERE u.id = $1 AND u.user_type IN ('team', 'volunteer') FOR UPDATE OF u`, [memberId]);
      const member = found.rows[0];
      if (!member) {
        await client.query("ROLLBACK");
        sendJson(res, 404, { error: "Member not found." });
        return;
      }

      if (action === "set-status") {
        const nextStatus = String(body.status || "").toLowerCase();
        if (!["active", "inactive"].includes(nextStatus)) {
          await client.query("ROLLBACK");
          sendJson(res, 400, { error: "Status must be active or inactive." });
          return;
        }
        if (member.user_type === "volunteer" && nextStatus === "active" && member.application_status !== "active") {
          await client.query("ROLLBACK");
          sendJson(res, 409, { error: "Reactivate this volunteer from Volunteer management first." });
          return;
        }
        await client.query(
          `UPDATE users SET member_status = $2,
             id_download_token = CASE WHEN $2 = 'inactive' THEN '' ELSE id_download_token END,
             id_issued_at = CASE WHEN $2 = 'inactive' THEN NULL ELSE id_issued_at END
           WHERE id = $1`,
          [memberId, nextStatus]
        );
        if (member.user_type === "volunteer" && nextStatus === "inactive") {
          await client.query("UPDATE volunteers SET status = 'inactive', id_download_token = '' WHERE id = $1", [member.volunteer_id]);
        }
      } else if (action === "revoke") {
        await client.query("UPDATE users SET id_download_token = '', id_issued_at = NULL WHERE id = $1", [memberId]);
        if (member.user_type === "volunteer" && member.volunteer_id) {
          await client.query("UPDATE volunteers SET id_download_token = '' WHERE id = $1", [member.volunteer_id]);
        }
      } else if (action === "set-template") {
        const cardTemplate = String(body.cardTemplate || "").trim();
        const templateExists = cardTemplate === "classic" || cardTemplate === "modern" || (await client.query("SELECT 1 FROM volunteer_card_templates WHERE id = $1", [cardTemplate])).rows.length > 0;
        if (!templateExists) {
          await client.query("ROLLBACK");
          sendJson(res, 400, { error: "Choose an available ID card template." });
          return;
        }
        await client.query("UPDATE users SET card_template = $2 WHERE id = $1", [memberId, cardTemplate]);
        if (member.user_type === "volunteer" && member.volunteer_id) {
          await client.query("UPDATE volunteers SET card_template = $2 WHERE id = $1", [member.volunteer_id, cardTemplate]);
        }
      } else {
        if (member.member_status !== "active" || (member.user_type === "volunteer" && member.application_status !== "active")) {
          await client.query("ROLLBACK");
          sendJson(res, 409, { error: "Only active users can be issued an ID card." });
          return;
        }
        if (!member.email) {
          await client.query("ROLLBACK");
          sendJson(res, 400, { error: "Add an email address to this user before issuing their card." });
          return;
        }
        const volunteerCode = String(body.volunteerCode ?? member.volunteer_code ?? "").trim();
        const cardTemplate = String(body.cardTemplate ?? member.card_template ?? "classic").trim();
        if (!volunteerCode) {
          await client.query("ROLLBACK");
          sendJson(res, 400, { error: "Set a unique ID number before issuing this card." });
          return;
        }
        const duplicate = await client.query("SELECT id FROM users WHERE volunteer_code = $1 AND id <> $2 LIMIT 1", [volunteerCode, memberId]);
        if (duplicate.rows.length) {
          await client.query("ROLLBACK");
          sendJson(res, 409, { error: "That ID number is already assigned. Choose a unique number." });
          return;
        }
        const templateExists = cardTemplate === "classic" || cardTemplate === "modern" || (await client.query("SELECT 1 FROM volunteer_card_templates WHERE id = $1", [cardTemplate])).rows.length > 0;
        if (!templateExists) {
          await client.query("ROLLBACK");
          sendJson(res, 400, { error: "Choose an available ID card template." });
          return;
        }
        const newToken = randomUUID();
        const profileToken = member.profile_token || randomUUID();
        const updated = await client.query(
          `UPDATE users SET volunteer_code = $2, card_template = $3,
             id_download_token = $4, id_issued_at = NOW(), profile_token = $5,
             public_profile_consent = CASE WHEN user_type = 'team' THEN TRUE ELSE public_profile_consent END
           WHERE id = $1 RETURNING id`,
          [memberId, volunteerCode, cardTemplate, newToken, profileToken]
        );
        if (member.user_type === "volunteer" && member.volunteer_id) {
          await client.query("UPDATE volunteers SET volunteer_code = $2, card_template = $3, id_download_token = $4 WHERE id = $1", [member.volunteer_id, volunteerCode, cardTemplate, newToken]);
        }
      }

      const refreshed = await client.query(`${memberSelect} WHERE u.id = $1`, [memberId]);
      row = refreshed.rows[0];
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    let emailDelivery = null;
      if (action === "issue" || action === "reissue") {
      const member = normalizeMember(row);
      const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost:5173";
      const protocol = req.headers?.["x-forwarded-proto"] || (process.env.NODE_ENV === "production" ? "https" : "http");
      const siteUrl = String(process.env.PUBLIC_SITE_URL || `${protocol}://${host}`).replace(/\/$/, "");
      const downloadUrl = `${siteUrl}/member-id/${member.idDownloadToken}`;
      const safeName = escapeEmailHtml(member.name);
      const safeUrl = escapeEmailHtml(downloadUrl);
      emailDelivery = await sendResendEmail({
        to: member.email,
        subject: "Your Blue Node ID card is ready",
        text: `Hello ${member.name}, your Blue Node ID card is ready to download: ${downloadUrl}. Keep this link private.`,
        html: `<p>Hello ${safeName},</p><p>Your Blue Node ID card is ready.</p><p><a href="${safeUrl}">Download your ID card</a></p><p>Keep this link private. Blue Node Foundation</p>`
      });
    }
    sendJson(res, 200, { member: normalizeMember(row), emailDelivery });
  } catch (error) {
    if (error?.code === "23505") {
      sendJson(res, 409, { error: "That ID number is already assigned. Choose a unique number." });
      return;
    }
    console.error("[api/member-cards] Member card request failed:", error instanceof Error ? error.message : "unknown error");
    sendJson(res, 500, { error: "Could not manage the member ID card." });
  }
}
