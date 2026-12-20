# Decor Marketplace API — v1 Documentation

> **Live Server Documentation:** All endpoints below reflect the live pure-JavaScript (ESM) Express + MongoDB v7 backend served under `/api/v1/...` (except `GET /health`).

---

## Base URL & Common Headers

- **Base URL (Direct Backend):** `http://localhost:5000`
- **Base URL (Via Vite Frontend Proxy):** `http://localhost:5173`
- **API Prefix:** `/api/v1`
- **JSON Request Limit:** `max(MAX_UPLOAD_MB + 10, 25)` MB (default `25mb`)
- **File Upload Limit:** `MAX_UPLOAD_MB` MB (default `15mb`, `multipart/form-data`, field name `file`)

### Authentication

Authentication uses signed **JWT** access and refresh tokens issued on login/registration via **HttpOnly cookies** (`decor_access_token`, `decor_refresh_token`) **and** returned as `accessToken` for Bearer usage.

| Header / Cookie | Required | Description |
| --- | --- | --- |
| `Content-Type: application/json` | Yes (JSON bodies) | Required for all JSON `POST`/`PUT`/`PATCH`/`DELETE` requests |
| `Content-Type: multipart/form-data` | Yes (file uploads) | Used by `POST /api/v1/files` (field: `file`) |
| `Authorization: Bearer <accessToken>` | Alternative to cookie | JWT access token returned by `/auth/login`, `/auth/register/*`, or `/auth/refresh` |
| `Cookie: decor_access_token=<jwt>` | Alternative to Bearer | Automatically sent when requests use `credentials: "include"` |

### Standard Error Envelope

All error responses use proper HTTP status codes (`400`, `401`, `402`, `403`, `404`, `409`, `410`, `413`, `500`) and a consistent JSON body:

```json
{
  "ok": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message."
  }
}
```

### Admin RBAC Permissions

Defined in `backend/src/lib/rbac.js`:

- **`operations_admin`**: `dashboard`, `decorator_kyc`, `category_management`, `portfolio_verification`, `sla_monitoring`, `account_settings`
- **`super_admin`**: All `operations_admin` permissions **plus** `commission_control`, `dispute_settlement`, `escrow_override`, `policy_exceptions`

---

## Table of Contents

