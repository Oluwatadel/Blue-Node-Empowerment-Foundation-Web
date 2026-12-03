import { getPool } from "./_db.js";

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function normalizeSocialLinks(value) {
  let source = value;
  if (typeof source === "string") {
    try { source = JSON.parse(source); } catch { source = {}; }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  return Object.fromEntries(
    ["website", "facebook", "instagram", "linkedin", "x", "tiktok"]
      .map((platform) => [platform, String(source[platform] || "").trim()])
      .filter(([, href]) => href)
  );
}

function normalizeCardTemplate(row) {
  if (!row.template_name) return null;
  return {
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
  };
}

export default async function handler(req, res) {
  if ((req.method || "GET") !== "GET") {
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  try {
    const url = new URL(req.url || "/api/members", "http://localhost");
    const profileToken = String(url.searchParams.get("profile") || "").trim();
    const idDownloadToken = String(url.searchParams.get("id") || "").trim();
    const pool = getPool();

    if (idDownloadToken) {
      const result = await pool.query(
        `SELECT u.name, u.image_url, u.volunteer_code, u.user_type, COALESCE(NULLIF(u.position, ''), u.career) AS position, u.profile_token, u.card_template,
                t.name AS template_name, t.primary_color, t.accent_color, t.tagline,
                t.founder_name, t.founder_title, t.contact_email, t.founder_signature_url,
                t.front_html, t.back_html
         FROM users u
         LEFT JOIN volunteer_card_templates t ON t.id = u.card_template
         WHERE u.id_download_token = $1 AND u.user_type IN ('volunteer', 'team')
           AND u.member_status = 'active' AND u.public_profile_consent = TRUE
           AND u.id_issued_at IS NOT NULL
         LIMIT 1`,
        [idDownloadToken]
      );
      const row = result.rows[0];
      if (!row) {
        sendJson(res, 404, { error: "This member ID has not been issued or is no longer active." });
        return;
      }
      sendJson(res, 200, {
        user: {
          name: row.name,
          photoUrl: row.image_url || "",
          volunteerCode: row.volunteer_code || "",
          userType: row.user_type,
          position: row.position || "",
          profileToken: row.profile_token,
          cardTemplate: row.card_template || "classic",
          cardTemplateConfig: normalizeCardTemplate(row)
        }
      });
      return;
    }

    if (profileToken) {
      const result = await pool.query(
        `SELECT name, image_url, COALESCE(NULLIF(position, ''), career) AS position, volunteer_location, occupation, about, social_links,
                public_details_consent
         FROM users
         WHERE profile_token = $1 AND user_type IN ('volunteer', 'team') AND member_status = 'active'
           AND public_profile_consent = TRUE
         LIMIT 1`,
        [profileToken]
      );
      const row = result.rows[0];
      if (!row) {
        sendJson(res, 404, { error: "This member profile is not active." });
        return;
      }
      sendJson(res, 200, {
        user: {
          name: row.name,
          photoUrl: row.image_url || "",
          position: row.position || "",
          occupation: row.public_details_consent ? row.occupation || "" : "",
          about: row.public_details_consent ? row.about || "" : "",
          location: row.public_details_consent ? row.volunteer_location || "" : "",
          socialLinks: row.public_details_consent ? normalizeSocialLinks(row.social_links) : {}
        }
      });
      return;
    }

    sendJson(res, 400, { error: "A member profile or issued ID token is required." });
  } catch (error) {
    console.error("[api/members] Public member lookup failed:", error instanceof Error ? error.message : "unknown error");
    sendJson(res, 500, { error: "Could not load this member page." });
  }
}
