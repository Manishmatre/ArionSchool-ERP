# ArionSchool-ERP

ArionSchool ERP workspace.

## Applications

- `backend/` — Node.js and Express API
- `frontend/` — School ERP web application
- `platform-admin/` — SaaS platform administration console
- `website/` and `landing/` — Public website and landing experience
- `mobile/` — Expo mobile application
- `shared/` — School portal preview shared by `frontend/`, `website/` and `landing/`

Keep `shared/` alongside the three web app directories when building from source. Each app uses its own Vite configuration and dependencies. The preview uses sample records and never submits payments or school data.

Environment templates are provided as `.env.example` files. Copy the applicable template to `.env` and replace every placeholder before running an application. Never commit real credentials.

Dependency lockfiles are included for reproducible installs. Historical APK and IPA release binaries are kept out of this GitHub source backup; rebuild them from `mobile/` when needed.

## School portal sign-in

The school app uses `/login`, `/register`, `/forgot-password` and `/reset-password/:token`. Public registration follows the company setting. A student can use **Check again** after the school links their account to a student record.

For Google sign-in, use the same Web client ID in `frontend/.env` (`VITE_GOOGLE_CLIENT_ID`) and `backend/.env` (`GOOGLE_CLIENT_ID`). Follow [Google’s Web client setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) and register each portal origin under **Authorized JavaScript origins**. Local development uses `http://localhost` and `http://localhost:3000`. A Google client secret must never be included in frontend configuration.

Set `FRONTEND_URL` to the public school app URL for password reset links and configure the backend mail transport. The browser regression suite uses an isolated local database and does not send mail to real recipients.
