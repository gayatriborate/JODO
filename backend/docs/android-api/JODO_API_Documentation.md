# JODO Backend API Documentation (Complete Reference)

**Project:** `JODO – जोडो भारत | जोडो लोग | जोडो विचार`  
**Framework:** Laravel 12 (`routes/api.php`)  
**Database:** MySQL  
**Authentication:** Laravel Sanctum (`Authorization: Bearer <token>`)  
**Audience:** Android Frontend Developer (Capacitor / Native Android)

> **Accuracy Note:** Every endpoint, HTTP method, middleware guard, validation rule, status code, and payload field in this document was traced directly from `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/app/Http/Middleware/*`, `backend/app/Support/*`, `backend/app/Models/*`, and `backend/app/Http/Controllers/*`. Unexecuted JSON response examples are clearly marked as **code-derived illustrative examples** matching the exact controller serialization logic.

---

## Table of Contents & API Inventory Summary

**Total Compiled `/api/*` Routes:** `136`  
**HTTP Method Breakdown:** `GET`: `59` | `POST`: `32` | `PATCH`: `31` | `DELETE`: `10` | `PUT`: `4`

| Module | Routes | Auth Required | Notes |
|---|---:|---|---|
| 1. System & Site Branding | 2 | No | Maintenance flag, platform branding & logo |
| 2. Authentication (Citizen) | 10 | Partial (2 Yes, 8 No) | Use OTP flows for Bearer tokens on mobile |
| 3. User Profile | 1 | Yes (`User`) | Profile update & avatar upload |
| 4. Locations | 2 | No | Active states & districts |
| 5. Communities & Discussions | 9 | Partial (2 No, 7 Yes) | Join/leave, members, real-time messages |
| 6. Community Announcements (Citizen Route) | 6 | Yes (`User`) | Member read; write routes carry `user.active` quirk |
| 7. Community Payments (Citizen) | 4 | Yes (`User`) | Joining fee, UPI QR stream, proof upload |
| 8. Events & Registrations | 4 | Partial (2 Opt/Conditional, 2 Yes) | Community events gated to members |
| 9. Citizen Event Proposals | 3 | Yes (`User`) | Propose & resubmit events for approval |
| 10. Civic Issues (People's Voice) | 5 | Partial (2 No, 3 Yes) | Report issues, tracking ID, community suggestions |
| 11. Public Leadership & Ideas | 4 | Partial (2 No, 2 Yes) | Published articles & citizen idea submissions |
| 12. Public Reports | 2 | No | Published reports & PDF stream download |
| 13. Citizen Notifications | 3 | Yes (`User`) | List, mark read, mark all read |
| 14. Public Contact Us | 2 | No (Optional on POST) | Public contact info & throttled contact form |
| 15. Public Website CMS Pages | 1 | No | Published CMS content for `home` / `about` |
| 16. Admin APIs (16.1 – 16.12) | 78 | Partial (1 No, 77 Yes `Admin`) | Scoped RBAC console APIs (`{{admin_token}}`) |
| **Total** | **136** | — | — |

---

## Global Architecture, Headers & Middleware

### Base URL Variable
- Documentation variable: `{{base_url}}` (e.g., `http://192.168.0.104:8000` for LAN phone, `http://10.0.2.2:8000` for Android Emulator, `https://api.yourdomain.com` for production).

### Common Headers
- `Accept: application/json` (always recommended so Laravel always returns JSON exceptions cleanly)
- `Content-Type: application/json` (for JSON bodies; omit on `multipart/form-data` uploads)
- `Authorization: Bearer {{auth_token}}` (for Citizen `auth:sanctum` + `user.active` routes)
- `Authorization: Bearer {{admin_token}}` (for Admin `auth:sanctum` + `admin.active` routes)

### Global Error Payloads (`bootstrap/app.php` & Middleware)
- **`401 Unauthenticated`:**
  ```json
  { "message": "Unauthenticated." }
  ```
- **`403 Inactive / Wrong Guard` (`user.active`):**
  ```json
  { "message": "This account cannot access user services." }
  ```
- **`403 Inactive Admin` (`admin.active`):** *(revokes current token)*
  ```json
  { "message": "Your admin account is inactive." }
  ```
- **`403 Missing Permission` (`admin.permission:*`):**
  ```json
  { "message": "Your admin role is not permitted to access this resource." }
  ```
- **`413 Payload Too Large` (`PostTooLargeException`):**
  ```json
  {
    "message": "Uploaded file is too large. Please upload a smaller file.",
    "errors": { "image": ["Uploaded file is too large. Please upload a smaller file."] }
  }
  ```
- **`422 Validation Failed` (Standard Laravel):**
  ```json
  {
    "message": "The given data was invalid.",
    "errors": {
      "field_name": ["Validation message here."]
    }
  }
  ```
- **`428 Admin Must Change Temporary Password` (`admin.password.changed`):**
  ```json
  {
    "message": "You must change your temporary password before continuing.",
    "must_change_password": true
  }
  ```
- **`503 Maintenance Mode` (`EnsureMaintenanceMode`):**
  ```json
  {
    "message": "JODO is temporarily under maintenance.",
    "maintenance_mode": true
  }
  ```

### Admin Roles & Permission Matrix (`App\Support\AdminPermissions`)
1. **`super-admin`**: All permissions (`dashboard.view`, `analytics.view`, `users.manage`, `admins.manage`, `communities.manage`, `issues.manage`, `events.manage`, `announcements.manage`, `chat.moderate`, `content.manage`, `reports.manage`, `admin.profile`, `admin.logout`, `admin.settings`, `website.manage`, `payments.manage`) — platform-wide scope.
2. **`national-administrator`**: Same as Super Admin **except** `admin.settings`, `website.manage`, and `payments.manage` — national scope (`India`).
3. **`state-administrator`**: `dashboard.view`, `analytics.view`, `users.manage`, `admins.manage`, `communities.manage`, `issues.manage`, `events.manage`, `announcements.manage`, `chat.moderate`, `reports.manage`, `admin.profile`, `admin.logout` — scoped to `admin.state_id`.
4. **`district-administrator`**: Same permission set as `state-administrator` — scoped to `admin.district_id`.
5. **`community-coordinator`**: `dashboard.view`, `analytics.view`, `users.manage`, `communities.manage`, `events.manage`, `announcements.manage`, `chat.moderate`, `reports.manage`, `admin.profile`, `admin.logout` — scoped to `admin.community_id`.
6. **`content-moderator`**: `dashboard.view`, `analytics.view`, `content.manage`, `reports.moderation`, `chat.moderate`, `admin.profile`, `admin.logout` — platform-wide content moderation.

> Note: Every mutating (`POST`, `PUT`, `PATCH`, `DELETE`) `/api/admin/*` route behind `RecordAdminActivity` returning status `< 400` automatically inserts a row into `audit_logs`.

---

## Module 1: System & Site Branding (2 APIs)

### 1.1 Get Maintenance Status
- **Method:** `GET` | **Endpoint:** `/api/maintenance-status`
- **Full URL:** `{{base_url}}/api/maintenance-status`
- **Description:** Returns whether platform maintenance mode is currently active. Exempt from `503` maintenance block.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`
- **Parameters:** None (`No path, query, or body parameters`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "maintenance_mode": false }
  ```
- **Error Responses:** None expected (`200`).
- **HTTP Status Codes:** `200`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/maintenance-status" -H "Accept: application/json"
  ```

### 1.2 Get Site Branding
- **Method:** `GET` | **Endpoint:** `/api/site-branding`
- **Full URL:** `{{base_url}}/api/site-branding`
- **Description:** Returns configured platform name and custom website logo URL (or `null` when default JODO logo is active).
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "platform_name": "JODO",
    "logo_url": "http://127.0.0.1:8000/storage/branding/logo/logo.png"
  }
  ```
- **Error Responses:** `503` if maintenance mode enabled.
- **HTTP Status Codes:** `200`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/site-branding" -H "Accept: application/json"
  ```

---

## Module 2: Authentication — Citizen & Password Reset (10 APIs)

> **Mobile Note:** `POST /api/register/verify-otp` and `POST /api/login/verify-otp` return a Sanctum Bearer `token`. `POST /api/register` and `POST /api/login` authenticate using Laravel `web` session cookies and do **not** return a `token`.

### 2.1 Citizen Direct Register (Session Cookie Only)
- **Method:** `POST` | **Endpoint:** `/api/register`
- **Full URL:** `{{base_url}}/api/register`
- **Description:** Creates a `registered-citizen` user immediately with password and logs in via web session cookie. Does not return a Bearer token.
- **Auth Required:** No | **Role/Permission:** Public (blocked `403` if `allow_citizen_registration` is `false`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json` or `multipart/form-data` (if uploading `profile_photo`)
- **Path / Query Params:** None
- **Request Body & Validation Rules:**
  | Field | Type | Rules |
  |---|---|---|
  | `fullName` | string | `required`, `max:255` |
  | `email` | string | `required`, `email`, `max:255`, unique in `users.email` (ignoring soft-deleted) |
  | `mobile` | string | `required`, `regex:/^\d{10}$/`, unique in `users.mobile` (ignoring soft-deleted) |
  | `password` | string | `required`, `min:8`, `confirmed` |
  | `password_confirmation` | string | `required` (must match `password`) |
  | `state` | string | `required`, `max:255` (exact state name) |
  | `district` | string | `required`, `max:255` (exact district name) |
  | `city` | string | `required`, `max:255` |
  | `profession` | string | `nullable`, `max:255` |
  | `age_range` | string | `nullable`, `max:30` |
  | `language` | string | `nullable`, `max:30` |
  | `community_id` | integer | `nullable`, must exist in `communities` with `status='active'` |
  | `profile_photo` | file | `nullable`, `image`, `mimes:jpg,jpeg,png,webp`, `max:2048` (2 MB) |
  | `terms` | boolean | `accepted` (`true`, `1`, `"yes"`, `"on"`) |
  | `privacy` | boolean | `accepted` |
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Registration successful.",
    "user": {
      "id": 12,
      "name": "Aarav Deshmukh",
      "email": "aarav@example.com",
      "mobile": "9876543210",
      "account_status": "active",
      "email_verified_at": null,
      "created_at": "2026-12-17T05:00:00.000000Z",
      "role": { "id": 2, "name": "Registered Citizen", "slug": "registered-citizen" },
      "profile": {
        "id": 12,
        "user_id": 12,
        "city": "Pune",
        "state_id": 14,
        "district_id": 230,
        "profession": "Teacher",
        "age_range": "26-35",
        "preferred_language": "en",
        "profile_photo": null
      },
      "community": { "id": 3, "name": "Teacher Jodo", "slug": "teacher-jodo" },
      "communities": [{ "id": 3, "name": "Teacher Jodo", "slug": "teacher-jodo" }]
    }
  }
  ```
- **Error Responses:** `403` (`Citizen registration is currently disabled.`), `422` (validation errors e.g. email/mobile taken).
- **HTTP Status Codes:** `201`, `403`, `422`
- **Example Request:**
  ```json
  {
    "fullName": "Aarav Deshmukh",
    "email": "aarav@example.com",
    "mobile": "9876543210",
    "password": "Password@123",
    "password_confirmation": "Password@123",
    "state": "Maharashtra",
    "district": "Pune",
    "city": "Pune",
    "community_id": 3,
    "terms": true,
    "privacy": true
  }
  ```

### 2.2 Registration: Send Email OTP
- **Method:** `POST` | **Endpoint:** `/api/register/send-otp`
- **Full URL:** `{{base_url}}/api/register/send-otp`
- **Description:** Validates registration details, saves optional `profile_photo`, and emails a 6-digit verification OTP (`OtpChallenge`). Throttled `5,1`.
- **Auth Required:** No | **Role/Permission:** Public (`throttle:5,1`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json` or `multipart/form-data`
- **Request Body & Validation Rules:** Same as `POST /api/register` **without** `password` and `password_confirmation`.
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "OTP sent successfully. Please check your email.",
    "expires_in": 300
  }
  ```
- **Error Responses:** `403` (disabled), `422` (validation), `429` (`OTP resend limit reached. Please try again later.`), `500` (`Unable to send OTP email.`).
- **HTTP Status Codes:** `200`, `403`, `422`, `429`, `500`
- **Example Request:**
  ```json
  {
    "fullName": "Aarav Deshmukh",
    "email": "aarav@example.com",
    "mobile": "9876543210",
    "state": "Maharashtra",
    "district": "Pune",
    "city": "Pune",
    "profession": "Engineer",
    "age_range": "26-35",
    "language": "en",
    "community_id": 3,
    "terms": true,
    "privacy": true
  }
  ```

### 2.3 Registration: Verify OTP (Returns Bearer Token)
- **Method:** `POST` | **Endpoint:** `/api/register/verify-otp`
- **Full URL:** `{{base_url}}/api/register/verify-otp`
- **Description:** Verifies the 6-digit registration OTP, creates the verified `User`, `Profile`, `PrivacyConsent` records, optional free lifetime `CommunityMember`, and returns a Sanctum Bearer token.
- **Auth Required:** No | **Role/Permission:** Public (`throttle:10,1`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `email`: `required|email`
  - `otp`: `required|digits:6`
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Registration successful.",
    "token": "1|randomSanctumPlainTextToken...",
    "user": { "id": 12, "name": "Aarav Deshmukh", "email": "aarav@example.com", "...": "..." }
  }
  ```
- **Error Responses:**
  - `422`: `{"message": "OTP not found. Please request a new OTP."}`, `{"message": "OTP expired. Please request a new OTP."}`, or `{"message": "Invalid OTP.", "attempts_remaining": 4}`
  - `429`: `{"message": "Maximum OTP attempts reached. Request a new OTP."}`
