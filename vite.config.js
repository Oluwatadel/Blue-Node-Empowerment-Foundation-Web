import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import contentHandler from "./api/content.js";
import messagesHandler from "./api/messages.js";
import volunteersHandler from "./api/volunteers.js";
import cloudinaryUploadHandler from "./api/cloudinary-upload.js";
import adminSessionHandler from "./api/admin-session.js";
import volunteerCardTemplatesHandler from "./api/volunteer-card-templates.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  for (const key of [
    "DATABASE_URL",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "ADMIN_USERNAME",
    "ADMIN_PASSWORD",
    "ADMIN_SESSION_SECRET",
    "RESEND_API_KEY",
    "RESEND_FROM_EMAIL",
    "VOLUNTEER_ADMIN_EMAIL",
    "PUBLIC_SITE_URL"
  ]) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }

  return {
    plugins: [
      react(),
      {
        name: "local-api-node-handlers",
        configureServer(server) {
          const routes = {
            "/api/content": contentHandler,
            "/api/messages": messagesHandler,
            "/api/volunteers": volunteersHandler,
            "/api/cloudinary-upload": cloudinaryUploadHandler,
            "/api/admin-session": adminSessionHandler,
            "/api/volunteer-card-templates": volunteerCardTemplatesHandler
          };

          server.middlewares.use(async (request, response, next) => {
            const url = new URL(request.url || "/", "http://localhost");
            const handler = routes[url.pathname];

            if (!handler) {
              next();
              return;
            }

            try {
              await handler(request, response);
            } catch (error) {
              response.statusCode = 500;
              response.setHeader("Content-Type", "application/json; charset=utf-8");
              response.end(
                JSON.stringify({
                  error: error instanceof Error ? error.message : "API request failed"
                })
              );
            }
          });
        }
      }
    ]
  };
});
