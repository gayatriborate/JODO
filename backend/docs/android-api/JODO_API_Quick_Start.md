# JODO Android API Quick Start Guide

**Project:** `JODO – जोडो भारत | जोडो लोग | जोडो विचार`  
**Backend:** Laravel 12 + MySQL + Laravel Sanctum  
**Android Runtime:** Capacitor (`com.jodo.app`) / Native Android HTTP clients  
**API Version / Inventory:** `136` compiled `/api/*` routes (`59 GET`, `32 POST`, `31 PATCH`, `10 DELETE`, `4 PUT`)

---

## 1. Base URL & Network Setup (Web vs Emulator vs Physical Phone)

**Do not hardcode `http://127.0.0.1:8000` inside an Android APK.** On an Android device or emulator, `127.0.0.1` refers to the phone itself, not your development machine.

| Environment | Recommended `base_url` | Backend Serve Command |
|---|---|---|
| Computer Browser / Local Postman | `http://127.0.0.1:8000` | `php artisan serve` |
| Android Studio Emulator | `http://10.0.2.2:8000` | `php artisan serve --host=0.0.0.0 --port=8000` |
| Physical Android Phone (Same Wi-Fi LAN) | `http://<YOUR_PC_LAN_IP>:8000` (e.g. `http://192.168.0.104:8000`) | `php artisan serve --host=0.0.0.0 --port=8000` |
| Production | `https://api.yourdomain.com` | HTTPS reverse proxy |

### Windows / Capacitor Checklist
1. Start Laravel bound to all interfaces so your phone on LAN can reach it:
   ```bash
   cd backend
   D:\Darshan\php\php.exe artisan serve --host=0.0.0.0 --port=8000
   ```
2. Ensure Windows Firewall allows inbound TCP on port `8000`.
3. In `frontend/capacitor.config.json`, cleartext HTTP is currently enabled for local development:
   ```json
   {
     "appId": "com.jodo.app",
     "appName": "JODO",
     "webDir": "dist",
     "server": {
       "androidScheme": "http",
       "cleartext": true
     }
   }
   ```
4. For production Android builds, switch `base_url` to `https://...` and tighten cleartext rules.
5. Check `config/cors.php`: only `http://localhost(:port)` and `http://127.0.0.1(:port)` are in `allowed_origins_patterns`. Native HTTP clients ignore CORS, while Capacitor WebViews using a custom LAN origin may need `APP_URL` / CORS origin alignment if not calling over native HTTP.

---

## 2. Authentication Flows for Android

JODO uses **Laravel Sanctum** with **two separate `Authenticatable` models**:
- `App\Models\User` (`user.active` middleware) -> Token variable `{{auth_token}}`
- `App\Models\Admin` (`admin.active` middleware) -> Token variable `{{admin_token}}`

> **Critical Android Auth Rule:**  
> Standard web endpoints `POST /api/register` and `POST /api/login` authenticate via Laravel's `web` session cookie and **do NOT return a Sanctum Bearer `token`** in JSON.  
> For Android Bearer-token authentication, use the **OTP flows** (`POST /api/register/verify-otp` and `POST /api/login/verify-otp`) for citizens, and `POST /api/admin/login` for admins.

### A. Citizen Registration (OTP -> Bearer Token)
1. Call `GET /api/communities?per_page=100` and `GET /api/locations/states` -> `GET /api/locations/states/{state}/districts` to populate dropdowns.
2. Call `POST /api/register/send-otp` (optionally `multipart/form-data` if uploading `profile_photo`).  
   Server validates input, stores an `OtpChallenge`, and emails a 6-digit OTP (throttled `5 requests / min`).
3. Call `POST /api/register/verify-otp` with `{ "email": "...", "otp": "123456" }`.
4. Response (`201 Created`) returns `{ "message": "...", "token": "<sanctum_token>", "user": { ... } }`.
5. Store `token` securely and send `Authorization: Bearer <token>` on subsequent requests.

### B. Citizen Login (OTP -> Bearer Token)
1. Call `POST /api/login/send-otp` with `{ "email": "citizen@example.com" }` (throttled `5 / min`).
2. Call `POST /api/login/verify-otp` with `{ "email": "citizen@example.com", "otp": "123456" }` (throttled `10 / min`).
3. Response (`200 OK`) returns `{ "message": "Login successful.", "token": "<sanctum_token>", "user": { ... } }`.

### C. Admin Login & Mandatory Temporary Password Change
1. Call `POST /api/admin/login` with `{ "identifier": "<email_or_username>", "password": "..." }` (throttled `5 / min`).
2. Response (`200 OK`) returns `{ "token": "<admin_sanctum_token>", "admin": { ..., "must_change_password": true|false, "assigned_scope": { ... } } }`.
3. Note: `/api/admin/login` does **not** return `admin.permissions`; call `GET /api/admin/me` with `Authorization: Bearer {{admin_token}}` to inspect `permissions`.
4. If `must_change_password` is `true`, **all protected `/api/admin/*` endpoints (except `/api/admin/me` and `/api/admin/change-password`) return `428 Precondition Required`** until you call `POST /api/admin/change-password`.

---

## 3. Standard Request Headers

