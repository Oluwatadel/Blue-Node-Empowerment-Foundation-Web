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
  return requestJson(`/api/volunteers?profile=${encodeURIComponent(profileToken)}`);
}

export async function uploadVolunteerPhoto(file) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file?.type)) {
    throw new Error("Choose a JPG, PNG, or WebP photo.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("The photo must be 5 MB or smaller.");
  }

  const signature = await requestJson("/api/cloudinary-signature", { method: "POST" });
  const data = new FormData();
  data.append("file", file);
  data.append("api_key", signature.apiKey);
  data.append("timestamp", String(signature.timestamp));
  data.append("folder", signature.folder);
  data.append("upload_preset", signature.uploadPreset);
  data.append("signature", signature.signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, {
    method: "POST",
    body: data
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) {
    throw new Error(result?.error?.message || "The photo could not be uploaded. Please try again.");
  }
  return result.secure_url;
}