- **HTTP Status Codes:** `201`, `422`, `429`
- **Example Request:**
  ```json
  { "email": "aarav@example.com", "otp": "482910" }
  ```

### 2.4 Citizen Password Login (Session Cookie Only)
- **Method:** `POST` | **Endpoint:** `/api/login`
- **Full URL:** `{{base_url}}/api/login`
- **Description:** Authenticates an active citizen via email or 10-digit mobile + password using Laravel `web` session guard. Does not return a Bearer token.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `identifier`: `required|string` (contains `@` -> matches `email`, else matches `mobile`)
  - `password`: `required|string`
  - `remember`: `optional|boolean`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Login successful.",
    "user": { "id": 12, "name": "Aarav Deshmukh", "...": "..." }
  }
  ```
- **Error Responses:** `403` (`Your account is suspended or inactive.`), `422` (`{"message": "The provided credentials are invalid.", "errors": {"identifier": ["The provided credentials are invalid."]}}`).
- **HTTP Status Codes:** `200`, `403`, `422`
- **Example Request:**
  ```json
  { "identifier": "aarav@example.com", "password": "Password@123", "remember": false }
  ```

### 2.5 Citizen Login: Send Email OTP
- **Method:** `POST` | **Endpoint:** `/api/login/send-otp`
- **Full URL:** `{{base_url}}/api/login/send-otp`
- **Description:** Sends a 6-digit login OTP to an active citizen account (`account_status='active'`, non-admin role). Throttled `5,1`.
- **Auth Required:** No | **Role/Permission:** Public (`throttle:5,1`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `email`: `required|email`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "OTP sent successfully. Please check your email.",
    "expires_in": 300
  }
  ```
- **Error Responses:** `422` (`Unable to send OTP. Check your email or account status.`), `429` (OTP resend limit), `500` (mail error).
- **HTTP Status Codes:** `200`, `422`, `429`, `500`
- **Example Request:**
  ```json
  { "email": "aarav@example.com" }
  ```

### 2.6 Citizen Login: Verify OTP (Returns Bearer Token)
- **Method:** `POST` | **Endpoint:** `/api/login/verify-otp`
- **Full URL:** `{{base_url}}/api/login/verify-otp`
- **Description:** Verifies the 6-digit login OTP and issues a Sanctum Bearer token (`jodo-auth`). Throttled `10,1`.
- **Auth Required:** No | **Role/Permission:** Public (`throttle:10,1`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `email`: `required|email`
  - `otp`: `required|digits:6`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Login successful.",
    "token": "2|randomSanctumPlainTextToken...",
    "user": { "id": 12, "name": "Aarav Deshmukh", "communities": [], "...": "..." }
  }
  ```
- **Error Responses:** `422` (OTP not found / expired / invalid / `Account not found or inactive.`), `429` (max attempts).
- **HTTP Status Codes:** `200`, `422`, `429`
- **Example Request:**
  ```json
  { "email": "aarav@example.com", "otp": "482910" }
  ```

### 2.7 Forgot Password (Send Reset Link)
- **Method:** `POST` | **Endpoint:** `/api/forgot-password`
- **Full URL:** `{{base_url}}/api/forgot-password`
- **Description:** Dispatches Laravel's password reset email for a citizen account.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:** `email`: `required|email`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Password reset link sent." }
  ```
- **Error Responses:** `422` (`{"message": "Unable to send password reset link."}` or validation errors).
- **HTTP Status Codes:** `200`, `422`
- **Example Request:**
  ```json
  { "email": "aarav@example.com" }
  ```

### 2.8 Reset Password
- **Method:** `POST` | **Endpoint:** `/api/reset-password`
- **Full URL:** `{{base_url}}/api/reset-password`
- **Description:** Resets a citizen's password using the email reset `token`.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `email`: `required|email`
  - `token`: `required|string`
  - `password`: `required|string|min:8|confirmed`
  - `password_confirmation`: `required|string`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Password reset successful." }
  ```
- **Error Responses:** `422` (`{"message": "Unable to reset password."}` or validation errors).
- **HTTP Status Codes:** `200`, `422`
- **Example Request:**
  ```json
  {
    "email": "aarav@example.com",
    "token": "reset-token-from-email",
    "password": "NewPassword@123",
    "password_confirmation": "NewPassword@123"
  }
  ```

### 2.9 Get Authenticated Citizen User
- **Method:** `GET` | **Endpoint:** `/api/user`
- **Full URL:** `{{base_url}}/api/user`
- **Description:** Returns the authenticated citizen's profile, role, primary `community`, and all joined `communities`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "user": {
      "id": 12,
      "name": "Aarav Deshmukh",
      "email": "aarav@example.com",
      "mobile": "9876543210",
      "account_status": "active",
      "email_verified_at": "2026-12-17T05:00:00.000000Z",
      "created_at": "2026-12-17T05:00:00.000000Z",
      "role": { "id": 2, "name": "Registered Citizen", "slug": "registered-citizen" },
      "profile": {
        "id": 12,
        "user_id": 12,
        "city": "Pune",
        "state_id": 14,
        "district_id": 230,
        "state": { "id": 14, "name": "Maharashtra" },
        "district": { "id": 230, "name": "Pune" },
        "profession": "Engineer",
        "age_range": "26-35",
        "preferred_language": "en",
        "profile_photo": "profiles/avatar.jpg"
      },
      "community": { "id": 3, "name": "Teacher Jodo", "slug": "teacher-jodo" },
      "communities": [{ "id": 3, "name": "Teacher Jodo", "slug": "teacher-jodo" }]
    }
  }
  ```
- **Error Responses:** `401`, `403` (`user.active`), `503` (maintenance mode).
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/user" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 2.10 Citizen Logout
- **Method:** `POST` | **Endpoint:** `/api/logout`
- **Full URL:** `{{base_url}}/api/logout`
- **Description:** Deletes the current Sanctum personal access token (no-op if authenticated via session `TransientToken`).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Logout successful." }
  ```
- **Error Responses:** `401`, `403`, `503`
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X POST "{{base_url}}/api/logout" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

---

## Module 3: User Profile (1 API)

### 3.1 Update Citizen Profile
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` for `multipart/form-data` with `profile_photo`)*
- **Endpoint:** `/api/profile`
- **Full URL:** `{{base_url}}/api/profile`
- **Description:** Updates authenticated citizen's name, location, profile fields, and/or profile photo. Dispatches an account update notification.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`, `Content-Type: application/json` (or `multipart/form-data`)
- **Path / Query Params:** None
- **Request Body & Validation Rules:**
  | Field | Type | Rules |
  |---|---|---|
  | `name` | string | `sometimes`, `required`, `max:255` |
  | `email` | — | **`prohibited`** (sending `email` causes `422`) |
  | `city` | string | `sometimes`, `nullable`, `max:100` |
  | `profession` | string | `sometimes`, `nullable`, `max:100` |
  | `age_range` | string | `sometimes`, `nullable`, `max:30` |
  | `preferred_language` | string | `sometimes`, `nullable`, `max:30` |
  | `state_id` | integer | `sometimes`, `nullable`, `exists:states,id` (changing `state_id` without `district_id` resets `district_id` to `null`) |
  | `district_id` | integer | `sometimes`, `nullable`, `exists:districts,id` belonging to resolved `state_id` |
  | `profile_photo` | file | `sometimes`, `nullable`, `image`, `max:5120` (5 MB) |
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Profile updated successfully." }
  ```
- **Error Responses:** `401`, `403`, `413`, `422` (e.g. `email` prohibited or mismatched `district_id`), `503`.
- **HTTP Status Codes:** `200`, `401`, `403`, `413`, `422`, `503`
- **Example Request:**
  ```json
  {
    "name": "Aarav S. Deshmukh",
    "city": "Nashik",
    "profession": "Educator",
    "preferred_language": "mr"
  }
  ```

---

## Module 4: Locations (2 APIs)

### 4.1 List Active States
- **Method:** `GET` | **Endpoint:** `/api/locations/states`
- **Full URL:** `{{base_url}}/api/locations/states`
- **Description:** Returns all active Indian states and union territories sorted alphabetically.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [
      { "id": 14, "name": "Maharashtra", "code": "MH", "type": "state" }
    ]
  }
  ```
- **HTTP Status Codes:** `200`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/locations/states" -H "Accept: application/json"
  ```

### 4.2 List Active Districts by State
- **Method:** `GET` | **Endpoint:** `/api/locations/states/{state}/districts`
- **Full URL:** `{{base_url}}/api/locations/states/{{state_id}}/districts`
- **Description:** Returns active districts belonging to an active state.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`
- **Path Parameters:** `state` (`integer`, active State ID)
- **Query / Body Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [
      { "id": 230, "state_id": 14, "name": "Pune", "code": "PUN" }
    ]
  }
  ```
- **Error Responses:** `404` (state not found or `is_active` is false), `503`.
- **HTTP Status Codes:** `200`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/locations/states/14/districts" -H "Accept: application/json"
  ```

---

## Module 5: Communities & Community Discussions (9 APIs)

### 5.1 List Active Communities
- **Method:** `GET` | **Endpoint:** `/api/communities`
- **Full URL:** `{{base_url}}/api/communities`
- **Description:** Returns paginated active communities (`per_page` default `100`, max `100`) plus distinct `categories`.
- **Auth Required:** No | **Role/Permission:** Public
- **Headers:** `Accept: application/json`
- **Query Parameters:**
  - `search` (`string`, `nullable`, `max:150`) — matches `name` (`LIKE`)
  - `category` (`string`, `nullable`, `max:100`) — exact category match
  - `per_page` (`integer`, `min:1`, `max:100`, default `100`)
  - `page` (`integer`, standard paginator)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 1,
        "name": "Actor Jodo",
        "slug": "actor-jodo",
        "description": "...",
        "icon": "🎭",
        "image": null,
        "category": "Arts",
        "featured": false,
        "status": "active",
        "state_id": null,
        "district_id": null,
        "memberships_count": 18
      }
    ],
    "last_page": 1,
    "per_page": 100,
    "total": 12,
    "categories": ["Arts", "Education"]
  }
  ```
- **HTTP Status Codes:** `200`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/communities?search=Jodo&per_page=20" -H "Accept: application/json"
  ```

### 5.2 Get Single Community Details
- **Method:** `GET` | **Endpoint:** `/api/communities/{community}`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}`
- **Description:** Returns public details and `memberships_count` for an active community.
- **Auth Required:** No | **Role/Permission:** Public
- **Path Parameters:** `community` (`integer` ID)
- **Query / Body Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "community": {
      "id": 1,
      "name": "Actor Jodo",
      "slug": "actor-jodo",
      "description": "...",
      "icon": "🎭",
      "image": null,
      "category": "Arts",
      "featured": false,
      "status": "active",
      "state_id": null,
      "district_id": null,
      "memberships_count": 18
    }
  }
  ```
- **Error Responses:** `404` (not found or inactive), `503`.
- **HTTP Status Codes:** `200`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/communities/1" -H "Accept: application/json"
  ```

### 5.3 Get My Joined Communities
- **Method:** `GET` | **Endpoint:** `/api/my-community`
- **Full URL:** `{{base_url}}/api/my-community`
- **Description:** Returns all communities joined by the authenticated citizen plus backward-compatible `community` (first entry).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "communities": [
      {
        "id": 1,
        "name": "Actor Jodo",
        "slug": "actor-jodo",
        "memberships_count": 18,
        "membership_id": 44,
        "joined_at": "2026-12-01T10:00:00.000000Z",
        "membership_status": "active"
      }
    ],
    "community": { "id": 1, "name": "Actor Jodo", "membership_id": 44 }
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/my-community" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.4 Join a Community
- **Method:** `POST` | **Endpoint:** `/api/communities/{community}/join`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/join`
- **Description:** Joins an active community. A citizen's **first-ever community join is free**. Any subsequent community join requires an approved `CommunityJoinPayment` for that community.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Body Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Community joined successfully.",
    "community": { "id": 2, "name": "Teacher Jodo", "memberships_count": 12 }
  }
  ```
- **Error Responses:**
  - `403`: `{"message": "Payment approval is required before joining this community.", "payment_required": true}`
  - `422`: `{"message": "This community is inactive."}` or `{"message": "You have already joined this community."}`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X POST "{{base_url}}/api/communities/2/join" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.5 Leave Any Primary Community
- **Method:** `DELETE` | **Endpoint:** `/api/communities/leave`
- **Full URL:** `{{base_url}}/api/communities/leave`
- **Description:** Removes the authenticated citizen's first active `CommunityMember` record and sets `left_at` on the corresponding `CommunityJoinHistory`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Community left successfully." }
  ```
- **Error Responses:** `404` (`{"message": "You are not a member of this community."}`), `401`, `403`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X DELETE "{{base_url}}/api/communities/leave" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.6 Leave Specific Community
- **Method:** `DELETE` | **Endpoint:** `/api/communities/{community}/leave`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/leave`
- **Description:** Leaves the specified community and updates `CommunityJoinHistory.left_at`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "message": "Community left successfully." }
  ```
- **Error Responses:** `404` (`You are not a member of this community.`), `401`, `403`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X DELETE "{{base_url}}/api/communities/2/leave" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.7 List Community Members
- **Method:** `GET` | **Endpoint:** `/api/communities/{community}/members`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/members`
- **Description:** Returns paginated list of members for a community (`active` members only). Citizens only see `{ id, name }` (admins would also see `email` and `profile` if routed there).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active member of `{community}`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Query Parameters:** `search` (`string`, searches name/email), `per_page` (`integer`, default `20`), `page` (`integer`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [{ "id": 12, "name": "Aarav Deshmukh" }],
    "last_page": 1,
    "per_page": 20,
    "total": 1
  }
  ```