Always send:
```http
Accept: application/json
```
For JSON payloads:
```http
Content-Type: application/json
```
For authenticated requests:
```http
Authorization: Bearer <auth_token_or_admin_token>
```
For file uploads (`multipart/form-data`), **do NOT manually hardcode a `Content-Type: application/json` header**; let OkHttp / Retrofit / Axios / Postman set `multipart/form-data; boundary=...`.

---

## 4. File Uploads & Laravel `_method` Spoofing (Important!)

PHP/Laravel only parses `multipart/form-data` natively on HTTP **`POST`** requests. Several update endpoints are registered as `PATCH` or `PUT` and accept files:
- `PATCH /api/profile` (`profile_photo`)
- `PATCH /api/event-proposals/{event}` (`image`)
- `PATCH /api/communities/{community}/announcements/{announcement}` (`image`, `attachment`)
- `PATCH /api/admin/communities/{community}` (`image`)
- `PATCH /api/admin/communities/{community}/announcements/{announcement}` (`image`, `attachment`)
- `PATCH /api/admin/events/{event}` (`image`)
- `PATCH /api/admin/content/{content}` (`image`)
- `PUT /api/admin/reports/{report}` (`file`)

When sending files to these endpoints from Android/Postman, send **`POST`** with **`multipart/form-data`** and include a text field:
```text
_method = PATCH   (or PUT for /api/admin/reports/{report})
```
*(In Retrofit/OkHttp, use `@POST` with `@Multipart` + `@Part("_method") RequestBody method`.)*

---

## 5. Handling Returned Media & Download URLs on Android

Laravel generates public asset URLs via `Storage::disk('public')->url($path)` using `APP_URL` from `.env` (for example `http://127.0.0.1:8000/storage/...` or `http://localhost:8000/storage/...`).

On a physical Android phone:
- If an API response returns `http://127.0.0.1:8000/storage/events/photo.jpg`, your Android client must normalize `http://localhost(:port)` / `http://127.0.0.1(:port)` to your active `base_url` before loading the image into Glide/Coil/WebView.
- **Protected binary streams** (require Bearer token):
  - `GET /api/community-payment/qr` -> raw image bytes (UPI QR)
  - `GET /api/admin/community-payments/{payment}/screenshot` -> raw image bytes (Super Admin only)
- **Public PDF download**:
  - `GET /api/reports/{report}/download` -> `application/pdf` attachment (`jodo-report-{id}.pdf`)

---

## 6. Pagination, Maintenance Mode & HTTP Status Codes

### Standard Laravel Paginated Response Keys
Endpoints such as `GET /api/communities`, `GET /api/events`, `GET /api/issues`, `GET /api/content`, `GET /api/reports`, `GET /api/my-*` return Laravel `LengthAwarePaginator` JSON (`data`, `current_page`, `last_page`, `per_page`, `total`, `next_page_url`, `prev_page_url`).  
Note that some admin endpoints (`GET /api/admin/users`, `GET /api/admin/communities`, `GET /api/admin/issues`, `GET /api/admin/events`, `GET /api/admin/content`, `GET /api/admin/reports`, `GET /api/admin/contact-messages`, `GET /api/notifications`, `GET /api/admin/notifications`) return a custom `{ "data": [...], "meta": { "current_page", "last_page", "per_page", "total" }, ... }` envelope instead. Check each endpoint's documented response shape!

### Global Maintenance Mode (`503`)
When `system_settings.maintenance_mode` is `true`, **all non-exempt public & user routes** return:
```json
{
  "message": "JODO is temporarily under maintenance.",
  "maintenance_mode": true
}
```
Exempt paths: `/api/maintenance-status`, `/api/login*`, `/api/register*`, `/api/forgot-password`, `/api/reset-password`, `/api/admin*`, or any authenticated `Admin`.

### HTTP Status Code Summary
| Code | Meaning |
|---|---|
| `200` | Success (read / update / delete / login) |
| `201` | Resource created (`POST`) |
| `401` | `{"message": "Unauthenticated."}` or invalid admin credentials |
| `403` | Inactive account, missing permission, scope violation, or feature disabled |
| `404` | Resource not found / draft / private item hidden |
| `409` | State conflict (e.g., already registered for event, proposal not awaiting review) |
| `413` | `PostTooLargeException` — upload exceeds PHP/server POST size limit |
| `422` | Validation error (`{"message": "...", "errors": {"field": ["..."]}}`) or business rule error (OTP invalid/expired) |
| `428` | Admin must change temporary password (`must_change_password: true`) |
| `429` | Throttle / OTP resend / anti-spam contact message limit reached |
| `500` | Server error (e.g., mail transport failure during OTP email) |
| `503` | Maintenance mode enabled (`maintenance_mode: true`) |

---

## 7. Quick Postman Setup
1. Import `JODO_Postman_Collection.json` into Postman.
2. Import `JODO_Postman_Environment_Local.json` and select it in the top-right Environment dropdown.
3. Adjust `base_url` if testing from a remote device or different port.
4. Run **2. Authentication -> Citizen Login: Verify OTP** (after **Send OTP**) or **16. Admin APIs -> 16.1 Admin Auth -> Admin Login**.
5. Postman automatically saves `token` into `{{auth_token}}` or `{{admin_token}}` via collection test scripts (or you can paste them manually in Environment variables).
