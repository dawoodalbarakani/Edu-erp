# Web authentication deployment

The Vite web application can run in demo mode for local UI work, or use the API's cookie-backed authentication.

## Required frontend settings

- `VITE_AUTH_REQUIRED=true` enables the login and first-administrator setup routes.
- `VITE_API_BASE_URL` points to the API base, including its version prefix (for example `https://api.example.edu/api/v1`).
- Set the API's `CORS_ORIGINS` to the exact web-app origin(s), comma-separated. The API validates refresh/logout request origins against this allowlist.
- Keep the web application and API on HTTPS in production. The refresh token is an HttpOnly, Secure cookie; the short-lived access token is kept in memory by the API client, not local storage.

## First deployment

1. Apply Prisma migrations and seed the database.
2. Set `JWT_ACCESS_SECRET` and `SECRETS_MASTER_KEY` to independent random secrets of at least 32 characters.
3. Configure `APP_URL`, `CORS_ORIGINS`, `VITE_API_BASE_URL`, and `VITE_AUTH_REQUIRED=true`.
4. Open the web app. If no user exists, the first-administrator setup form calls the one-time bootstrap endpoint. Use a password of at least 12 characters.
5. Subsequent visits restore the session using the HttpOnly refresh cookie. API requests use the in-memory access token and refresh once after an expired access token.

If `VITE_AUTH_REQUIRED` is unset or false, the UI intentionally remains in demo mode and uses its local sample data; do not use demo mode for a production deployment.