- **Error Responses:** `403` (`Join this community to view its members.`), `401`, `404`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/communities/1/members?per_page=20" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.8 List Community Discussion Messages
- **Method:** `GET` | **Endpoint:** `/api/communities/{community}/messages`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/messages`
- **Description:** Returns paginated (`50` per page), non-hidden discussion messages for a community sorted latest first.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active member of `{community}`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Query Parameters:** `page` (`integer`, optional)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 91,
        "community_id": 1,
        "user_id": 12,
        "message": "Hello everyone!",
        "is_hidden": false,
        "client_key": "msg-uuid-1",
        "created_at": "2026-12-17T06:00:00.000000Z",
        "user": { "id": 12, "name": "Aarav Deshmukh" }
      }
    ],
    "per_page": 50,
    "total": 1
  }
  ```
- **Error Responses:** `403` (`Join this community to view its discussions.`), `401`, `404`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/communities/1/messages" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 5.9 Send Community Discussion Message
- **Method:** `POST` | **Endpoint:** `/api/communities/{community}/messages`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/messages`
- **Description:** Posts a discussion message in a joined community. Supports idempotency via optional `client_key` (duplicate `client_key` returns `200` with existing message).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Member of `{community}`
- **Headers:** `Accept: application/json`, `Content-Type: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Request Body & Validation Rules:**
  - `message`: `required|string|max:5000` (must not be whitespace-only)
  - `client_key`: `sometimes|nullable|string|max:100`
- **Success Response (`201 Created` or `200 OK` if `client_key` exists — Code-derived):**
  ```json
  {
    "message": "Message sent successfully.",
    "data": {
      "id": 92,
      "community_id": 1,
      "user_id": 12,
      "message": "Let us meet this Sunday.",
      "client_key": "mobile-1734410000",
      "created_at": "2026-12-17T06:05:00.000000Z",
      "user": { "id": 12, "name": "Aarav Deshmukh" }
    }
  }
  ```
- **Error Responses:** `403` (`Join this community to send messages.`), `422` (`Message cannot be empty.` or validation failure).
- **HTTP Status Codes:** `200`, `201`, `401`, `403`, `404`, `422`, `503`
- **Example Request:**
  ```json
  {
    "message": "Let us meet this Sunday.",
    "client_key": "mobile-1734410000"
  }
  ```

---

## Module 6: Community Announcements — Citizen Route (6 APIs)

> **Important Guard Note:** All 6 routes below sit inside `middleware(['auth:sanctum', 'user.active'])`.  
> - `GET /api/communities/{community}/announcements` works for active citizen community members (`published`, non-expired announcements).  
> - The 5 write endpoints (`POST`, `PATCH`, `DELETE`) hit `EnsureUserIsActive` first (which blocks `Admin` tokens with `403`) and then `AnnouncementController::canManage()` (which requires an `Admin` instance with `announcements.manage`, rejecting `User` citizens with `403`). **For Admin/Coordinator announcement management, always use the `/api/admin/communities/{community}/announcements*` endpoints in Module 16.6.**

