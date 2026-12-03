import { randomUUID } from "node:crypto";
import { getPool } from "./_db.js";
import { verifyAdminSession } from "./_auth.js";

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

function normalize(row) {
  return {
    id: row.id,
    name: row.name,
    primaryColor: row.primary_color,
    accentColor: row.accent_color,
    tagline: row.tagline,
    founderName: row.founder_name,
    founderTitle: row.founder_title,
    contactEmail: row.contact_email,
    founderSignatureUrl: row.founder_signature_url || "",
    frontHtml: row.front_html || "",
    backHtml: row.back_html || ""
  };
}

function cleanText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function validColor(value) {
  return /^#[0-9a-f]{6}$/i.test(String(value || ""));
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

function validCloudinaryImage(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" && /\/image\/upload\//.test(url.pathname);
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (!verifyAdminSession(req)) {
    sendJson(res, 401, { error: "Admin sign-in required." });
    return;
  }

  try {
    const pool = getPool();
    if (req.method === "GET") {
      const result = await pool.query("SELECT * FROM volunteer_card_templates ORDER BY name ASC");
      sendJson(res, 200, { templates: result.rows.map(normalize) });
      return;
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url || "/api/volunteer-card-templates", "http://localhost");
      const id = String(url.searchParams.get("id") || "").trim();
      if (!id || id === "classic" || id === "modern") {
        sendJson(res, 400, { error: "Built-in templates cannot be deleted." });
        return;
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const exists = await client.query("SELECT id FROM volunteer_card_templates WHERE id = $1 FOR UPDATE", [id]);
        if (!exists.rows.length) {
          await client.query("ROLLBACK");
          sendJson(res, 404, { error: "Template not found." });
          return;
        }
        await client.query("UPDATE users SET card_template = 'classic' WHERE card_template = $1", [id]);
        await client.query("UPDATE volunteers SET card_template = 'classic' WHERE card_template = $1", [id]);
        await client.query("DELETE FROM volunteer_card_templates WHERE id = $1", [id]);
        await client.query("COMMIT");
        sendJson(res, 200, { deleted: true, id });
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      return;
    }

    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed." });
      return;
    }

    const body = await readJsonBody(req);
    const name = cleanText(body.name, 60);
    const primaryColor = String(body.primaryColor || "");
    const accentColor = String(body.accentColor || "");
    const tagline = cleanText(body.tagline, 140);
    const founderName = cleanText(body.founderName, 80);
    const founderTitle = cleanText(body.founderTitle, 50);
    const contactEmail = cleanText(body.contactEmail, 120).toLowerCase();
    const founderSignatureUrl = cleanText(body.founderSignatureUrl, 500);
    const frontHtml = String(body.frontHtml || "");
    const backHtml = String(body.backHtml || "");
    const unsafeTemplate = /<\s*(script|iframe|object|embed|form|base|meta|link)\b|\son[a-z]+\s*=|javascript\s*:/i;

    if (!name || !founderName || !founderTitle || !validColor(primaryColor) || !validColor(accentColor) || !validEmail(contactEmail) || !validCloudinaryImage(founderSignatureUrl) || frontHtml.length > 16000 || backHtml.length > 16000 || unsafeTemplate.test(frontHtml) || unsafeTemplate.test(backHtml)) {
      sendJson(res, 400, { error: "Add valid template details. HTML must be under 16,000 characters per side and cannot include scripts, forms, embeds, or event handlers." });
      return;
    }

    const requestedId = cleanText(body.id, 80);
    const id = requestedId || `template-${randomUUID()}`;
    const result = await pool.query(
      `INSERT INTO volunteer_card_templates
        (id, name, primary_color, accent_color, tagline, founder_name, founder_title, contact_email, founder_signature_url, front_html, back_html, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         primary_color = EXCLUDED.primary_color,
         accent_color = EXCLUDED.accent_color,
         tagline = EXCLUDED.tagline,
         founder_name = EXCLUDED.founder_name,
         founder_title = EXCLUDED.founder_title,
         contact_email = EXCLUDED.contact_email,
         founder_signature_url = EXCLUDED.founder_signature_url,
         front_html = EXCLUDED.front_html,
         back_html = EXCLUDED.back_html,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [id, name, primaryColor, accentColor, tagline, founderName, founderTitle, contactEmail, founderSignatureUrl, frontHtml, backHtml]
    );
    sendJson(res, 200, { template: normalize(result.rows[0]) });
  } catch (error) {
    console.error("[api/volunteer-card-templates] Template request failed:", error instanceof Error ? error.message : "unknown error");
    sendJson(res, 500, { error: "Could not load or save ID templates. Apply the latest database migration and try again." });
  }
}