1. [Health](#1-health)
2. [Auth (`/api/v1/auth`)](#2-auth)
3. [Users (`/api/v1/users`)](#3-users)
4. [Admin Governance & KYC (`/api/v1/admin`)](#4-admin-governance--kyc)
5. [Bookings & Operations (`/api/v1/bookings`)](#5-bookings--operations)
6. [Notifications (`/api/v1/notifications`)](#6-notifications)
7. [Categories (`/api/v1/categories`)](#7-categories)
8. [Decorators & Workspace (`/api/v1/decorators`)](#8-decorators--workspace)
9. [Packages (`/api/v1/packages`)](#9-packages)
10. [RFQs & Quotes (`/api/v1/rfqs`)](#10-rfqs--quotes)
11. [Customer RFQs (`/api/v1/customers`)](#11-customer-rfqs)
12. [Slot Locks (`/api/v1/slot-locks`)](#12-slot-locks)
13. [Bootstrap (`/api/v1/bootstrap`)](#13-bootstrap)
14. [Files (`/api/v1/files`)](#14-files)

---

## 1. Health

### `GET /health`
Service liveness and MongoDB connectivity check. Public.

**Response `200`**
```json
{
  "ok": true,
  "service": "decor-backend",
  "version": "v1",
  "database": "connected",
  "timestamp": "2026-12-20T08:04:24.637Z"
}
```

---

## 2. Auth

Base path: `/api/v1/auth` · Source: `backend/src/routes/auth.js`

### `GET /api/v1/auth/me`
Restores the currently authenticated user session from the HttpOnly cookie or `Authorization` Bearer token.

**Auth:** Required (`customer` | `decorator` | `admin`)

**Response `200`**
```json
{
  "ok": true,
  "session": {
    "role": "customer",
    "id": "cust-1734567890-a1b2c3",
    "name": "Priya Nair",
    "email": "priya@example.com"
  },
  "user": {
    "id": "cust-1734567890-a1b2c3",
    "role": "customer",
    "name": "Priya Nair",
    "email": "priya@example.com",
    "phone": "9876543210",
    "city": "Chennai",
    "registeredAt": "2026-12-20T08:00:00.000Z"
  }
}
```

**Errors:** `401 UNAUTHORIZED`

---

### `POST /api/v1/auth/login/customer`
Authenticates a **customer** account only (queries exclusively the `customers` collection).

**Request Body**
```json
{
  "email": "priya@example.com",
  "password": "YOUR_PASSWORD"
}
```

**Response `200`**
```json
{
  "ok": true,
  "session": {
    "role": "customer",
    "id": "cust-1734567890-a1b2c3",
    "name": "Priya Nair",
    "email": "priya@example.com"
  },
  "user": { "...": "..." },
  "accessToken": "<jwt>"
}
```

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`

---

### `POST /api/v1/auth/login/decorator`
Authenticates a **decorator** account only (queries exclusively the `decorators` collection).

**Request Body**
```json
{
  "email": "studio@example.com",
  "password": "YOUR_PASSWORD"
}
```

**Response `200`**
```json
{
  "ok": true,
  "session": {
    "role": "decorator",
    "id": "dec-1734567890-d4e5f6",
    "name": "Royal Bloom Decor",
    "email": "studio@example.com",
    "status": "Approved"
  },
  "user": { "...": "..." },
  "accessToken": "<jwt>"
}
```

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_REJECTED`

---

### `POST /api/v1/auth/login/admin`
Authenticates an **admin** account only (queries exclusively the `admins` collection).

**Request Body**
```json
{
  "email": "admin@decoration.studio",
  "password": "YOUR_PASSWORD"
}
```

**Response `200`**
```json
{
  "ok": true,
  "session": {
    "role": "admin",
    "id": "admin-super-1",
    "name": "Super Admin",
    "email": "admin@decoration.studio",
    "adminRole": "super_admin",
    "permissions": [
      "dashboard",
      "decorator_kyc",
      "category_management",
      "portfolio_verification",
      "sla_monitoring",
      "commission_control",
      "dispute_settlement",
      "escrow_override",
      "policy_exceptions",
      "account_settings"
    ]
  },
  "user": { "...": "..." },
  "accessToken": "<jwt>"
}
```

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`

---

### `POST /api/v1/auth/register/customer`
Registers a new customer account (accepts fields at top-level or nested inside `profile`). Password is required (min 6 characters) and hashed with bcrypt.

**Request Body**
```json
{
  "profile": {
    "name": "Priya Nair",
    "email": "priya@example.com",
    "password": "YOUR_PASSWORD",
    "phone": "9876543210",
    "city": "Chennai",
    "gender": "",
    "dateOfBirth": "",
    "profileImage": "",
    "addresses": []
  }
}
```

**Response `201`**
```json
{
  "ok": true,
  "id": "cust-1734567890-a1b2c3",
  "session": {
    "role": "customer",
    "id": "cust-1734567890-a1b2c3",
    "name": "Priya Nair",
    "email": "priya@example.com"
  },
  "user": { "...": "..." },
  "accessToken": "<jwt>"
}
```

**Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`

---

### `POST /api/v1/auth/register/decorator`
Registers a new decorator studio account with `status: "Pending"`. Accepts KYC documents and category portfolio photos (URLs or base64 data URLs automatically persisted to `/api/v1/files/:fileId`).

**Request Body**
```json
{
  "profile": {
    "studioName": "Royal Bloom Decor",
    "ownerName": "Arjun Menon",
    "email": "studio@example.com",
    "password": "YOUR_PASSWORD",
    "phone": "9840122410",
    "city": "Chennai",
    "businessDetails": "Luxury floral & wedding styling",
    "profileImage": "/api/v1/files/file-abc123",
    "gst": "33AABCR1234F1Z5",
    "pan": "AABCR1234F",
    "aadhaar": "482190347712",
    "gstCertData": "/api/v1/files/file-gst123",
    "panCardData": "/api/v1/files/file-pan123",
    "aadhaarCardData": "/api/v1/files/file-aad123",
    "bankName": "HDFC Bank",
    "bankAccountName": "Royal Bloom Decor Pvt Ltd",
    "bankAccountNumber": "50100293847120",
    "ifsc": "HDFC0001204",
    "categoryPhotos": {
      "Wedding Decoration": ["/api/v1/files/file-img1"]
    }
  }
}
```

**Response `201`**
```json
{
  "ok": true,
  "id": "dec-1734567890-d4e5f6",
  "session": {
    "role": "decorator",
    "id": "dec-1734567890-d4e5f6",
    "name": "Royal Bloom Decor",
    "email": "studio@example.com",
    "status": "Pending"
  },
  "user": { "...": "..." },
  "accessToken": "<jwt>"
}
```

**Errors:** `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS`

---

### `POST /api/v1/auth/logout`
Clears `decor_access_token` and `decor_refresh_token` HttpOnly cookies.

**Response `200`**
```json
{ "ok": true }
```

---

### `POST /api/v1/auth/refresh`
Issues a new access token and refresh token using the `decor_refresh_token` cookie or `body.refreshToken`.

**Request Body (optional if cookie is present)**
```json
{
  "refreshToken": "<jwt-refresh-token>"
}
```

**Response `200`**
```json
{
  "ok": true,
  "session": { "...": "..." },
  "user": { "...": "..." },
  "accessToken": "<new-jwt>"
}
```

**Errors:** `401 UNAUTHORIZED`, `401 INVALID_TOKEN`

---

### `POST /api/v1/auth/change-password`
Updates the authenticated user's password after verifying `currentPassword` with bcrypt.

**Auth:** Required

**Request Body**
```json
{
  "currentPassword": "OLD_PASSWORD",
  "newPassword": "NEW_SECURE_PASSWORD"
}
```

**Response `200`**
```json
{
  "ok": true,
  "message": "Password updated successfully."
}
```

**Errors:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `404 NOT_FOUND`

---

## 3. Users

Base path: `/api/v1/users` · Source: `backend/src/routes/users.js`

### `GET /api/v1/users/:userId`
Returns the user profile (password excluded). Only accessible by the account owner or an admin.

**Auth:** Required (self or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "user": {
    "id": "cust-1734567890-a1b2c3",
    "role": "customer",
    "name": "Priya Nair",
    "email": "priya@example.com",
    "phone": "9876543210",
    "city": "Chennai"
  }
}
```

**Errors:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`

---

### `PATCH /api/v1/users/:userId`
Updates allowed profile fields for the authenticated owner or admin.

**Auth:** Required (self or `admin`)

**Request Body** (all fields optional)
```json
{
  "name": "Priya Nair",
  "email": "priya.new@example.com",
  "phone": "9876543210",
  "city": "Chennai",
  "gender": "Female",
  "dateOfBirth": "1996-05-14",
  "profileImage": "/api/v1/files/file-avatar",
  "addresses": [],
  "notificationPreferences": {
    "bookingUpdates": true,
    "quotesAndBids": true,
    "promotions": false
  },
  "savedDecoratorIds": ["dec-1"]
}
```
*(For decorators, `name` updates `studioName`, and `studioName`, `ownerName`, `phone`, `city`, `businessDetails`, `profileImage`, `serviceRadiusKm` are accepted.)*

**Response `200`**
```json
{
  "ok": true,
  "updates": {
    "phone": "9876543210",
    "updatedAt": "2026-12-20T08:10:00.000Z"
  },
  "user": { "...": "..." }
}
```

**Errors:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 EMAIL_EXISTS`

---

### `DELETE /api/v1/users/:userId`
Deletes the user account. Clears auth cookies if self-deleted.

**Auth:** Required (self or `super_admin`)

**Response `200`**
```json
{ "ok": true }
```

**Errors:** `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`

---

## 4. Admin Governance & KYC

Base path: `/api/v1/admin` · Source: `backend/src/routes/admin.js`  
All routes require a verified admin JWT.

### `GET /api/v1/admin/users`
Lists all admins, customers, and decorators (passwords excluded).

**Permission:** `super_admin` only

**Response `200`**
```json
{
  "ok": true,
  "admins": [],
  "customers": [],
  "decorators": []
}
```

**Errors:** `401 UNAUTHORIZED`, `403 FORBIDDEN`

---

### `GET /api/v1/admin/dashboard`
Returns SLA metrics, decorators, bookings, and customers. `commissionConfig`, `disputes`, `escrowOverrides`, and `policyExceptions` are returned only for `super_admin` (`null` / `[]` for `operations_admin`).

**Permission:** `dashboard`

**Response `200`**
```json
{
  "ok": true,
  "admin": {
    "id": "admin-super-1",
    "role": "admin",
    "adminRole": "super_admin",
    "name": "Super Admin",
    "email": "admin@decoration.studio",
    "permissions": ["dashboard", "..."]
  },
  "slaMetrics": {
    "totalBookings": 12,
    "completedBookings": 5,
    "activeSetups": 3,
    "pendingKyc": 2,
    "approvedDecorators": 8,
    "slaCompliancePct": 100
  },
  "commissionConfig": {
    "id": "commission_config",
    "platformCommissionPct": 12,
    "advancePct": 40,
    "balancePct": 60,
    "gstPct": 18,
    "settlementDays": 2,
    "updatedBy": "admin@decoration.studio",
    "updatedAt": "2026-12-20T08:00:00.000Z"
  },
  "disputes": [],
  "escrowOverrides": [],
  "policyExceptions": [],
  "decorators": [],
  "bookings": [],
  "customers": []
}
```

---

### `PUT /api/v1/admin/settings/commission`
Updates global platform commission, advance split, GST, and settlement days in MongoDB `platform_settings`.

**Permission:** `commission_control` (`super_admin` only)

**Request Body**
| Field | Type | Range |
| --- | --- | --- |
| `platformCommissionPct` | `number` | `0` – `50` |
| `advancePct` | `number` | `10` – `90` (`balancePct = 100 - advancePct`) |
| `gstPct` | `number` | `0` – `30` |
| `settlementDays` | `number` | `0` – `30` |

```json
{
  "platformCommissionPct": 12,
  "advancePct": 40,
  "gstPct": 18,
  "settlementDays": 2
}
```

**Response `200`**
```json
{
  "ok": true,
  "commissionConfig": {
    "id": "commission_config",
    "platformCommissionPct": 12,
    "advancePct": 40,
    "balancePct": 60,
    "gstPct": 18,
    "settlementDays": 2,
    "updatedBy": "admin@decoration.studio",
    "updatedAt": "2026-12-20T08:15:00.000Z"
  }
}
```

**Errors:** `400 VALIDATION_ERROR`, `401`, `403`

---

### `GET /api/v1/admin/disputes`
Lists all disputes sorted by `createdAt` descending.

**Permission:** `dispute_settlement` (`super_admin` only)

**Response `200`**
```json
{
  "ok": true,
  "disputes": []
}
```

---

### `POST /api/v1/admin/disputes`
Creates a dispute record.

**Permission:** `dispute_settlement` (`super_admin` only)

**Request Body**
```json
{
  "bookingId": "BK-1001",
  "party": "Customer vs Decorator",
  "reason": "Stage lighting did not match package specification",
  "amount": 5000
}
```

**Response `201`**
```json
{
  "ok": true,
  "dispute": {
    "id": "DSP-12345",
    "bookingId": "BK-1001",
    "party": "Customer vs Decorator",
    "reason": "Stage lighting did not match package specification",
    "amount": 5000,
    "status": "Open",
    "createdBy": "admin@decoration.studio",
    "createdAt": "2026-12-20T08:20:00.000Z"
  }
}
```

---

### `PATCH /api/v1/admin/disputes/:disputeId`
Updates a dispute's status (`"Open" | "Settled" | "Refunded" | "Dismissed"`).

**Permission:** `dispute_settlement` (`super_admin` only)

**Request Body**
```json
{
  "status": "Settled",
  "resolutionNote": "Partial refund issued after photo review."
}
```

**Response `200`**
```json
{
  "ok": true,
  "updates": {
    "status": "Settled",
    "resolutionNote": "Partial refund issued after photo review.",
    "resolvedBy": "admin@decoration.studio",
    "resolvedAt": "2026-12-20T08:25:00.000Z"
  }
}
```

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`

---

### `GET /api/v1/admin/escrow-overrides`
Lists all escrow override audit records.

**Permission:** `escrow_override` (`super_admin` only)

**Response `200`**
```json
{
  "ok": true,
  "escrowOverrides": []
}
```

---

### `POST /api/v1/admin/bookings/:bookingId/escrow-overrides`
Overrides escrow release or hold state on a booking (`action`: `"release_60"` | `"hold_escrow"`).

**Permission:** `escrow_override` (`super_admin` only)

**Request Body**
```json
{
  "action": "release_60",
  "reason": "Customer verbally confirmed completion; manual release approved."
}
```

**Response `201`**
```json
{
  "ok": true,
  "override": {
    "id": "ESC-12345",
    "bookingId": "BK-1001",
    "action": "release_60",
    "reason": "Customer verbally confirmed completion; manual release approved.",
    "overriddenBy": "admin@decoration.studio",
    "createdAt": "2026-12-20T08:30:00.000Z"
  }
}
```

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`

---

### `GET /api/v1/admin/policy-exceptions`
Lists all policy exception records.

**Permission:** `policy_exceptions` (`super_admin` only)

**Response `200`**
```json
{
  "ok": true,
  "policyExceptions": []
}
```

---

### `POST /api/v1/admin/policy-exceptions`
Records a policy exception.

**Permission:** `policy_exceptions` (`super_admin` only)

**Request Body**
```json
{
  "targetId": "dec-123",
  "policyType": "SLA Waiver",
  "justification": "Weather delay in venue access."
}
```

**Response `201`**
```json
{
  "ok": true,
  "exception": {
    "id": "POL-12345",
    "targetId": "dec-123",
    "policyType": "SLA Waiver",
    "justification": "Weather delay in venue access.",
    "status": "Active",
    "approvedBy": "admin@decoration.studio",
    "createdAt": "2026-12-20T08:35:00.000Z"
  }
}
```

---

### `PATCH /api/v1/admin/policy-exceptions/:exceptionId`
Updates a policy exception's status (`"Active"` | `"Revoked"`).

**Permission:** `policy_exceptions` (`super_admin` only)

**Request Body**
```json
{
  "status": "Revoked"
}
```

**Response `200`**
```json
{ "ok": true }
```

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`

---

### `PATCH /api/v1/admin/decorators/:decoratorId/kyc-status`
Approves, rejects, or marks a decorator as pending (`"Approved" | "Rejected" | "Pending"`).

**Permission:** `decorator_kyc`

**Request Body**
```json
{
  "status": "Approved",
  "reviewNote": "All KYC documents verified."
}
```

**Response `200`**
```json
{
  "ok": true,
  "status": "Approved",
  "reviewNote": "All KYC documents verified."
}
```

---

### `DELETE /api/v1/admin/decorators/:decoratorId/kyc-documents/:docType`
Clears a decorator's KYC document (`docType`: `"gst"` | `"pan"` | `"aadhaar"`).

**Permission:** `decorator_kyc`

**Response `200`**
```json
{ "ok": true }
```

---

### `DELETE /api/v1/admin/decorators/:decoratorId/portfolio-photos/:photoId`
Removes a portfolio photo matching `photoId` (URL or encoded filename suffix) from both `previousPhotos` and `categoryPhotos`.

**Permission:** `portfolio_verification`

**Response `200`**
```json
{ "ok": true }
```

---

### `DELETE /api/v1/admin/decorators/:decoratorId`
Deletes a decorator account.

**Permission:** `decorator_kyc`

**Response `200`**
```json
{ "ok": true }
```

---

## 5. Bookings & Operations

Base path: `/api/v1/bookings` · Source: `backend/src/routes/bookings.js`  
All routes require authentication.

### `GET /api/v1/bookings`
Lists bookings scoped to the authenticated user (admins see all; decorators see their own; customers see their own).

**Query Parameters**
| Param | Type | Required | Description |
| --- | --- | --- | --- |
| `customerId` | `string` | No | Admin filter by customer ID |
| `decoratorId` | `string` | No | Admin filter by decorator ID |
| `status` | `string` | No | Filter by booking status |
| `page` | `number` | No | Page number (default `1`) |
| `limit` | `number` | No | Page size (default `50`, max `200`) |

**Response `200`**
```json
{
  "ok": true,
  "bookings": [
    {
      "id": "BK-A1B2C3",
      "eventTitle": "Crimson & Gold Floral Stage",
      "decoratorId": "dec-1",
      "decoratorName": "Veda Atelier",
      "customerId": "cust-1",
      "customerEmail": "priya@example.com",
      "eventDate": "2026-12-28",
      "totalAmount": 65000,
      "status": "Confirmed",
      "workflowStage": "Booking Confirmed",
      "createdAt": "2026-12-20T08:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 1,
    "pages": 1
  }
}
```

---

### `GET /api/v1/bookings/:bookingId`
Returns a single booking (owner or admin only).

**Response `200`**
```json
{
  "ok": true,
  "booking": { "...": "..." }
}
```

**Errors:** `403 FORBIDDEN`, `404 NOT_FOUND`

---

### `POST /api/v1/bookings`
Creates a booking. When `decoratorId` and `eventDate` are provided, validates:
1. Active `slot_locks` check if `lockId` is supplied (`410 LOCK_EXPIRED` if expired/missing)
2. Advance payment check (`402 PAYMENT_FAILED` if `paymentStatus === "Failed"`)
3. Decorator blocked date check (`409 DATE_BLOCKED`)
4. Daily capacity check (`409 SLOT_FULL` vs `decorator_capacity.maxEventsPerDay` or env `DEFAULT_MAX_EVENTS_PER_DAY`)
5. Consumes and deletes the `lockId` after successful insert.

**Request Body**
```json
{
  "eventTitle": "Crimson & Gold Floral Stage",
  "category": "wedding",
  "decoratorId": "dec-1",
  "decoratorName": "Veda Atelier",
  "eventDate": "2026-12-28",
  "venue": "Grand Palace Hall, Chennai",
  "totalAmount": 65000,
  "advanceAmount": 26000,
  "remainingAmount": 39000,
  "lockId": "LOCK-A1B2C3D4",
  "paymentStatus": "Paid",
  "status": "Confirmed",
  "workflowStage": "Booking Confirmed"
}
```

**Response `201`**
```json
{
  "ok": true,
  "booking": { "...": "..." },
  "data": { "...": "..." }
}
```

**Errors:** `402 PAYMENT_FAILED`, `409 DATE_BLOCKED`, `409 SLOT_FULL`, `410 LOCK_EXPIRED`

---

### `PATCH /api/v1/bookings/:bookingId/status`
Updates booking `status` and/or `workflowStage` (owner or admin).

**Request Body**
```json
{
  "status": "Setup In Progress",
  "workflowStage": "GPS Check-in"
}
```

**Response `200`**
```json
{
  "ok": true,
  "updates": {
    "status": "Setup In Progress",
    "workflowStage": "GPS Check-in",
    "updatedAt": "2026-12-20T09:00:00.000Z"
  }
}
```

---

### `POST /api/v1/bookings/:bookingId/confirm`
Confirms/upserts a booking record.

**Response `200`**
```json
{
  "ok": true,
  "booking": { "...": "..." }
}
```

---

### `POST /api/v1/bookings/:bookingId/check-ins`
Records a GPS arrival check-in (`decorator` or `admin`).

**Request Body**
```json
{
  "lat": 13.0604,
  "lng": 80.2496,
  "note": "Team arrived at venue"
}
```

**Response `201`**
```json
{
  "ok": true,
  "checkin": {
    "id": "CHK-...",
    "bookingId": "BK-A1B2C3",
    "decoratorId": "dec-1",
    "lat": 13.0604,
    "lng": 80.2496,
    "note": "Team arrived at venue",
    "createdAt": "2026-12-20T09:00:00.000Z"
  }
}
```

---

### `POST /api/v1/bookings/:bookingId/event-photos`
Uploads a before/after setup verification photo (`decorator` or `admin`). Base64 data URLs are persisted via `/api/v1/files/:fileId`.

**Request Body**
```json
{
  "url": "/api/v1/files/file-photo1",
  "type": "after",
  "label": "Main Stage Setup"
}
```

**Response `201`**
```json
{
  "ok": true,
  "photo": {
    "id": "PHO-...",
    "bookingId": "BK-A1B2C3",
    "decoratorId": "dec-1",
    "url": "/api/v1/files/file-photo1",
    "type": "after",
    "label": "Main Stage Setup",
    "createdAt": "2026-12-20T09:15:00.000Z"
  }
}
```

---

### `POST /api/v1/bookings/:bookingId/signoff`
Records customer sign-off and marks the booking `status: "Settled"`, `settled60: true`.

**Request Body**
```json
{
  "note": "Approved by customer"
}
```

**Response `201`**
```json
{
  "ok": true,
  "signoff": {
    "id": "SIG-...",
    "bookingId": "BK-A1B2C3",
    "signedBy": "cust-1",
    "note": "Approved by customer",
    "createdAt": "2026-12-20T10:00:00.000Z"
  }
}
```

---

### `POST /api/v1/bookings/:bookingId/teardown`
Confirms post-event teardown and marks booking `status: "Closed"`, `workflowStage: "Teardown"` (`decorator` or `admin`).

**Request Body**
```json
{
  "note": "Teardown complete"
}
```

**Response `201`**
```json
{
  "ok": true,
  "teardown": {
    "id": "TDR-...",
    "bookingId": "BK-A1B2C3",
    "decoratorId": "dec-1",
    "confirmedBy": "dec-1",
    "note": "Teardown complete",
    "createdAt": "2026-12-20T18:00:00.000Z"
  }
}
```

---

## 6. Notifications

Base path: `/api/v1/notifications` · Source: `backend/src/routes/notifications.js`

### `GET /api/v1/notifications`
Returns up to 100 notifications for the authenticated user (admins see all).

**Response `200`**
```json
{
  "ok": true,
  "notifications": []
}
```

### `POST /api/v1/notifications`
Creates a notification document.

**Response `201`**
```json
{
  "ok": true,
  "notification": {
    "id": "NTF-...",
    "createdBy": "cust-1",
    "createdAt": "2026-12-20T09:00:00.000Z"
  }
}
```

---

## 7. Categories

Base path: `/api/v1/categories` · Source: `backend/src/routes/categories.js`

### `GET /api/v1/categories`
Lists all decoration categories. Public.

**Response `200`**
```json
{
  "ok": true,
  "categories": [
    {
      "id": "wedding-0",
      "slug": "wedding",
      "label": "Wedding Decoration",
      "image": "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
      "active": true,
      "createdBy": "seed"
    }
  ]
}
```

### `POST /api/v1/categories`
Creates a category. **Auth:** Admin (`category_management`).

**Request Body**
```json
{
  "label": "Baby Shower",
  "slug": "baby-shower",
  "image": "/api/v1/files/file-cat1",
  "active": true
}
```

**Response `201`**
```json
{
  "ok": true,
  "category": { "...": "..." }
}
```

### `PATCH /api/v1/categories/:categoryId`
Updates a category. **Auth:** Admin (`category_management`).

**Request Body**
```json
{
  "label": "Baby Shower Decor",
  "active": false
}
```

**Response `200`**
```json
{
  "ok": true,
  "updates": { "...": "..." }
}
```

### `DELETE /api/v1/categories/:categoryId`
Deletes a category. **Auth:** Admin (`category_management`).

**Response `200`**
```json
{ "ok": true }
```

---

## 8. Decorators & Workspace

Base path: `/api/v1/decorators` · Source: `backend/src/routes/decorators.js`

### `GET /api/v1/decorators`
Lists `Approved` decorators with public-safe fields and optional filtering & pagination.

**Query Parameters**
| Param | Type | Required | Description |
| --- | --- | --- | --- |
| `city` | `string` | No | Case-insensitive regex match |
| `pincode` | `string` | No | Prefix match on `pincode` or `pincodes` |
| `eventDate` | `string` | No | Excludes decorators blocked on that date |
| `category` | `string` | No | Filters packages by category (ignored if `"all"`) |
| `maxBudget` | `number` | No | Maximum package price filter (alias: `budget`) |
| `page` | `number` | No | Page number (default `1`) |
| `limit` | `number` | No | Page size (default `50`, max `200`) |

**Response `200`**
```json
{
  "ok": true,
  "decorators": [
    {
      "id": "dec-1",
      "studioName": "Veda Atelier",
      "city": "Chennai",
      "status": "Approved",
      "matchingPackagesCount": 3,
      "startingPrice": 25000
    }
  ],
  "pagination": { "page": 1, "limit": 50, "total": 1, "pages": 1 }
}
```

---

### `GET /api/v1/decorators/:decoratorId`
Returns a decorator profile and its packages. Sensitive KYC/bank fields are stripped unless requested by the owner or an admin.

**Response `200`**
```json
{
  "ok": true,
  "decorator": { "...": "..." },
  "packages": []
}
```

---

### `PATCH /api/v1/decorators/:decoratorId`
Updates allowed decorator profile fields. Non-admin decorators must have `status: "Approved"`.

**Auth:** Required (owner or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "decorator": { "...": "..." }
}
```

---

### `GET /api/v1/decorators/:decoratorId/workspace`
Aggregated decorator dashboard data (profile, packages, availability, blockedDates, bookedCountByDate, maxEventsPerDay, assigned RFQs, quotes, bookings, checkins, photos, signoffs, teardowns).

**Auth:** Required (owner or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "decorator": { "...": "..." },
  "packages": [],
  "availability": [],
  "blockedDates": ["2026-12-30"],
  "bookedCountByDate": { "2026-12-25": 1 },
  "maxEventsPerDay": 2,
  "rfqs": [],
  "quotes": [],
  "bookings": [],
  "checkins": [],
  "photos": [],
  "signoffs": [],
  "teardowns": []
}
```

---

### `PUT /api/v1/decorators/:decoratorId/onboarding`
Updates decorator onboarding fields (non-admins cannot modify `status`).

**Auth:** Required (owner or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "decorator": { "...": "..." }
}
```

---

### `PUT /api/v1/decorators/:decoratorId/availability/:date`
Blocks, unblocks, or toggles a date (`YYYY-MM-DD`). Omit `status` to toggle.

**Auth:** Required (owner or `admin`)

**Request Body (optional)**
```json
{
  "status": "Blocked",
  "reason": "Private event"
}
```

**Response `200`**
```json
{
  "ok": true,
  "date": "2026-12-30",
  "status": "Blocked"
}
```

---

### `PUT /api/v1/decorators/:decoratorId/capacity`
Sets maximum events per day (`1` – `50`).

**Auth:** Required (owner or `admin`)

**Request Body**
```json
{
  "maxEventsPerDay": 3
}
```

**Response `200`**
```json
{
  "ok": true,
  "decoratorId": "dec-1",
  "maxEventsPerDay": 3
}
```

---

### `POST /api/v1/decorators/:decoratorId/packages`
Creates a package for the decorator. Non-admin decorators must be `Approved`.

**Auth:** Required (owner or `admin`)

**Request Body**
```json
{
  "title": "Grand Floral Stage",
  "category": "wedding",
  "price": 65000,
  "location": "Chennai",
  "image": "/api/v1/files/file-stage",
  "photos": ["/api/v1/files/file-stage"],
  "additionalServices": ["LED Wall", "Fog Machine"]
}
```

**Response `201`**
```json
{
  "ok": true,
  "pkg": { "...": "..." }
}
```

---

### `GET /api/v1/decorators/:decoratorId/leads`
Lists RFQs assigned to this decorator enriched with `distanceKm`, `assignedAt`, and `assignmentStatus`.

**Auth:** Required (owner or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "rfqs": [
    {
      "id": "RFQ-M4X2-AB12",
      "eventCategory": "Wedding",
      "distanceKm": 4.2,
      "assignedAt": "2026-12-20T08:00:00.000Z",
      "assignmentStatus": "Submitted"
    }
  ]
}
```

---

## 9. Packages

Base path: `/api/v1/packages` · Source: `backend/src/routes/packages.js`

### `GET /api/v1/packages`
Lists packages. Public.

**Query Parameters:** `decoratorId`, `category`, `maxBudget`

**Response `200`**
```json
{
  "ok": true,
  "packages": []
}
```

### `PATCH /api/v1/packages/:packageId`
Updates a package. **Auth:** Required (package decorator owner or `admin`).

**Response `200`**
```json
{
  "ok": true,
  "pkg": { "...": "..." }
}
```

### `DELETE /api/v1/packages/:packageId`
Deletes a package. **Auth:** Required (package decorator owner or `admin`).

**Response `200`**
```json
{ "ok": true }
```

---

## 10. RFQs & Quotes

Base path: `/api/v1/rfqs` · Source: `backend/src/routes/rfqs.js`  
All routes require authentication.

### `POST /api/v1/rfqs`
Validates and saves a custom RFQ, persists any uploaded/data URL images, and runs automatic Haversine/pincode/city service-radius matching against active `Approved` decorators.

**Request Body**
```json
{
  "eventCategory": "Wedding",
  "eventDate": "2026-12-30",
  "eventTime": "18:00",
  "venueName": "Grand Palace Hall",
  "venueAddress": "42 Anna Salai",
  "city": "Chennai",
  "pincode": "600002",
  "venueLat": 13.0604,
  "venueLng": 80.2496,
  "lengthFt": 40,
  "widthFt": 25,
  "heightFt": 12,
  "requirements": "Marigold and jasmine floral stage with warm uplighting.",
  "minBudget": 30000,
  "maxBudget": 60000,
  "customerName": "Priya Nair",
  "customerEmail": "priya@example.com",
  "customerPhone": "9876543210",
  "moodboardImages": [],
  "venueImages": []
}
```

**Response `201`**
```json
{
  "ok": true,
  "rfq": {
    "id": "RFQ-M4X2-AB12",
    "status": "Submitted",
    "dimensions": "40×25×12 ft",
    "submittedAt": "2026-12-20T08:30:00.000Z"
  },
  "matchedCount": 2,
  "matchedDecorators": [
    {
      "decoratorId": "dec-1",
      "studioName": "Veda Atelier",
      "distanceKm": 4.2
    }
  ]
}
```

---

### `GET /api/v1/rfqs/:rfqId`
Returns an RFQ and its submitted quotes (accessible to customer owner, assigned decorator, or admin).

**Response `200`**
```json
{
  "ok": true,
  "rfq": { "...": "..." },
  "quotes": []
}
```

---

### `POST /api/v1/rfqs/:rfqId/quotes`
Submits a decorator quotation against an RFQ (`decorator` or `admin`). Updates `rfq_assignments.status` and `rfqs.status` to `"Quoted"`.

**Request Body**
```json
{
  "total": 48000,
  "materialCost": 25000,
  "labourCost": 15000,
  "transportCost": 3000,
  "taxes": 5000,
  "replyMessage": "Includes fresh jasmine & marigold stage with warm lighting."
}
```

**Response `201`**
```json
{
  "ok": true,
  "quote": {
    "id": "BID-...",
    "rfqId": "RFQ-M4X2-AB12",
    "decoratorId": "dec-1",
    "total": 48000,
    "status": "Submitted",
    "createdAt": "2026-12-20T09:00:00.000Z"
  }
}
```

---

### `POST /api/v1/rfqs/:rfqId/quotes/:quoteId/accept`
Accepts a decorator quotation (customer RFQ owner or admin).

**Response `200`**
```json
{
  "ok": true,
  "rfqId": "RFQ-M4X2-AB12",
  "quoteId": "BID-...",
  "status": "Accepted",
  "acceptedAt": "2026-12-20T09:30:00.000Z"
}
```

---

## 11. Customer RFQs

Base path: `/api/v1/customers` · Source: `backend/src/routes/customers.js`

### `GET /api/v1/customers/:customerId/rfqs`
Returns all RFQs belonging to the customer enriched with `matchedCount` and `quotes`.

**Auth:** Required (owner or `admin`)

**Response `200`**
```json
{
  "ok": true,
  "rfqs": [
    {
      "id": "RFQ-M4X2-AB12",
      "eventCategory": "Wedding",
      "matchedCount": 2,
      "quotes": []
    }
  ],
  "quotes": []
}
```

---

## 12. Slot Locks

Base path: `/api/v1/slot-locks` · Source: `backend/src/routes/slotLocks.js`  
All routes require authentication.

### `POST /api/v1/slot-locks`
Acquires a server-side slot lock (duration via env `LOCK_DURATION_MS`, default 10 minutes). Reuses existing lock if the same customer already holds one.

**Request Body**
```json
{
  "decoratorId": "dec-1",
  "eventDate": "2026-12-28"
}
```

**Response `201` (new lock) / `200` (reused lock)**
```json
{
  "ok": true,
  "lockId": "LOCK-A1B2C3D4",
  "expiresAt": "2026-12-20T08:40:00.000Z"
}
```

**Errors:** `400 VALIDATION_ERROR`, `409 DATE_BLOCKED`, `409 SLOT_FULL`

---

### `DELETE /api/v1/slot-locks/:lockId`
Releases an active slot lock (lock owner or admin).

**Response `200`**
```json
{ "ok": true }
```

---

## 13. Bootstrap

Base path: `/api/v1/bootstrap` · Source: `backend/src/routes/bootstrap.js`

### `GET /api/v1/bootstrap`
Public-safe catalog hydration endpoint. Returns only approved decorators (PII, KYC documents, and bank fields stripped), packages, active categories, and public payment percentage settings. **Never** exposes customer PII, admin lists, or private bookings.

**Response `200`**
```json
{
  "ok": true,
  "decorators": [],
  "packages": [],
  "categories": [],
  "publicSettings": {
    "advancePct": 40,
    "balancePct": 60,
    "gstPct": 18
  }
}
```

---

## 14. Files

Base path: `/api/v1/files` · Source: `backend/src/routes/files.js`

### `POST /api/v1/files`
Uploads a single file (`multipart/form-data`, field name `file`, max size via `MAX_UPLOAD_MB`). Stores metadata in MongoDB `files` collection and saves the file to disk under `uploads/`.

**Response `201`**
```json
{
  "ok": true,
  "id": "file-a1b2c3d4e5f60708",
  "url": "/api/v1/files/file-a1b2c3d4e5f60708",
  "fileName": "stage.jpg",
  "file": {
    "id": "file-a1b2c3d4e5f60708",
    "fileName": "stage-0708.jpg",
    "originalName": "stage.jpg",
    "mimeType": "image/jpeg",
    "size": 102400,
    "url": "/api/v1/files/file-a1b2c3d4e5f60708",
    "uploadedBy": "dec-1",
    "createdAt": "2026-12-20T08:00:00.000Z"
  }
}
```

**Errors:** `400 VALIDATION_ERROR`, `413 FILE_TOO_LARGE`

---

### `GET /api/v1/files/:fileId`
Serves a stored file stream with `Content-Type` and `Cache-Control: public, max-age=31536000, immutable`.

**Errors:** `400 INVALID_FILE_ID`, `404 NOT_FOUND`

---

### `DELETE /api/v1/files/:fileId`
Deletes a file from disk and MongoDB metadata (uploader or admin only).

**Auth:** Required

**Response `200`**
```json
{ "ok": true }
```

**Errors:** `403 FORBIDDEN`, `404 NOT_FOUND`