### 6.1 List Community Announcements (Citizen Member)
- **Method:** `GET` | **Endpoint:** `/api/communities/{community}/announcements`
- **Full URL:** `{{base_url}}/api/communities/{{community_id}}/announcements`
- **Description:** Lists active, non-expired, published announcements for a joined community (`is_pinned` first, then `published_at` desc).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active member of `{community}`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `community` (`integer` ID)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [
      {
        "id": 5,
        "community_id": 1,
        "title": "Monthly Town Hall",
        "description": "Details...",
        "image_url": "http://127.0.0.1:8000/storage/announcements/images/img.jpg",
        "attachment_url": "http://127.0.0.1:8000/storage/announcements/attachments/doc.pdf",
        "status": "published",
        "is_pinned": true,
        "created_by": null,
        "creator": null,
        "published_at": "2026-12-10T10:00:00.000000Z",
        "created_at": "2026-12-10T09:55:00.000000Z",
        "updated_at": "2026-12-10T10:00:00.000000Z"
      }
    ],
    "can_manage": false
  }
  ```
- **Error Responses:** `401`, `403` (`You are not authorized...` / non-member), `404`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/communities/1/announcements" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 6.2 – 6.6 Citizen-Path Announcement Write Routes (Blocked by Middleware Mismatch — Use Module 16.6)
All five routes below share the exact controller validation/payload schemas documented in **Module 16.6** (`AnnouncementController`), but on `/api/communities/{community}/announcements*` they carry `user.active` middleware (returning `403` to `Admin` tokens from `EnsureUserIsActive` and `403` to `User` tokens from `canManage()`):

| # | Method | Endpoint | Schema Reference |
|---|---|---|---|
| 6.2 | `POST` | `/api/communities/{community}/announcements` | Same as `16.6.2` |
| 6.3 | `PATCH` | `/api/communities/{community}/announcements/{announcement}` | Same as `16.6.3` |
| 6.4 | `PATCH` | `/api/communities/{community}/announcements/{announcement}/status` | Same as `16.6.4` |
| 6.5 | `PATCH` | `/api/communities/{community}/announcements/{announcement}/pin` | Same as `16.6.5` |
| 6.6 | `DELETE` | `/api/communities/{community}/announcements/{announcement}` | Same as `16.6.6` |

---

## Module 7: Community Payments — Citizen (4 APIs)

> Joining a citizen's **first** community is free. Paid joining applies when a user already has any `CommunityJoinHistory` record. Can be disabled platform-wide (`403` on submit) via `system_settings.paid_community_joining_enabled`.

### 7.1 Get Community Payment Settings
- **Method:** `GET` | **Endpoint:** `/api/community-payment/settings`
- **Full URL:** `{{base_url}}/api/community-payment/settings`
- **Description:** Returns current joining fee and whether a UPI QR code has been uploaded.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  { "joining_fee": "1000.00", "qr_available": true }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/community-payment/settings" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 7.2 Stream UPI QR Code Image
- **Method:** `GET` | **Endpoint:** `/api/community-payment/qr`
- **Full URL:** `{{base_url}}/api/community-payment/qr`
- **Description:** Streams the private UPI QR image from `local` disk with `Content-Type: image/*` and `Cache-Control: no-store`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Authorization: Bearer {{auth_token}}` (pass auth header when fetching as binary blob/image in Android!)
- **Parameters:** None
- **Success Response (`200 OK`):** Binary image stream (`image/png`, `image/jpeg`, `image/webp`).
- **Error Responses:** `404` (`{"message": "UPI QR code is not available."}` or `{"message": "UPI QR image not found."}`), `401`, `403`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/community-payment/qr" -H "Authorization: Bearer {{auth_token}}" --output qr.png
  ```

### 7.3 Submit Community Join Payment Screenshot
- **Method:** `POST` | **Endpoint:** `/api/community-payment/submit`
- **Full URL:** `{{base_url}}/api/community-payment/submit`
- **Description:** Submits payment proof for joining an additional community. Creates a `pending` `CommunityJoinPayment` and notifies Super Admins.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Content-Type: multipart/form-data`, `Authorization: Bearer {{auth_token}}`
- **Request Body & Validation Rules:**
  - `community_id`: `required|integer|exists:communities,id` (where `status='active'`)
  - `payment_screenshot`: `required|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
  - `transaction_reference`: `nullable|string|max:150`
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Payment screenshot submitted successfully. Waiting for admin approval.",
    "payment": {
      "id": 15,
      "user_id": 12,
      "community_id": 4,
      "amount": "1000.00",
      "status": "pending",
      "transaction_reference": "UTR4321987654",
      "created_at": "2026-12-17T06:20:00.000000Z"
    }
  }
  ```
- **Error Responses:**
  - `403`: `Paid community joining is currently disabled.`
  - `422`: First join is free / QR not configured / Already has a pending payment for this community / Validation errors.
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `503`
- **Example Request (`multipart/form-data`):**
  ```bash
  curl -X POST "{{base_url}}/api/community-payment/submit" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}" -F "community_id=4" -F "transaction_reference=UTR123456" -F "payment_screenshot=@receipt.jpg"
  ```

### 7.4 Get My Community Payment History
- **Method:** `GET` | **Endpoint:** `/api/community-payment/history`
- **Full URL:** `{{base_url}}/api/community-payment/history`
- **Description:** Returns paginated (`20` per page) payment submissions by the authenticated citizen.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Query Parameters:** `page` (`integer`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 15,
        "community": { "id": 4, "name": "Doctor Jodo" },
        "amount": "1000.00",
        "status": "pending",
        "transaction_reference": "UTR4321987654",
        "rejection_reason": null,
        "created_at": "2026-12-17T06:20:00.000000Z",
        "reviewed_at": null,
        "has_screenshot": true
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/community-payment/history" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

---

## Module 8: Events & Event Registrations (4 APIs)

### 8.1 List Published Events
- **Method:** `GET` | **Endpoint:** `/api/events`
- **Full URL:** `{{base_url}}/api/events`
- **Description:** Returns paginated published events ordered by `starts_at` ascending. If `community_id` is supplied, validates Bearer token via Sanctum and checks active membership in that community!
- **Auth Required:** Optional (Mandatory if `community_id` query filter is sent)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}` (required when filtering by `community_id`)
- **Query Parameters:**
  - `search`: `nullable|string|max:150`
  - `community_id`: `nullable|integer|exists:communities,id`
  - `date_from`: `nullable|date`
  - `date_to`: `nullable|date|after_or_equal:date_from`
  - `per_page`: `integer|min:1|max:100` (default `20`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 9,
        "title": "Clean City Drive",
        "description": "Join volunteers at Gandhi Chowk...",
        "category": "Environment",
        "venue": "Pune Municipal Hall",
        "starts_at": "2026-12-25T09:00:00.000000Z",
        "ends_at": "2026-12-25T13:00:00.000000Z",
        "status": "published",
        "image": "http://127.0.0.1:8000/storage/events/drive.jpg",
        "community": { "id": 1, "name": "Actor Jodo", "slug": "actor-jodo" },
        "registrations_count": 24
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **Error Responses:** `401` (`Please login to view community activities.`), `403` (`Join this community to view its activities.`), `422`.
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/events?per_page=20" -H "Accept: application/json"
  ```

### 8.2 Get Single Published Event
- **Method:** `GET` | **Endpoint:** `/api/events/{event}`
- **Full URL:** `{{base_url}}/api/events/{{event_id}}`
- **Description:** Returns a published event. If the event belongs to a `community_id`, validates Bearer token via Sanctum and requires active membership in that community (`403` otherwise).
- **Auth Required:** Conditional (Required if event has `community_id`)
- **Headers:** `Accept: application/json`, optional `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `event` (`integer` ID)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "event": {
      "id": 9,
      "title": "Clean City Drive",
      "description": "...",
      "category": "Environment",
      "venue": "Pune Municipal Hall",
      "starts_at": "2026-12-25T09:00:00.000000Z",
      "ends_at": "2026-12-25T13:00:00.000000Z",
      "status": "published",
      "image": "http://127.0.0.1:8000/storage/events/drive.jpg",
      "community": { "id": 1, "name": "Actor Jodo", "slug": "actor-jodo" },
      "registrations_count": 24
    }
  }
  ```
- **Error Responses:** `403` (`Join this community to view its activities.`), `404` (not found or draft).
- **HTTP Status Codes:** `200`, `403`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/events/9" -H "Accept: application/json"
  ```

### 8.3 Register for Event
- **Method:** `POST` | **Endpoint:** `/api/events/{event}/register`
- **Full URL:** `{{base_url}}/api/events/{{event_id}}/register`
- **Description:** Registers the authenticated citizen for a published event. Defaults `full_name`, `email`, and `mobile` to the user's account values if omitted, enforcing non-empty values and a 10-digit `mobile`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User` (must also be active member if event has `community_id`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `event` (`integer` ID)
- **Request Body & Validation Rules:**
  - `full_name`: `sometimes|nullable|string|max:255`
  - `email`: `sometimes|nullable|email|max:255`
  - `mobile`: `sometimes|nullable|regex:/^[0-9]{10}$/`
  - `city`: `sometimes|nullable|string|max:150`
  - `notes`: `sometimes|nullable|string|max:2000`
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Event registration successful.",
    "registration": {
      "id": 51,
      "event_id": 9,
      "user_id": 12,
      "registered_at": "2026-12-17T06:30:00.000000Z",
      "full_name": "Aarav Deshmukh",
      "email": "aarav@example.com",
      "mobile": "9876543210",
      "city": "Pune",
      "notes": "Volunteering morning shift"
    }
  }
  ```
- **Error Responses:** `403` (community member required), `404` (draft/not found), `409` (`You are already registered for this event.`), `422`.
- **HTTP Status Codes:** `201`, `401`, `403`, `404`, `409`, `422`, `503`
- **Example Request:**
  ```json
  {
    "full_name": "Aarav Deshmukh",
    "email": "aarav@example.com",
    "mobile": "9876543210",
    "city": "Pune",
    "notes": "Volunteering morning shift"
  }
  ```

### 8.4 Get My Event Registrations
- **Method:** `GET` | **Endpoint:** `/api/my-event-registrations`
- **Full URL:** `{{base_url}}/api/my-event-registrations`
- **Description:** Returns paginated (`20` per page) event registrations for the logged-in citizen (includes soft-deleted events via `withTrashed()`).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Active `User`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 51,
        "registered_at": "2026-12-17T06:30:00.000000Z",
        "event": { "id": 9, "title": "Clean City Drive", "starts_at": "2026-12-25T09:00:00.000000Z" }
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/my-event-registrations" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

---

## Module 9: Citizen Event Proposals (3 APIs)

### 9.1 List My Event Proposals
- **Method:** `GET` | **Endpoint:** `/api/my-event-proposals`
- **Full URL:** `{{base_url}}/api/my-event-proposals`
- **Description:** Returns paginated (`20`) event proposals submitted by the authenticated citizen (`approval_status` in `pending`, `changes_requested`, `approved`, `rejected`).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 22,
        "title": "Water Conservation Seminar",
        "description": "...",
        "category": "Environment",
        "venue": "Nashik Auditorium",
        "image": null,
        "starts_at": "2027-01-15T10:00:00.000000Z",
        "ends_at": null,
        "status": "draft",
        "approval_status": "pending",
        "approval_feedback": null,
        "submitted_at": "2026-12-17T06:40:00.000000Z",
        "reviewed_at": null,
        "state_id": 14,
        "state": "Maharashtra",
        "district_id": 231,
        "district": "Nashik",
        "community_id": null,
        "community": null
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/my-event-proposals" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 9.2 Submit Event Proposal
- **Method:** `POST` | **Endpoint:** `/api/event-proposals`
- **Full URL:** `{{base_url}}/api/event-proposals`
- **Description:** Submits an event proposal routed for review by narrowest scope (`community -> district -> state -> national`). Blocked (`403`) if `system_settings.allow_event_creation` is `false`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`, `Content-Type: application/json` or `multipart/form-data`
- **Request Body & Validation Rules:**
  - `title`: `required|string|max:255`
  - `description`: `required|string|max:60000`
  - `category`: `nullable|string|max:100`
  - `state_id`: `nullable|integer|exists:states,id`
  - `district_id`: `nullable|integer|exists:districts,id`
  - `community_id`: `nullable|integer|exists:communities,id` (if set, user must be an `active` member)
  - `venue`: `nullable|string|max:255`
  - `starts_at`: `required|date`
  - `ends_at`: `nullable|date|after_or_equal:starts_at`
  - `image`: `nullable|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Event proposal submitted successfully. It will be visible after approval.",
    "proposal": { "id": 22, "title": "Water Conservation Seminar", "approval_status": "pending", "...": "..." }
  }
  ```
- **Error Responses:** `403` (disabled or not member of selected community), `422` (validation or state/district mismatch).
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `503`
- **Example Request:**
  ```json
  {
    "title": "Water Conservation Seminar",
    "description": "Community awareness workshop on rainwater harvesting.",
    "category": "Environment",
    "state_id": 14,
    "district_id": 230,
    "venue": "Pune Town Hall",
    "starts_at": "2027-01-15T10:00:00Z"
  }
  ```

### 9.3 Update & Resubmit Event Proposal
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` when uploading `image` via `multipart/form-data`)*
- **Endpoint:** `/api/event-proposals/{event}`
- **Full URL:** `{{base_url}}/api/event-proposals/{{event_id}}`
- **Description:** Allows the creator to edit and resubmit a proposal whose `approval_status` is `'changes_requested'`. Resets `approval_status` to `'pending'`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** Proposal Creator (`created_by === user.id`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `event` (`integer` Event Proposal ID)
- **Request Body & Validation Rules:** Identical to `POST /api/event-proposals`.
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Updated event proposal resubmitted for approval.",
    "proposal": { "id": 22, "approval_status": "pending", "...": "..." }
  }
  ```
- **Error Responses:** `404` (not owner), `409` (`Only proposals with requested changes can be edited and resubmitted.`), `403`, `422`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `409`, `413`, `422`, `503`
- **Example Request:** Same JSON/multipart body as `9.2`.

---

## Module 10: Civic Issues / People's Voice (5 APIs)

### 10.1 List Public Civic Issues
- **Method:** `GET` | **Endpoint:** `/api/issues`
- **Full URL:** `{{base_url}}/api/issues`
- **Description:** Returns paginated (`20`) civic issues where `visibility='public'`, along with distinct `categories` and `statuses`.
- **Auth Required:** No | **Role/Permission:** Public
- **Query Parameters:** `search` (`title`/`description`/`tracking_id`), `category`, `status`, `state_id`, `district_id`, `date_from`, `date_to` (`>= date_from`), `per_page` (`1..100`, default `20`).
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 7,
        "tracking_id": "JD-A1B2C3D4E5",
        "title": "Broken Streetlights on MG Road",
        "category": "Infrastructure",
        "description": "...",
        "visibility": "public",
        "status": "Submitted",
        "state": { "id": 14, "name": "Maharashtra" },
        "district": { "id": 230, "name": "Pune" },
        "suggestions_count": 3,
        "created_at": "2026-12-10T10:00:00.000000Z",
        "updated_at": "2026-12-10T10:00:00.000000Z"
      }
    ],
    "per_page": 20,
    "total": 1,
    "categories": ["Infrastructure", "Water"],
    "statuses": ["Submitted", "Under Review", "Resolved"]
  }
  ```
- **HTTP Status Codes:** `200`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/issues?status=Submitted" -H "Accept: application/json"
  ```

### 10.2 Get Civic Issue Details
- **Method:** `GET` | **Endpoint:** `/api/issues/{issue}`
- **Full URL:** `{{base_url}}/api/issues/{{issue_id}}`
- **Description:** Returns a civic issue including status update `history` and citizen `suggestions`.
  > **Code Audit Note:** Route has no `auth:sanctum` middleware; private issues check `$request->user()?->id` instead of `$request->user('sanctum')?->id`, so Bearer-only Android clients cannot view private issues via this endpoint (use `GET /api/my-issues` instead).
- **Auth Required:** No (for `visibility='public'`)
- **Path Parameters:** `issue` (`integer` ID)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "issue": {
      "id": 7,
      "tracking_id": "JD-A1B2C3D4E5",
      "title": "Broken Streetlights on MG Road",
      "category": "Infrastructure",
      "description": "...",
      "visibility": "public",
      "status": "Submitted",
      "state": { "id": 14, "name": "Maharashtra" },
      "district": { "id": 230, "name": "Pune" },
      "suggestions_count": 1,
      "history": [{ "status": "Submitted", "note": "Issue submitted.", "created_at": "..." }],
      "suggestions": [{ "id": 1, "message": "...", "is_anonymous": false, "name": "Aarav", "created_at": "..." }]
    }
  }
  ```
- **HTTP Status Codes:** `200`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/issues/7" -H "Accept: application/json"
  ```

### 10.3 List My Submitted Issues
- **Method:** `GET` | **Endpoint:** `/api/my-issues`
- **Full URL:** `{{base_url}}/api/my-issues`
- **Description:** Returns paginated (`20`) issues submitted by the authenticated citizen (both `public` and `private`).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Query Parameters:** `search` (`nullable|string|max:100` — exact `tracking_id` match!), `per_page` (`1..100`, default `20`).
- **Success Response (`200 OK` — Code-derived):** Laravel paginator containing issue payloads.
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/my-issues?search=JD-A1B2C3D4E5" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 10.4 Submit a Civic Issue
- **Method:** `POST` | **Endpoint:** `/api/issues`
- **Full URL:** `{{base_url}}/api/issues`
- **Description:** Creates a new `CivicIssue` with an auto-generated `JD-XXXXXXXXXX` tracking ID and initial `Submitted` update entry.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`, `Authorization: Bearer {{auth_token}}`
- **Request Body & Validation Rules:**
  - `title`: `required|string|max:255`
  - `category`: `required|string|max:100`
  - `description`: `required|string|max:10000`
  - `state_id`: `required|integer|exists:states,id`
  - `district_id`: `required|integer|exists:districts,id` (must belong to `state_id`)
  - `visibility`: `required|in:public,private`
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Issue submitted successfully.",
    "issue": {
      "id": 8,
      "tracking_id": "JD-9F2K8L1P4Q",
      "title": "Water Leakage near Sector 4",
      "status": "Submitted",
      "visibility": "public"
    }
  }
  ```
- **HTTP Status Codes:** `201`, `401`, `403`, `422`, `503`
- **Example Request:**
  ```json
  {
    "title": "Water Leakage near Sector 4",
    "category": "Water",
    "description": "Main pipeline leaking for 3 days.",
    "state_id": 14,
    "district_id": 230,
    "visibility": "public"
  }
  ```

### 10.5 Submit Suggestion on an Issue
- **Method:** `POST` | **Endpoint:** `/api/issues/{issue}/suggestions`
- **Full URL:** `{{base_url}}/api/issues/{{issue_id}}/suggestions`
- **Description:** Adds a public or anonymous citizen suggestion on a visible issue (`public`, or owned by user).
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Content-Type: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `issue` (`integer` ID)
- **Request Body & Validation Rules:**
  - `message`: `required|string|max:5000`
  - `is_anonymous`: `sometimes|boolean` (default `false`)
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Suggestion submitted successfully.",
    "suggestion": {
      "id": 14,
      "message": "Ward office helpline responds faster before 11 AM.",
      "is_anonymous": false,
      "created_at": "2026-12-17T07:00:00.000000Z"
    }
  }
  ```
- **HTTP Status Codes:** `201`, `401`, `403`, `404`, `422`, `503`
- **Example Request:**
  ```json
  { "message": "Ward office helpline responds faster before 11 AM.", "is_anonymous": false }
  ```

---

## Module 11: Public Leadership & Ideas (4 APIs)

### 11.1 List Published Leadership & Ideas Articles
- **Method:** `GET` | **Endpoint:** `/api/content`
- **Full URL:** `{{base_url}}/api/content`
- **Description:** Returns paginated (`20`) published articles sorted by `published_at` descending.
- **Auth Required:** No | **Role/Permission:** Public
- **Query Parameters:** `search` (`nullable|string|max:150` — matches `title`, `excerpt`, `body`), `per_page` (`1..100`, default `20`).
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 4,
        "title": "Youth Civic Fellowship",
        "slug": "youth-civic-fellowship",
        "category": "Leadership",
        "person_name": "Meera Kulkarni",
        "excerpt": "...",
        "body": "...",
        "source_links": ["https://example.org/story"],
        "image_url": "http://127.0.0.1:8000/storage/content/story.jpg",
        "author": { "id": 12, "name": "Aarav Deshmukh" },
        "published_at": "2026-12-05T12:00:00.000000Z"
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **HTTP Status Codes:** `200`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/content?search=Youth" -H "Accept: application/json"
  ```

### 11.2 Get Single Published Article
- **Method:** `GET` | **Endpoint:** `/api/content/{article}`
- **Full URL:** `{{base_url}}/api/content/{{article_id}}`
- **Description:** Returns a single published article (`404` if unpublished).
- **Auth Required:** No | **Role/Permission:** Public
- **Path Parameters:** `article` (`integer` ID)
- **Success Response (`200 OK` — Code-derived):** `{ "article": { ... } }`
- **HTTP Status Codes:** `200`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/content/4" -H "Accept: application/json"
  ```

### 11.3 List My Submitted Ideas
- **Method:** `GET` | **Endpoint:** `/api/my-ideas`
- **Full URL:** `{{base_url}}/api/my-ideas`
- **Description:** Returns all articles/ideas submitted by the authenticated user (all statuses). Note: unpaginated `{ "data": [...] }`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [
      {
        "id": 8,
        "title": "Solar Streetlight Pilot",
        "category": "Sustainability",
        "person_name": null,
        "excerpt": "...",
        "body": "...",
        "source_links": [],
        "image_url": null,
        "status": "submitted",
        "submitted_at": "2026-12-17T07:10:00.000000Z",
        "reviewed_at": null,
        "published_at": null
      }
    ]
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/my-ideas" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 11.4 Submit a Citizen Idea
- **Method:** `POST` | **Endpoint:** `/api/ideas`
- **Full URL:** `{{base_url}}/api/ideas`
- **Description:** Submits a new idea (`Article` with `status='submitted'`) for moderation. Strictly requires `role.slug === 'registered-citizen'`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`) | **Role/Permission:** `registered-citizen`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`, `Content-Type: application/json` or `multipart/form-data`
- **Request Body & Validation Rules:**
  - `title`: `required|string|max:255`
  - `category`: `required|string|max:100`
  - `person_name`: `nullable|string|max:255`
  - `excerpt`: `nullable|string|max:5000`
  - `body`: `required|string|max:100000`
  - `source_links`: `sometimes|array|max:10` (each item `required|url|max:2048`)
  - `image`: `sometimes|nullable|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Your idea was submitted for review.",
    "idea": { "id": 8, "title": "Solar Streetlight Pilot", "status": "submitted" }
  }
  ```
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `503`
- **Example Request:**
  ```json
  {
    "title": "Solar Streetlight Pilot",
    "category": "Sustainability",
    "excerpt": "Low-cost solar poles for rural feeder roads.",
    "body": "Detailed proposal...",
    "source_links": ["https://example.org/solar-case-study"]
  }
  ```

---

## Module 12: Public Reports (2 APIs)

### 12.1 List Published Reports
- **Method:** `GET` | **Endpoint:** `/api/reports`
- **Full URL:** `{{base_url}}/api/reports`
- **Description:** Returns paginated (`20`) published JODO reports sorted by `published_at` descending.
- **Auth Required:** No | **Role/Permission:** Public
- **Query Parameters:** `search` (`nullable|string|max:150`), `scope` (`in:national,state,district`), `per_page` (`1..100`, default `20`).
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "current_page": 1,
    "data": [
      {
        "id": 2,
        "title": "Annual Civic Pulse Report 2026",
        "description": "...",
        "scope": "national",
        "methodology": "...",
        "data_sources": "...",
        "has_file": true,
        "download_url": "http://127.0.0.1:8000/api/reports/2/download",
        "published_at": "2026-12-01T00:00:00.000000Z"
      }
    ],
    "per_page": 20,
    "total": 1
  }
  ```
- **HTTP Status Codes:** `200`, `422`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/reports?scope=national" -H "Accept: application/json"
  ```

### 12.2 Download Published Report PDF
- **Method:** `GET` | **Endpoint:** `/api/reports/{report}/download`
- **Full URL:** `{{base_url}}/api/reports/{{report_id}}/download`
- **Description:** Downloads the PDF attachment (`jodo-report-{id}.pdf`) for a published report stored in `local` disk.
- **Auth Required:** No | **Role/Permission:** Public (report must have `status='published'`)
- **Path Parameters:** `report` (`integer` Report ID)
- **Success Response (`200 OK`):** Binary `application/pdf` file download.
- **Error Responses:** `404` (not found, draft, or `Report PDF not found.`).
- **HTTP Status Codes:** `200`, `404`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/reports/2/download" --output jodo-report-2.pdf
  ```

---

## Module 13: Citizen Notifications (3 APIs)

### 13.1 List My Notifications
- **Method:** `GET` | **Endpoint:** `/api/notifications`
- **Full URL:** `{{base_url}}/api/notifications`
- **Description:** Returns paginated (`20` per page) database notifications for the authenticated citizen plus `unread_count`.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Query Parameters:** `page` (`integer`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [
      {
        "id": 40,
        "type": "App\\Notifications\\PaymentStatusNotification",
        "data": { "title": "Payment Approved", "message": "..." },
        "read_at": null,
        "created_at": "2026-12-17T06:00:00.000000Z"
      }
    ],
    "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 1 },
    "unread_count": 1
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `503`
- **Example Request:**
  ```bash
  curl -X GET "{{base_url}}/api/notifications" -H "Accept: application/json" -H "Authorization: Bearer {{auth_token}}"
  ```

### 13.2 Mark Citizen Notification as Read
- **Method:** `PATCH` | **Endpoint:** `/api/notifications/{notification}/read`
- **Full URL:** `{{base_url}}/api/notifications/{{notification_id}}/read`
- **Description:** Marks a specific notification owned by the user as read.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Path Parameters:** `notification` (`string`/`integer` notification primary ID belonging to user)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Notification marked as read." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `503`

### 13.3 Mark All Citizen Notifications as Read
- **Method:** `PATCH` | **Endpoint:** `/api/notifications/read-all`
- **Full URL:** `{{base_url}}/api/notifications/read-all`
- **Description:** Marks all unread notifications of the authenticated citizen as read.
- **Auth Required:** Yes (`auth:sanctum`, `user.active`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{auth_token}}`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Notifications marked as read." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `503`

---

## Module 14: Public Contact Us (2 APIs)

### 14.1 Get Public Contact Information
- **Method:** `GET` | **Endpoint:** `/api/contact-info`
- **Full URL:** `{{base_url}}/api/contact-info`
- **Description:** Returns official JODO contact details, social links, and legal policies (`privacy_policy`, `terms_conditions`) configured in `system_settings.contact_info`. Never exposes internal admin emails.
- **Auth Required:** No | **Role/Permission:** Public
- **Parameters:** None
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "contact_info": {
      "official_email": "contact@jodo.org",
      "phone": "9876543210",
      "whatsapp": "9876543210",
      "office_address": "Pune, Maharashtra",
      "website_url": "https://jodo.org",
      "working_hours": "Mon-Fri 10:00 AM - 6:00 PM",
      "google_maps_url": "https://maps.google.com/...",
      "instagram_url": null,
      "facebook_url": null,
      "youtube_url": null,
      "linkedin_url": null,
      "twitter_url": null,
      "privacy_policy": "...",
      "terms_conditions": "...",
      "other_social_urls": [{ "label": "Telegram", "url": "https://t.me/jodo" }]
    }
  }
  ```
- **HTTP Status Codes:** `200`, `503`

### 14.2 Submit Public Contact Message
- **Method:** `POST` | **Endpoint:** `/api/contact-messages`
- **Full URL:** `{{base_url}}/api/contact-messages`
- **Description:** Submits a contact inquiry (optionally associates `user_id` if a valid citizen Sanctum token is sent). Includes honeypot (`website` must be empty), duplicate check (10 min window), rapid burst check (`>= 3` in 5 min -> `429`), and route throttle `10,1`.
- **Auth Required:** No (optional `Authorization: Bearer {{auth_token}}`)
- **Request Body & Validation Rules:**
  - `name`: `required|string|min:2|max:150`
  - `email`: `required|email:rfc|max:255`
  - `phone`: `nullable|string|max:30|regex:/^[+0-9()\s.-]{6,30}$/`
  - `subject`: `required|string|min:2|max:200`
  - `message`: `required|string|min:10|max:5000`
  - `website`: optional honeypot — if non-empty, returns `422` (`Invalid submission detected.`)
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Thank you for contacting JODO. Your message has been submitted successfully.",
    "submission_id": 19
  }
  ```
- **Error Responses:** `422` (validation / honeypot), `429` (duplicate / burst / route throttle).
- **HTTP Status Codes:** `201`, `422`, `429`, `503`
- **Example Request:**
  ```json
  {
    "name": "Priya Joshi",
    "email": "priya@example.com",
    "phone": "9876543210",
    "subject": "Volunteer Inquiry",
    "message": "I would like to volunteer for district events in Pune."
  }
  ```

---

## Module 15: Public Website CMS Pages (1 API)

### 15.1 Get Published Website Page Content
- **Method:** `GET` | **Endpoint:** `/api/website-pages/{slug}`
- **Full URL:** `{{base_url}}/api/website-pages/home`
- **Description:** Returns `published_content` and `published_at` for supported CMS page slugs (`home` or `about`). Returns `{}` for `content` if not yet published.
- **Auth Required:** No | **Role/Permission:** Public
- **Path Parameters:** `slug` (`string` — strictly `home` or `about`; any other slug returns `404`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "page": {
      "slug": "home",
      "content": {
        "hero_badge": "...",
        "hero_title": "...",
        "hero_description": "...",
        "background_image": "/storage/website-pages/home/bg.jpg",
        "hero_stats": [{ "label": "States", "value": "28" }]
      },
      "published_at": "2026-12-16T11:20:00.000000Z"
    }
  }
  ```
- **HTTP Status Codes:** `200`, `404`, `503`

---

## Module 16: Admin APIs (78 APIs across 16.1 – 16.12)

> All `/api/admin/*` routes (except `POST /api/admin/login`, `GET /api/admin/me`, and `POST /api/admin/change-password`) enforce:  
> `auth:sanctum` -> `admin.active` -> `admin.password.changed` (`428` if temporary password still active) -> `RecordAdminActivity` (`audit_logs`) -> `admin.permission:<perm>` (except `operational-reports`, which authorize inside `OperationalReportController`).  
> All `/api/admin/*` routes are **exempt from `503` maintenance mode**.

---

### 16.1 Admin Authentication & Password (4 APIs)

#### 16.1.1 Admin Login
- **Method:** `POST` | **Endpoint:** `/api/admin/login` | **Full URL:** `{{base_url}}/api/admin/login`
- **Description:** Authenticates an administrator (`App\Models\Admin`) by email or username and returns a Sanctum Bearer token (`jodo-admin`).
- **Auth Required:** No | **Rate Limit:** `throttle:5,1`
- **Headers:** `Accept: application/json`, `Content-Type: application/json`
- **Request Body & Validation Rules:**
  - `identifier`: `nullable|string|max:255|required_without:email` (email or username)
  - `email`: `nullable|string|max:255|required_without:identifier`
  - `password`: `required|string`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Admin login successful.",
    "token": "3|adminSanctumToken...",
    "admin": {
      "id": 1,
      "name": "Super Admin",
      "email": "admin@jodo.org",
      "role_id": 1,
      "role": "super-admin",
      "role_name": "Super Admin",
      "status": "active",
      "username": "superadmin",
      "must_change_password": false,
      "state_id": null,
      "district_id": null,
      "community_id": null,
      "state": null,
      "district": null,
      "community": null,
      "assigned_scope": {
        "type": "platform",
        "assigned": true,
        "label": "Platform-wide Access",
        "country": "India",
        "state": null,
        "district": null,
        "community": null
      }
    }
  }
  ```
- **Error Responses:** `401` (`Invalid admin username/email or password.`), `403` (`Your admin account is inactive.`), `422` (validation), `429`.
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `429`

#### 16.1.2 Get Authenticated Admin Profile & Permissions
- **Method:** `GET` | **Endpoint:** `/api/admin/me` | **Full URL:** `{{base_url}}/api/admin/me`
- **Description:** Returns current admin profile, assigned geographical scope, and resolved `permissions` list. Allowed even when `must_change_password=true`.
- **Auth Required:** Yes (`auth:sanctum`, `admin.active`, `admin.permission:admin.profile`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{admin_token}}`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "admin": {
      "id": 1,
      "name": "Super Admin",
      "role": "super-admin",
      "must_change_password": false,
      "assigned_scope": { "type": "platform", "assigned": true, "label": "Platform-wide Access" },
      "permissions": ["dashboard.view", "analytics.view", "users.manage", "admins.manage", "..."]
    }
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`

#### 16.1.3 Change Admin Password
- **Method:** `POST` | **Endpoint:** `/api/admin/change-password` | **Full URL:** `{{base_url}}/api/admin/change-password`
- **Description:** Updates the logged-in admin's password and clears `must_change_password`. Allowed when `must_change_password=true`.
- **Auth Required:** Yes (`auth:sanctum`, `admin.active`) | **Permission:** Active `Admin`
- **Headers:** `Accept: application/json`, `Content-Type: application/json`, `Authorization: Bearer {{admin_token}}`
- **Request Body & Validation Rules:**
  - `current_password`: `required|string`
  - `password`: `required|string|min:8|confirmed|different:current_password`
  - `password_confirmation`: `required|string`
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "message": "Password changed successfully. You can now access the admin dashboard.",
    "must_change_password": false
  }
  ```
- **Error Responses:** `422` (`Current password is incorrect.` or validation), `401`, `403`.
- **HTTP Status Codes:** `200`, `401`, `403`, `422`

#### 16.1.4 Admin Logout
- **Method:** `POST` | **Endpoint:** `/api/admin/logout` | **Full URL:** `{{base_url}}/api/admin/logout`
- **Auth Required:** Yes | **Permission:** `admin.logout` (`admin.password.changed` enforced!)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Logout successful." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

---

### 16.2 Admin Dashboard, Analytics & Notifications (5 APIs)

#### 16.2.1 Admin Dashboard Overview
- **Method:** `GET` | **Endpoint:** `/api/admin/dashboard` | **Full URL:** `{{base_url}}/api/admin/dashboard`
- **Auth Required:** Yes | **Permission:** `dashboard.view`
- **Description:** Returns role-scoped `assigned_scope`, dynamic `statistics` keys (varying by role permissions), `recent_registrations` (if `users.manage`), and human-readable `recent_activities` (from `audit_logs`, excluding login/logout/change-password/notification-read).
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": {
      "assigned_scope": { "type": "platform", "assigned": true, "label": "Platform-wide Access" },
      "statistics": { "total_users": 120, "active_users": 115, "total_communities": 24, "total_issues": 18 },
      "recent_registrations": [{ "id": 12, "name": "Aarav", "email": "aarav@example.com", "status": "active", "verified": true, "city": "Pune", "created_at": "..." }],
      "recent_activities": [{ "id": 50, "action": "Created community", "entity_type": "admin_action", "entity_id": null, "actor_name": "Super Admin", "created_at": "..." }]
    }
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.2.2 Admin Analytics
- **Method:** `GET` | **Endpoint:** `/api/admin/analytics` | **Full URL:** `{{base_url}}/api/admin/analytics`
- **Auth Required:** Yes | **Permission:** `analytics.view`
- **Query Parameters:** `date_from` (`Y-m-d`), `date_to` (`Y-m-d`), `group` (`in:monthly,yearly`, default `monthly`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": { "statistics": {...}, "trend": [{"label": "2026-12", "count": 14}], "breakdowns": {...}, "filters": {...} } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.2.3 List Admin Notifications
- **Method:** `GET` | **Endpoint:** `/api/admin/notifications` | **Full URL:** `{{base_url}}/api/admin/notifications`
- **Auth Required:** Yes | **Permission:** `admin.profile`
- **Query Parameters:** `per_page` (`1..50`, default `15`), `page` (`integer`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [{ "id": 10, "uuid": "...", "type": "...", "title": "New Citizen Registration", "message": "...", "category": "citizen", "data": {...}, "read_at": null, "created_at": "..." }],
    "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 },
    "unread_count": 1
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.2.4 Mark All Admin Notifications Read
- **Method:** `PATCH` | **Endpoint:** `/api/admin/notifications/read-all` | **Full URL:** `{{base_url}}/api/admin/notifications/read-all`
- **Auth Required:** Yes | **Permission:** `admin.profile`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "All notifications marked as read.", "unread_count": 0 }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.2.5 Mark Single Admin Notification Read
- **Method:** `PATCH` | **Endpoint:** `/api/admin/notifications/{notification}/read` | **Full URL:** `{{base_url}}/api/admin/notifications/{{notification_id}}/read`
- **Auth Required:** Yes | **Permission:** `admin.profile`
- **Path Parameters:** `notification` (`integer` notification `id`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Notification marked as read.", "notification": {...}, "unread_count": 0 }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

---

### 16.3 Administrator Management (6 APIs — Permission: `admins.manage`)

#### 16.3.1 List Visible Administrators
- **Method:** `GET` | **Endpoint:** `/api/admin/admins` | **Full URL:** `{{base_url}}/api/admin/admins`
- **Description:** Lists scoped admins (excluding the currently logged-in admin, and hiding `super-admin` accounts from non-super-admins) plus creatable `roles`.
- **Auth Required:** Yes | **Permission:** `admins.manage`
- **Query Parameters:** `role_id` (`integer`), `status` (`string`), `search` (`name`/`email`/`username`), `page` (`integer`)
- **Success Response (`200 OK` — Code-derived):** Paginated `Admin` array + `"roles": [{ "id": 3, "name": "State Administrator", "slug": "state-administrator" }]`.
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.3.2 Create Administrator
- **Method:** `POST` | **Endpoint:** `/api/admin/admins` | **Full URL:** `{{base_url}}/api/admin/admins`
- **Auth Required:** Yes | **Permission:** `admins.manage` (+ `AdminRoleHierarchy` & scope checks)
- **Request Body & Validation Rules:**
  - `name`: `required|string|max:255`
  - `email`: `required|email|max:255|unique:admins,email`
  - `username`: `required|string|max:100|unique:admins,username` (lowercased)
  - `password`: `sometimes|required|string|min:8|confirmed` (if omitted, generates 12-char `temporary_password` and sets `must_change_password=true`)
  - `password_confirmation`: `sometimes|required_with:password|string`
  - `role_id`: `required|integer|exists:roles,id` (cannot assign `registered-citizen` or `super-admin`)
  - `state_id`: `nullable|integer|exists:states,id` (required for `state-administrator`)
  - `district_id`: `nullable|integer|exists:districts,id` (required for `district-administrator`; auto-forced for district creator)
  - `community_id`: `nullable|integer|exists:communities,id` (required for `community-coordinator`)
- **Success Response (`201 Created` — Code-derived):**
  ```json
  {
    "message": "Admin account created successfully.",
    "admin": { "id": 9, "name": "Pune Admin", "must_change_password": true, "assigned_scope": { "...": "..." } },
    "temporary_password": "Ab12Cd34Ef56"
  }
  ```
- **HTTP Status Codes:** `201`, `401`, `403`, `422`, `428`

#### 16.3.3 Get Single Administrator
- **Method:** `GET` | **Endpoint:** `/api/admin/admins/{admin}` | **Full URL:** `{{base_url}}/api/admin/admins/{{admin_id}}`
- **Auth Required:** Yes | **Permission:** `admins.manage` (cannot view self -> `403`)
- **Path Parameters:** `admin` (`integer` Admin ID)
- **Success Response (`200 OK` — Code-derived):** `{ "admin": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.3.4 Update Administrator Details
- **Method:** `PATCH` | **Endpoint:** `/api/admin/admins/{admin}` | **Full URL:** `{{base_url}}/api/admin/admins/{{admin_id}}`
- **Auth Required:** Yes | **Permission:** `admins.manage` (cannot edit self -> `403`)
- **Path Parameters:** `admin` (`integer` Admin ID)
- **Request Body & Validation Rules:** `name`, `email`, `username`, `role_id`, `state_id`, `district_id`, `community_id` (all `sometimes`).
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Admin details updated successfully.", "admin": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.3.5 Activate / Deactivate Administrator
- **Method:** `PATCH` | **Endpoint:** `/api/admin/admins/{admin}/status` | **Full URL:** `{{base_url}}/api/admin/admins/{{admin_id}}/status`
- **Auth Required:** Yes | **Permission:** `admins.manage` (blocks self-change & last active Super Admin -> `422`; revokes tokens when set to `inactive`)
- **Path Parameters:** `admin` (`integer` Admin ID)
- **Request Body:** `{ "status": "active" | "inactive" }` (`required|in:active,inactive`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Admin status updated successfully.", "admin": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.3.6 Delete Administrator
- **Method:** `DELETE` | **Endpoint:** `/api/admin/admins/{admin}` | **Full URL:** `{{base_url}}/api/admin/admins/{{admin_id}}`
- **Auth Required:** Yes | **Permission:** `admins.manage` (blocks deleting self `422`, blocks deleting `super-admin` `403`, enforces `AdminRoleHierarchy` & scope)
- **Path Parameters:** `admin` (`integer` Admin ID)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Administrator deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

---

### 16.4 Admin Citizen User Management (6 APIs — Permission: `users.manage`)

#### 16.4.1 List Scoped Citizen Users
- **Method:** `GET` | **Endpoint:** `/api/admin/users` | **Full URL:** `{{base_url}}/api/admin/users`
- **Auth Required:** Yes | **Permission:** `users.manage`
- **Query Parameters:** `search` (`name`/`email`/`mobile`), `role` (`slug`), `status` (`active|inactive`), `verified` (`boolean`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):**
  ```json
  {
    "data": [{ "id": 12, "name": "Aarav", "email": "aarav@example.com", "mobile": "9876543210", "account_status": "active", "profile": {...}, "communities": [...], "activity": {...} }],
    "meta": { "current_page": 1, "last_page": 1, "per_page": 6, "total": 1 },
    "summary": { "total": 1, "active": 1, "inactive": 0 },
    "roles": [{ "id": 2, "name": "Registered Citizen", "slug": "registered-citizen" }]
  }
  ```
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.4.2 Get Single Citizen User
- **Method:** `GET` | **Endpoint:** `/api/admin/users/{user}` | **Full URL:** `{{base_url}}/api/admin/users/{{user_id}}`
- **Auth Required:** Yes | **Permission:** `users.manage` (`403` if outside scope)
- **Success Response (`200 OK` — Code-derived):** `{ "data": { ...userPayload... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.4.3 Update Citizen User Details
- **Method:** `PATCH` | **Endpoint:** `/api/admin/users/{user}` | **Full URL:** `{{base_url}}/api/admin/users/{{user_id}}`
- **Auth Required:** Yes | **Permission:** `users.manage`
- **Request Body & Validation Rules:** `name`, `email`, `mobile` (`regex:/^\d{10}$/`), `city`, `profession`, `age_range`, `preferred_language` (at least one field required; changing `email` resets `email_verified_at`).
- **Success Response (`200 OK` — Code-derived):** `{ "message": "User details updated successfully.", "data": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.4.4 Update Citizen Account Status
- **Method:** `PATCH` | **Endpoint:** `/api/admin/users/{user}/status` | **Full URL:** `{{base_url}}/api/admin/users/{{user_id}}/status`
- **Auth Required:** Yes | **Permission:** `users.manage`
- **Request Body:** `{ "status": "active" | "inactive" }` (`required|in:active,inactive`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "User status updated successfully.", "data": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.4.5 Update Citizen Verification Badge
- **Method:** `PATCH` | **Endpoint:** `/api/admin/users/{user}/verification` | **Full URL:** `{{base_url}}/api/admin/users/{{user_id}}/verification`
- **Auth Required:** Yes | **Permission:** `users.manage`
- **Request Body:** `{ "verified": true }` (`required|boolean`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "User verified by an administrator.", "data": { "id": 12, "admin_verified_at": "...", "email_verified_at": "...", "mobile_verified_at": null } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.4.6 Soft-Delete Citizen User
- **Method:** `DELETE` | **Endpoint:** `/api/admin/users/{user}` | **Full URL:** `{{base_url}}/api/admin/users/{{user_id}}`
- **Auth Required:** Yes | **Permission:** `users.manage` (note: out-of-scope returns `404`!)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "User deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

---

### 16.5 Admin Community & Chat Moderation (6 APIs)

#### 16.5.1 List Scoped Communities
- **Method:** `GET` | **Endpoint:** `/api/admin/communities` | **Full URL:** `{{base_url}}/api/admin/communities`
- **Auth Required:** Yes | **Permission:** `communities.manage`
- **Query Parameters:** `search`, `category`, `status` (`active|inactive`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "summary": { "total": 10, "active": 9, "inactive": 1 }, "categories": [...] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.5.2 Create Community
- **Method:** `POST` | **Endpoint:** `/api/admin/communities` | **Full URL:** `{{base_url}}/api/admin/communities`
- **Auth Required:** Yes | **Permission:** `communities.manage`
- **Request Body (`application/json` or `multipart/form-data`):**
  - `name`: `required|string|max:255|unique:communities,name`
  - `description`: `nullable|string|max:10000`
  - `icon`: `nullable|string|max:20`
  - `category`: `nullable|string|max:255`
  - `featured`: `sometimes|boolean`
  - `state_id`: `nullable|integer|exists:states,id`
  - `district_id`: `nullable|integer|exists:districts,id`
  - `image`: `sometimes|nullable|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Community created successfully.", "community": { "id": 25, "name": "...", "image_url": "...", "coordinators": [] } }`
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `428`

#### 16.5.3 Get Single Admin Community
- **Method:** `GET` | **Endpoint:** `/api/admin/communities/{community}` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}`
- **Auth Required:** Yes | **Permission:** `communities.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "community": { ...includes coordinators array... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.5.4 Update Community
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` when uploading `image`)*
- **Endpoint:** `/api/admin/communities/{community}` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}`
- **Auth Required:** Yes | **Permission:** `communities.manage`
- **Request Body:** Same fields as `16.5.2` with `sometimes` rules (at least one field required).
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Community updated successfully.", "community": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.5.5 Update Community Status
- **Method:** `PATCH` | **Endpoint:** `/api/admin/communities/{community}/status` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/status`
- **Auth Required:** Yes | **Permission:** `communities.manage`
- **Request Body:** `{ "status": "active" | "inactive" }`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Community status updated successfully.", "community": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.5.6 Hide / Moderate Community Chat Message
- **Method:** `PATCH` | **Endpoint:** `/api/admin/communities/{community}/messages/{message}/hide` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/messages/{{message_id}}/hide`
- **Auth Required:** Yes | **Permission:** `chat.moderate` (+ community scope check)
- **Request Body:** `{ "reason": "Spam or off-topic" }` (`reason`: `nullable|string|max:1000`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Community message hidden successfully.", "data": { "id": 91, "is_hidden": true, "moderation_reason": "..." } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

---

### 16.6 Admin Community Announcements (6 APIs — Permission: `announcements.manage`)

#### 16.6.1 List Announcements (Includes Drafts)
- **Method:** `GET` | **Endpoint:** `/api/admin/communities/{community}/announcements` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "data": [ ... ], "can_manage": true }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.6.2 Create Community Announcement
- **Method:** `POST` | **Endpoint:** `/api/admin/communities/{community}/announcements` | **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Request Body (`application/json` or `multipart/form-data`):**
  - `title`: `required|string|max:255`
  - `description`: `required|string`
  - `image`: `nullable|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
  - `attachment`: `nullable|file|mimes:pdf|max:10240` (10 MB)
  - `status`: `sometimes|in:draft,published` (default `draft`; publishing notifies active community members)
  - `is_pinned`: `sometimes|boolean` (default `false`)
  - `state_id`: `sometimes|nullable|integer|exists:states,id`
  - `district_id`: `sometimes|nullable|integer|exists:districts,id`
  - `expires_at`: `sometimes|nullable|date`
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Announcement created successfully.", "data": { ... } }`
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `428`

#### 16.6.3 Update Community Announcement
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` when uploading `image` or `attachment`)*
- **Endpoint:** `/api/admin/communities/{community}/announcements/{announcement}`
- **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements/{{announcement_id}}`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Announcement updated successfully.", "data": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.6.4 Publish / Unpublish Announcement
- **Method:** `PATCH` | **Endpoint:** `/api/admin/communities/{community}/announcements/{announcement}/status`
- **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements/{{announcement_id}}/status`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Request Body:** `{ "status": "published" | "draft" }` (`required`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Announcement status updated.", "data": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.6.5 Pin / Unpin Announcement
- **Method:** `PATCH` | **Endpoint:** `/api/admin/communities/{community}/announcements/{announcement}/pin`
- **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements/{{announcement_id}}/pin`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Request Body:** `{ "is_pinned": true }` (`required|boolean`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Announcement pin status updated.", "data": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.6.6 Delete Community Announcement
- **Method:** `DELETE` | **Endpoint:** `/api/admin/communities/{community}/announcements/{announcement}`
- **Full URL:** `{{base_url}}/api/admin/communities/{{community_id}}/announcements/{{announcement_id}}`
- **Auth Required:** Yes | **Permission:** `announcements.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Announcement deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

---

### 16.7 Admin Community Payments (6 APIs — Permission: `payments.manage`)

#### 16.7.1 Get Payment Settings (Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/community-payment/settings` | **Full URL:** `{{base_url}}/api/admin/community-payment/settings`
- **Auth Required:** Yes | **Permission:** `payments.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "settings": { "id": 1, "joining_fee": "1000.00", "upi_qr_path": "community-payments/qr/qr.png", "updated_by_admin_id": 1 } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.7.2 Update Payment Settings (Joining Fee & UPI QR)
- **Method:** `POST` | **Endpoint:** `/api/admin/community-payment/settings` | **Full URL:** `{{base_url}}/api/admin/community-payment/settings`
- **Auth Required:** Yes | **Permission:** `payments.manage` + controller requires `role.slug === 'super-admin'`
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{admin_token}}`, `Content-Type: multipart/form-data`
- **Request Body:**
  - `joining_fee`: `required|numeric|min:1|max:1000000`
  - `upi_qr`: `nullable|image|mimes:jpg,jpeg,png,webp|max:5120` (5 MB)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Community payment settings updated successfully.", "settings": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `413`, `422`, `428`, `500`

#### 16.7.3 List Community Payment Submissions
- **Method:** `GET` | **Endpoint:** `/api/admin/community-payments` | **Full URL:** `{{base_url}}/api/admin/community-payments`
- **Auth Required:** Yes | **Permission:** `payments.manage` (`super-admin`)
- **Query Parameters:** `status` (`pending|approved|rejected`), `per_page` (`1..100`, default `20`), `page`
- **Success Response (`200 OK` — Code-derived):** Laravel paginator with `user`, `community`, and `reviewed_by_admin` relations.
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.7.4 Stream Payment Screenshot
- **Method:** `GET` | **Endpoint:** `/api/admin/community-payments/{payment}/screenshot` | **Full URL:** `{{base_url}}/api/admin/community-payments/{{payment_id}}/screenshot`
- **Auth Required:** Yes | **Permission:** `payments.manage` (`super-admin`)
- **Success Response (`200 OK`):** Binary image stream (`Content-Type: image/*`, `Cache-Control: no-store`).
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.7.5 Approve Community Payment
- **Method:** `PATCH` | **Endpoint:** `/api/admin/community-payments/{payment}/approve` | **Full URL:** `{{base_url}}/api/admin/community-payments/{{payment_id}}/approve`
- **Auth Required:** Yes | **Permission:** `payments.manage` (`super-admin`)
- **Description:** Approves `pending` payment inside a DB transaction, creates `CommunityMember` + `CommunityJoinHistory`, and notifies citizen/admins.
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Payment approved and community membership activated successfully.", "payment_id": 15, "community_id": 4 }`
- **Error Responses:** `422` (`This payment has already been reviewed.` or `This community is inactive.`), `403`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.7.6 Reject Community Payment
- **Method:** `PATCH` | **Endpoint:** `/api/admin/community-payments/{payment}/reject` | **Full URL:** `{{base_url}}/api/admin/community-payments/{{payment_id}}/reject`
- **Auth Required:** Yes | **Permission:** `payments.manage` (`super-admin`)
- **Request Body:** `{ "rejection_reason": "Transaction reference does not match UPI statement." }` (`required|string|max:1000`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Payment rejected successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

---

### 16.8 Admin Issues Management (3 APIs — Permission: `issues.manage`)

#### 16.8.1 List Scoped Civic Issues
- **Method:** `GET` | **Endpoint:** `/api/admin/issues` | **Full URL:** `{{base_url}}/api/admin/issues`
- **Auth Required:** Yes | **Permission:** `issues.manage`
- **Query Parameters:** `search` (`tracking_id`/`title`/`description`/reporter), `status`, `category`, `date_from` (`Y-m-d`), `date_to` (`Y-m-d`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "summary": { "total": 18, "open": 12, "resolved": 6 }, "categories": [...], "statuses": ["Submitted", "Open", "Under Review", "Verified", "Forwarded to Relevant Authority", "Response Received", "In Progress", "Resolved", "Closed"] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.8.2 Get Single Issue (Admin View)
- **Method:** `GET` | **Endpoint:** `/api/admin/issues/{issue}` | **Full URL:** `{{base_url}}/api/admin/issues/{{issue_id}}`
- **Auth Required:** Yes | **Permission:** `issues.manage` (`403` outside scope)
- **Success Response (`200 OK` — Code-derived):** `{ "issue": { ...description, visibility, reviewer, updates... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.8.3 Update Civic Issue Status
- **Method:** `PATCH` | **Endpoint:** `/api/admin/issues/{issue}/status` | **Full URL:** `{{base_url}}/api/admin/issues/{{issue_id}}/status`
- **Auth Required:** Yes | **Permission:** `issues.manage`
- **Request Body:** `{ "status": "In Progress" }` (one of the 9 statuses above, case-insensitive)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Issue status updated successfully.", "issue": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

---

### 16.9 Admin Events & Event Proposals (8 APIs — Permission: `events.manage`)

#### 16.9.1 List Scoped Events
- **Method:** `GET` | **Endpoint:** `/api/admin/events` | **Full URL:** `{{base_url}}/api/admin/events`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Query Parameters:** `search`, `status` (`draft|published`), `community_id`, `category`, `date_from` (`Y-m-d`), `date_to` (`Y-m-d`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "summary": { "total": 5, "published": 4, "draft": 1 }, "statuses": ["Published", "Unpublished"], "categories": [...], "communities": [...] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.9.2 Create Draft Event (Admin)
- **Method:** `POST` | **Endpoint:** `/api/admin/events` | **Full URL:** `{{base_url}}/api/admin/events`
- **Auth Required:** Yes | **Permission:** `events.manage` (blocked `403` if `!allow_event_creation`; non-platform admins must pass scoped `community_id`)
- **Request Body (`application/json` or `multipart/form-data`):**
  - `title`: `required|string|max:255`
  - `description`: `nullable|string|max:60000`
  - `category`: `nullable|string|max:100`
  - `state_id`: `nullable|integer|exists:states,id`
  - `district_id`: `nullable|integer|exists:districts,id`
  - `venue`: `nullable|string|max:255`
  - `image`: `nullable|image|mimes:jpg,jpeg,png,webp|max:5120`
  - `starts_at`: `required|date`
  - `ends_at`: `nullable|date` (`>= starts_at`)
  - `community_id`: `nullable|integer|exists:communities,id`
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Event created as a draft.", "event": { ... } }`
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `428`

#### 16.9.3 Get Single Event & Registrations (Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/events/{event}` | **Full URL:** `{{base_url}}/api/admin/events/{{event_id}}`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "event": { ...description, reviewer, registrations: [{ "id": 51, "full_name": "...", "email": "...", "mobile": "...", "city": "...", "notes": "...", "registered_at": "..." }] } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.9.4 Update Event (Admin)
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` when uploading `image`)*
- **Endpoint:** `/api/admin/events/{event}` | **Full URL:** `{{base_url}}/api/admin/events/{{event_id}}`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Event updated successfully.", "event": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.9.5 Publish / Unpublish Event
- **Method:** `PATCH` | **Endpoint:** `/api/admin/events/{event}/status` | **Full URL:** `{{base_url}}/api/admin/events/{{event_id}}/status`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Request Body:** `{ "status": "published" | "draft" }` (blocks publishing unapproved citizen proposals with `403`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Event status updated successfully.", "event": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.9.6 Delete Event
- **Method:** `DELETE` | **Endpoint:** `/api/admin/events/{event}` | **Full URL:** `{{base_url}}/api/admin/events/{{event_id}}`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Event deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.9.7 List Pending Citizen Event Proposals
- **Method:** `GET` | **Endpoint:** `/api/admin/event-proposals` | **Full URL:** `{{base_url}}/api/admin/event-proposals`
- **Auth Required:** Yes | **Permission:** `events.manage` (scoped by narrowest proposal level)
- **Success Response (`200 OK` — Code-derived):** Paginated (`30` per page) pending proposals with `creator` & `approval_scope`.
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.9.8 Review Citizen Event Proposal
- **Method:** `PATCH` | **Endpoint:** `/api/admin/event-proposals/{event}/review` | **Full URL:** `{{base_url}}/api/admin/event-proposals/{{event_id}}/review`
- **Auth Required:** Yes | **Permission:** `events.manage`
- **Request Body:**
  - `action`: `required|in:approved,rejected,changes_requested`
  - `feedback`: `nullable|string|max:2000` (required when `action` is `rejected` or `changes_requested`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Event proposal approved and published successfully.", "proposal": { ... } }`
- **Error Responses:** `409` (`This event proposal is no longer awaiting review.`), `403`, `422`.
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `409`, `422`, `428`

---

### 16.10 Admin Content / Leadership & Ideas (5 APIs — Permission: `content.manage`)

#### 16.10.1 List Content Articles & Submissions
- **Method:** `GET` | **Endpoint:** `/api/admin/content` | **Full URL:** `{{base_url}}/api/admin/content`
- **Auth Required:** Yes | **Permission:** `content.manage`
- **Query Parameters:** `search`, `status` (`draft|submitted|under_review|approved|rejected|published`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "summary": {...}, "statuses": ["draft", "submitted", "under_review", "approved", "rejected", "published"] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.10.2 Create Draft Article
- **Method:** `POST` | **Endpoint:** `/api/admin/content` | **Full URL:** `{{base_url}}/api/admin/content`
- **Auth Required:** Yes | **Permission:** `content.manage`
- **Request Body (`application/json` or `multipart/form-data`):**
  - `title`: `required|string|max:255`
  - `excerpt`: `nullable|string|max:65535`
  - `body`: `nullable|string|max:1000000`
  - `category`: `nullable|string|max:100` (defaults to `'General'`)
  - `person_name`: `nullable|string|max:255`
  - `source_links`: `sometimes|array|max:10` (`url`, `max:2048`)
  - `image`: `sometimes|nullable|image|mimes:jpg,jpeg,png,webp|max:5120`
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Article created as a draft.", "content": { ...includes body... } }`
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `428`

#### 16.10.3 Get Single Article (Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/content/{content}` | **Full URL:** `{{base_url}}/api/admin/content/{{content_id}}`
- **Auth Required:** Yes | **Permission:** `content.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "content": { ...includes body... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.10.4 Update Article
- **Method:** `PATCH` *(use `POST` + `_method=PATCH` when uploading `image`)*
- **Endpoint:** `/api/admin/content/{content}` | **Full URL:** `{{base_url}}/api/admin/content/{{content_id}}`
- **Auth Required:** Yes | **Permission:** `content.manage` (`status` ignored here; use `16.10.5`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Article updated successfully.", "content": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.10.5 Update Article Moderation Status
- **Method:** `PATCH` | **Endpoint:** `/api/admin/content/{content}/status` | **Full URL:** `{{base_url}}/api/admin/content/{{content_id}}/status`
- **Auth Required:** Yes | **Permission:** `content.manage` (setting `approved`, `rejected`, or `published` additionally requires role slug inside `system_settings.content_approver_role_slugs`)
- **Request Body:** `{ "status": "published" }`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Article status updated successfully.", "content": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

---

### 16.11 Admin Published Reports & Operational Reports (8 APIs)

#### 16.11.1 List Scoped Reports
- **Method:** `GET` | **Endpoint:** `/api/admin/reports` | **Full URL:** `{{base_url}}/api/admin/reports`
- **Auth Required:** Yes | **Permission:** `reports.manage`
- **Query Parameters:** `search`, `status` (`draft|published`), `scope` (`national|state|district`), `page`, `per_page` (`1..100`, default `6`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "summary": { "total": 4, "published": 3, "draft": 1 }, "statuses": ["Published", "Unpublished"], "scopes": [...] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.11.2 Create Report
- **Method:** `POST` | **Endpoint:** `/api/admin/reports` | **Full URL:** `{{base_url}}/api/admin/reports`
- **Auth Required:** Yes | **Permission:** `reports.manage` + `super-admin` or `national-administrator`
- **Request Body (`application/json` or `multipart/form-data`):**
  - `title`: `required|string|max:255`
  - `description`: `nullable|string|max:10000`
  - `scope`: `required|in:national,state,district`
  - `methodology`: `nullable|string|max:20000`
  - `data_sources`: `nullable|string|max:20000`
  - `state_id`: `nullable|integer|exists:states,id` (required for `state`/`district`, forbidden for `national`)
  - `district_id`: `nullable|integer|exists:districts,id` (required for `district`, forbidden for `national`/`state`)
  - `file`: `nullable|file|mimes:pdf|max:20480` (20 MB)
  - `status`: `nullable|in:draft,published` (default `draft`)
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Report created successfully.", "report": { ...includes methodology & data_sources... } }`
- **HTTP Status Codes:** `201`, `401`, `403`, `413`, `422`, `428`

#### 16.11.3 Get Single Report (Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/reports/{report}` | **Full URL:** `{{base_url}}/api/admin/reports/{{report_id}}`
- **Auth Required:** Yes | **Permission:** `reports.manage`
- **Success Response (`200 OK` — Code-derived):** `{ "report": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.11.4 Update Report
- **Method:** `PUT` *(use `POST` + `_method=PUT` when uploading `file`)*
- **Endpoint:** `/api/admin/reports/{report}` | **Full URL:** `{{base_url}}/api/admin/reports/{{report_id}}`
- **Auth Required:** Yes | **Permission:** `reports.manage` + `super-admin` or `national-administrator`
- **Request Body:** Same fields as `16.11.2` + `remove_file` (`nullable|boolean`).
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Report updated successfully.", "report": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.11.5 Delete Report (Soft Delete)
- **Method:** `DELETE` | **Endpoint:** `/api/admin/reports/{report}` | **Full URL:** `{{base_url}}/api/admin/reports/{{report_id}}`
- **Auth Required:** Yes | **Permission:** `reports.manage` + `super-admin` or `national-administrator`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Report deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.11.6 Publish / Unpublish Report
- **Method:** `PATCH` | **Endpoint:** `/api/admin/reports/{report}/status` | **Full URL:** `{{base_url}}/api/admin/reports/{{report_id}}/status`
- **Auth Required:** Yes | **Permission:** `reports.manage` + `super-admin` or `national-administrator`
- **Request Body:** `{ "status": "published" | "draft" }`
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Report status updated successfully.", "report": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.11.7 Get Operational Metrics Reports
- **Method:** `GET` | **Endpoint:** `/api/admin/operational-reports` | **Full URL:** `{{base_url}}/api/admin/operational-reports`
- **Auth Required:** Yes | **Permission:** Authorized inside controller (`reports.manage` OR `content-moderator` with `reports.moderation`; note route omits `admin.permission:*` middleware)
- **Query Parameters:** `date_from` (`Y-m-d`, default 30 days ago), `date_to` (`Y-m-d >= date_from`), `state_id`, `district_id`, `community_id`, `type` (`citizens|communities|memberships|payments|issues|issue_resolution|events|announcements|administrators|content|published_reports`; content moderators locked to `content`)
- **Success Response (`200 OK` — Code-derived):** `{ "data": [{ "type": "communities", "title": "Communities", "metrics": [{ "label": "New communities", "value": 3 }] }], "filters": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.11.8 Export Operational Reports as CSV
- **Method:** `GET` | **Endpoint:** `/api/admin/operational-reports/export` | **Full URL:** `{{base_url}}/api/admin/operational-reports/export`
- **Auth Required:** Yes | **Permission:** Same as `16.11.7`
- **Query Parameters:** Same as `16.11.7`
- **Success Response (`200 OK`):** Streamed CSV (`Content-Type: text/csv; charset=UTF-8`, columns: `Report,Metric,Value`).
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

---

### 16.12 Admin Website CMS, Contact & System Settings (15 APIs)

#### 16.12.1 Get System Settings (Super Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/settings` | **Full URL:** `{{base_url}}/api/admin/settings`
- **Auth Required:** Yes | **Permission:** `admin.settings` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "settings": { "platform_name": "JODO", "logo_url": "...", "maintenance_mode": false, "...": "..." }, "approver_role_options": [...] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.12.2 Update System Settings
- **Method:** `PUT` | **Endpoint:** `/api/admin/settings` | **Full URL:** `{{base_url}}/api/admin/settings`
- **Auth Required:** Yes | **Permission:** `admin.settings` (`super-admin`)
- **Request Body & Validation Rules:**
  - Required: `platform_name` (`max:100`), `email_notifications` (`bool`), `user_notifications` (`bool`), `maintenance_mode` (`bool`)
  - Optional: `platform_description` (`max:1000`), `administrator_email` (`email`), `support_email` (`email`), `support_contact` (`regex:/^[0-9]{10}$/`), `new_user_registration_notifications`, `issue_update_notifications`, `event_notifications`, `community_announcements_notifications`, `admin_activity_notifications`, `allow_citizen_registration`, `allow_community_creation`, `allow_event_creation`, `paid_community_joining_enabled` (booleans), `otp_expiry_minutes` (`1..60`), `otp_resend_limit` (`1..20`), `login_attempt_limit` (`1..20`), `content_approver_role_slugs` (array `1..7`, must always include `'super-admin'`).
- **Success Response (`200 OK` — Code-derived):** `{ "message": "System settings saved successfully.", "settings": { ... }, "approver_role_options": [...] }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.12.3 Upload Dynamic Website Logo
- **Method:** `POST` | **Endpoint:** `/api/admin/settings/logo` | **Full URL:** `{{base_url}}/api/admin/settings/logo`
- **Auth Required:** Yes | **Permission:** `admin.settings` (`super-admin`)
- **Headers:** `Accept: application/json`, `Authorization: Bearer {{admin_token}}`, `Content-Type: multipart/form-data`
- **Request Body:** `logo` (`required|image|mimes:jpg,jpeg,png,webp|max:5120`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Website logo updated successfully.", "logo_url": "http://127.0.0.1:8000/storage/branding/logo/abc.png", "settings": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `413`, `422`, `428`

#### 16.12.4 Reset Website Logo to Default
- **Method:** `DELETE` | **Endpoint:** `/api/admin/settings/logo` | **Full URL:** `{{base_url}}/api/admin/settings/logo`
- **Auth Required:** Yes | **Permission:** `admin.settings` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Default JODO logo restored.", "logo_url": null, "settings": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.12.5 Get Website CMS Page Draft & Published Content
- **Method:** `GET` | **Endpoint:** `/api/admin/website-pages/{slug}` | **Full URL:** `{{base_url}}/api/admin/website-pages/home`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Path Parameters:** `slug` (`home` or `about`)
- **Success Response (`200 OK` — Code-derived):** `{ "page": { "slug": "home", "status": "draft", "content": {...}, "published_content": {...}, "published_at": "..." } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.12.6 Save Website CMS Page Draft
- **Method:** `PUT` | **Endpoint:** `/api/admin/website-pages/{slug}` | **Full URL:** `{{base_url}}/api/admin/website-pages/home`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Path Parameters:** `slug` (`home` or `about`)
- **Request Body:** `{ "content": { ...allowed fields for slug... } }` (merges with existing draft; validates image URL patterns, internal `/...` link patterns, and nested structured arrays such as `hero_stats`, `how_steps`, `community_showcase`, etc.)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Website page draft saved.", "page": { "slug": "home", "status": "draft", "content": {...}, "published_content": {...} } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.12.7 Upload Website Page CMS Image
- **Method:** `POST` | **Endpoint:** `/api/admin/website-pages/{slug}/images` | **Full URL:** `{{base_url}}/api/admin/website-pages/home/images`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Headers:** `Content-Type: multipart/form-data`, `Authorization: Bearer {{admin_token}}`
- **Request Body:** `image` (`required|image|mimes:jpg,jpeg,png,webp|max:5120`)
- **Success Response (`201 Created` — Code-derived):** `{ "message": "Website image uploaded successfully.", "path": "http://127.0.0.1:8000/storage/website-pages/home/img.jpg" }`
- **HTTP Status Codes:** `201`, `401`, `403`, `404`, `413`, `422`, `428`

#### 16.12.8 Publish Website CMS Page
- **Method:** `POST` | **Endpoint:** `/api/admin/website-pages/{slug}/publish` | **Full URL:** `{{base_url}}/api/admin/website-pages/home/publish`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Website page published successfully.", "page": { ... } }`
- **Error Responses:** `422` (`Save a page draft before publishing it.`).
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.12.9 Get Official Contact Information (Admin)
- **Method:** `GET` | **Endpoint:** `/api/admin/contact-info` | **Full URL:** `{{base_url}}/api/admin/contact-info`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "contact_info": { ...same structure as 14.1... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.12.10 Update Official Contact Information
- **Method:** `PUT` | **Endpoint:** `/api/admin/contact-info` | **Full URL:** `{{base_url}}/api/admin/contact-info`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Request Body & Validation Rules:** All fields nullable/optional:
  - `official_email` (`email|max:255`)
  - `phone` (`regex:/^[0-9]{10}$/` — strict 10-digit Indian mobile number)
  - `whatsapp` (10-digit number OR `https://wa.me/...` link)
  - `office_address` (`max:1000`), `working_hours` (`max:255`)
  - `website_url`, `instagram_url`, `facebook_url`, `youtube_url`, `linkedin_url`, `twitter_url` (`url:http,https|max:500`), `google_maps_url` (`url:http,https|max:1000`)
  - `other_social_urls` (`array|max:10`, items `{ label: string max 60, url: url:http,https max 500 }`)
  - `privacy_policy`, `terms_conditions` (`string|max:20000`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Official contact information updated successfully.", "contact_info": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `422`, `428`

#### 16.12.11 List Visitor Contact Messages
- **Method:** `GET` | **Endpoint:** `/api/admin/contact-messages` | **Full URL:** `{{base_url}}/api/admin/contact-messages`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Query Parameters:** `status` (`new|in_progress|resolved`), `is_read` (`true|false|all`), `search`, `per_page` (`1..50`, default `15`), `page`
- **Success Response (`200 OK` — Code-derived):** `{ "data": [...], "meta": {...}, "counts": { "total": 10, "unread": 3, "new": 3, "in_progress": 2, "resolved": 5 } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `428`

#### 16.12.12 Get Single Contact Message
- **Method:** `GET` | **Endpoint:** `/api/admin/contact-messages/{contactMessage}` | **Full URL:** `{{base_url}}/api/admin/contact-messages/{{contact_message_id}}`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "contact_message": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

#### 16.12.13 Mark Contact Message Read / Unread
- **Method:** `PATCH` | **Endpoint:** `/api/admin/contact-messages/{contactMessage}/read` | **Full URL:** `{{base_url}}/api/admin/contact-messages/{{contact_message_id}}/read`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Request Body:** `{ "is_read": true }` (`sometimes|boolean`, defaults to `true` when omitted)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Message marked as read.", "contact_message": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.12.14 Update Contact Message Workflow Status
- **Method:** `PATCH` | **Endpoint:** `/api/admin/contact-messages/{contactMessage}/status` | **Full URL:** `{{base_url}}/api/admin/contact-messages/{{contact_message_id}}/status`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Request Body:** `{ "status": "new" | "in_progress" | "resolved" }` (also auto-marks `is_read=true`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Contact message status updated.", "contact_message": { ... } }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `422`, `428`

#### 16.12.15 Delete Contact Message
- **Method:** `DELETE` | **Endpoint:** `/api/admin/contact-messages/{contactMessage}` | **Full URL:** `{{base_url}}/api/admin/contact-messages/{{contact_message_id}}`
- **Auth Required:** Yes | **Permission:** `website.manage` (`super-admin`)
- **Success Response (`200 OK` — Code-derived):** `{ "message": "Contact message deleted successfully." }`
- **HTTP Status Codes:** `200`, `401`, `403`, `404`, `428`

---

## Appendix A: File Upload Endpoints (22 APIs)

Use `multipart/form-data`. For `PATCH` and `PUT` endpoints, Laravel requires sending `POST` with form field `_method=PATCH` or `_method=PUT`:

| # | Method | Endpoint | Field(s) | Allowed Types & Max Size |
|---:|---|---|---|---|
| 1 | `POST` | `/api/register` | `profile_photo` | `jpg,jpeg,png,webp` (2 MB) |
| 2 | `POST` | `/api/register/send-otp` | `profile_photo` | `jpg,jpeg,png,webp` (2 MB) |
| 3 | `PATCH` (`POST`+`_method`) | `/api/profile` | `profile_photo` | image (5 MB) |
| 4 | `POST` | `/api/communities/{community}/announcements` | `image`, `attachment` | image `jpg,jpeg,png,webp` (5 MB), `pdf` (10 MB) |
| 5 | `PATCH` (`POST`+`_method`) | `/api/communities/{community}/announcements/{announcement}` | `image`, `attachment` | image (5 MB), `pdf` (10 MB) |
| 6 | `POST` | `/api/community-payment/submit` | `payment_screenshot` | `jpg,jpeg,png,webp` (5 MB) |
| 7 | `POST` | `/api/event-proposals` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 8 | `PATCH` (`POST`+`_method`) | `/api/event-proposals/{event}` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 9 | `POST` | `/api/ideas` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 10 | `POST` | `/api/admin/communities` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 11 | `PATCH` (`POST`+`_method`) | `/api/admin/communities/{community}` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 12 | `POST` | `/api/admin/communities/{community}/announcements` | `image`, `attachment` | image (5 MB), `pdf` (10 MB) |
| 13 | `PATCH` (`POST`+`_method`) | `/api/admin/communities/{community}/announcements/{announcement}` | `image`, `attachment` | image (5 MB), `pdf` (10 MB) |
| 14 | `POST` | `/api/admin/community-payment/settings` | `upi_qr` | `jpg,jpeg,png,webp` (5 MB) |
| 15 | `POST` | `/api/admin/events` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 16 | `PATCH` (`POST`+`_method`) | `/api/admin/events/{event}` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 17 | `POST` | `/api/admin/content` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 18 | `PATCH` (`POST`+`_method`) | `/api/admin/content/{content}` | `image` | `jpg,jpeg,png,webp` (5 MB) |
| 19 | `POST` | `/api/admin/reports` | `file` | `pdf` (20 MB) |
| 20 | `PUT` (`POST`+`_method`) | `/api/admin/reports/{report}` | `file` | `pdf` (20 MB) |
| 21 | `POST` | `/api/admin/settings/logo` | `logo` | `jpg,jpeg,png,webp` (5 MB) |
| 22 | `POST` | `/api/admin/website-pages/{slug}/images` | `image` | `jpg,jpeg,png,webp` (5 MB) |

---

## Appendix B: Undocumented / Notable Behaviors Discovered in Code Audit

1. **Web Cookie vs Mobile Bearer Token Difference (`AuthController`):** `POST /api/register` and `POST /api/login` use session-based `Auth::guard('web')->login(...)` and do **not** return a Sanctum `token`. Mobile clients must use OTP registration (`POST /api/register/send-otp` -> `POST /api/register/verify-otp`) and OTP login (`POST /api/login/send-otp` -> `POST /api/login/verify-otp`).
2. **Citizen-Path Announcement Write Middleware Conflict (`routes/api.php`):** `POST/PATCH/DELETE /api/communities/{community}/announcements*` use `user.active` (`EnsureUserIsActive` rejects `Admin` instances with `403`), while `AnnouncementController::canManage()` rejects `User` citizens with `403`. Admin announcement management works exclusively via `/api/admin/communities/{community}/announcements*`.
3. **`GET /api/issues/{issue}` Private Issue Guard (`UserIssueController@authorizeIssueVisibility`):** Route lacks `auth:sanctum` and calls `$request->user()?->id` instead of `$request->user('sanctum')?->id`, so Bearer-only Android clients cannot fetch private issues by ID there (`GET /api/my-issues` works properly).
4. **Operational Reports Route Middleware Omission:** `GET /api/admin/operational-reports` and `/export` do not declare `admin.permission:*` on the route definition; authorization is instead performed inside `OperationalReportController::authorizeAndValidate()`.
5. **`POST /api/admin/login` Omits `permissions` Array:** `adminLogin()` returns `admin` without `permissions`, whereas `GET /api/admin/me` returns the resolved `permissions` array.
6. **Out-of-Scope Delete Status Inconsistency (`AdminUserController@destroy`):** `GET/PATCH /api/admin/users/{user}*` return `403` when outside admin scope, whereas `DELETE /api/admin/users/{user}` returns `404`.
7. **Storage URL Host Rewrite Needed for Android:** Media URLs generated by `Storage::disk('public')->url(...)` inherit `APP_URL` from backend `.env` (often `127.0.0.1:8000` or `localhost:8000`). Android devices must rewrite localhost/127.0.0.1 hosts to the active `base_url`.
8. **CORS Configuration (`config/cors.php`):** Only `localhost` and `127.0.0.1` regex origins are whitelisted for CORS. Native HTTP stacks ignore CORS, while Capacitor WebViews loaded from custom origins need server CORS / `APP_URL` alignment if performing XHR calls cross-origin.
