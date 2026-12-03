import { requestJson } from "./apiClient.js";

export async function fetchSiteContent() {
  return requestJson("/api/content");
}

export async function fetchAdminSession() {
  return requestJson("/api/admin-session");
}

export async function createAdminSession(credentials) {
  return requestJson("/api/admin-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials)
  });
}

export async function endAdminSession() {
  return requestJson("/api/admin-session", { method: "DELETE" });
}

export async function saveSiteContent(content) {
  return requestJson("/api/content", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(content)
  });
}

export async function fetchMessages() {
  return requestJson("/api/messages");
}

export async function createMessage(message) {
  return requestJson("/api/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(message)
  });
}

export async function updateMessage(message) {
  return requestJson("/api/messages", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(message)
  });
}

export async function deleteMessage(messageId) {
  return requestJson("/api/messages", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ id: messageId })
  });
}

export async function fetchVolunteers() {
  return requestJson("/api/volunteers");
}

export async function fetchVolunteerCardTemplates() {
  return requestJson("/api/volunteer-card-templates");
}

export async function saveVolunteerCardTemplate(template) {
  return requestJson("/api/volunteer-card-templates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(template)
  });
}

export async function deleteVolunteerCardTemplate(templateId) {
  return requestJson(`/api/volunteer-card-templates?id=${encodeURIComponent(templateId)}`, { method: "DELETE" });
}

export async function fetchMemberCards() {
  return requestJson("/api/member-cards");
}

export async function updateMemberCard(payload) {
  return requestJson("/api/member-cards", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export async function createVolunteer(volunteer) {
  return requestJson("/api/volunteers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(volunteer)
  });
}

export async function updateVolunteerStatus(volunteer) {
  return requestJson("/api/volunteers", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(volunteer)
  });
}

export async function deleteVolunteer(volunteerId) {
  return requestJson("/api/volunteers", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ id: volunteerId })
  });
}

export async function updateVolunteer(volunteer) {
  return requestJson("/api/volunteers", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(volunteer)
  });
}

export async function fetchVolunteerProfile(profileToken) {
  const { user } = await requestJson(`/api/members?profile=${encodeURIComponent(profileToken)}`);
  return { volunteer: user };
}

export async function fetchVolunteerIdDownload(downloadToken) {
  const { user } = await requestJson(`/api/members?id=${encodeURIComponent(downloadToken)}`);
  return { volunteer: user };
}

async function uploadCloudinaryImage(file, purpose, label) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file?.type)) {
    throw new Error(`Choose a JPG, PNG, or WebP ${label}.`);
  }
  if (file.size > 3 * 1024 * 1024) {
    throw new Error(`The ${label} must be 3 MB or smaller.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  const result = await requestJson("/api/cloudinary-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mimeType: file.type, base64: btoa(binary), purpose })
  });
  if (!result.photoUrl) {
    throw new Error(`The ${label} could not be uploaded. Please try again.`);
  }
  return result.photoUrl;
}

export async function uploadVolunteerPhoto(file) {
  return uploadCloudinaryImage(file, "volunteer-photo", "photo");
}

export async function uploadFounderSignature(file) {
  return uploadCloudinaryImage(file, "founder-signature", "founder signature");
}
