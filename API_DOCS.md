# PhishGuard API Documentation

Base URL for local development:

```
http://localhost:5000/api
```

All responses are JSON. Protected endpoints require a JWT in the header:

```
Authorization: Bearer <token>
Content-Type: application/json
```

Every response contains a boolean `success`. Errors contain a human-readable
`message`.

---

## Contents

1. [Health check](#1-health-check)
2. [Register](#2-register)
3. [Login](#3-login)
4. [Current user](#4-current-user)
5. [Analyze an email](#5-analyze-an-email)
6. [Scan history](#6-scan-history)
7. [Single scan](#7-single-scan)
8. [Delete a scan](#8-delete-a-scan)
9. [Dashboard statistics](#9-dashboard-statistics)
10. [Error reference](#10-error-reference)
11. [Postman quick start](#11-postman-quick-start)

---

## 1. Health check

Verifies that the API is running and which database it is connected to. Useful
when debugging “why is my data missing?” — compare the returned database name
with the one you open in `mongosh`.

```
GET /api/health
```

**Auth:** not required

**Response `200`**

```json
{
  "success": true,
  "message": "PhishGuard backend is running!",
  "database": "phishguard"
}
```

If MongoDB is down, `"database"` is `"not connected"`.

---

## 2. Register

Creates a new user, hashes the password with bcrypt, and returns a JWT so the
user is logged in immediately.

```
POST /api/auth/register
```

**Auth:** not required

**Request body**

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | required, 2–60 characters |
| `email` | string | required, valid email, unique, stored lowercase |
| `password` | string | required, minimum 8 characters |

```json
{
  "name": "Archana Sharma",
  "email": "archana@example.com",
  "password": "Phish@1234"
}
```

**Response `201`**

```json
{
  "success": true,
  "message": "User registered successfully.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "6750f1c2a9b34c0012ab34cd",
    "name": "Archana Sharma",
    "email": "archana@example.com",
    "createdAt": "2026-12-13T09:15:00.000Z"
  }
}
```

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | Missing field, invalid email, name length, password shorter than 8 |
| `409` | Email already registered |

The token is valid for **1 day**. Anyone with the token can act as this user, so
treat it like a password.

---

## 3. Login

```
POST /api/auth/login
```

**Auth:** not required

**Request body**

```json
{
  "email": "archana@example.com",
  "password": "Phish@1234"
}
```

**Response `200`**

```json
{
  "success": true,
  "message": "Login successful.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "6750f1c2a9b34c0012ab34cd",
    "name": "Archana Sharma",
    "email": "archana@example.com",
    "createdAt": "2026-12-13T09:15:00.000Z"
  }
}
```

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | Missing email or password |
| `401` | Wrong email **or** wrong password (deliberately the same message) |

> The identical `401` message prevents attackers from discovering which email
> addresses are registered.

---

## 4. Current user

Used by the React app on page refresh to confirm the stored token is still
valid and to load the user's name.

```
GET /api/auth/me
```

**Auth:** required

**Response `200`**

```json
{
  "success": true,
  "user": {
    "id": "6750f1c2a9b34c0012ab34cd",
    "name": "Archana Sharma",
    "email": "archana@example.com",
    "createdAt": "2026-12-13T09:15:00.000Z"
  }
}
```

**Errors**

| Status | Meaning |
| --- | --- |
| `401` | Missing, invalid or expired token |

---

## 5. Analyze an email

Runs the rule engine on the subject and body, saves the result for the logged-in
user, and returns the saved scan.

```
POST /api/analyze
```

**Auth:** required

**Request body**

| Field | Type | Rules |
| --- | --- | --- |
| `subject` | string | required, max 300 characters |
| `emailBody` | string | required, max 20 000 characters |

Absolute links are extracted automatically — you do **not** send a separate list.

```json
{
  "subject": "URGENT: Your account has been suspended",
  "emailBody": "Dear customer,\n\nYour account has been suspended. Verify your account immediately:\nhttp://192.168.10.24/secure-login/verify"
}
```

**Response `201`**

```json
{
  "success": true,
  "message": "Email analyzed and scan saved successfully.",
  "scan": {
    "_id": "6750f3a1a9b34c0012ab3501",
    "userId": "6750f1c2a9b34c0012ab34cd",
    "subject": "URGENT: Your account has been suspended",
    "emailBody": "Dear customer, ...",
    "riskScore": 94,
    "classification": "Phishing",
    "detectedWords": [
      "account suspended",
      "account has been suspended",
      "urgent",
      "verify your account"
    ],
    "extractedUrls": ["http://192.168.10.24/secure-login/verify"],
    "explanations": [
      "Threatens that your account is blocked or suspended (+18)",
      "Creates urgency or a deadline (+11)",
      "..."
    ],
    "findings": [
      {
        "code": "account-threat",
        "category": "Account threat",
        "title": "Threatens that your account is blocked or suspended",
        "description": "Phishing emails often claim an account is blocked ...",
        "weight": 18,
        "severity": "high",
        "evidence": ["account suspended", "account has been suspended", "suspended"]
      },
      {
        "code": "risky-url",
        "category": "Suspicious link",
        "title": "Link uses an unencrypted connection and a raw IP address",
        "description": "The link http://192.168.10.24/... uses plain HTTP ...",
        "weight": 24,
        "severity": "high",
        "evidence": ["http://192.168.10.24/secure-login/verify"]
      }
    ],
    "recommendations": [
      "Do not click any links or open attachments in this email.",
      "Never enter your password, OTP or card details from a link in an email.",
      "Verify the sender through your organisation's official website or phone number.",
      "Report the email to your bank or IT team and then delete it."
    ],
    "summary": "This email matches several strong phishing patterns and should be treated as dangerous.",
    "createdAt": "2026-12-13T09:20:11.000Z",
    "updatedAt": "2026-12-13T09:20:11.000Z",
    "__v": 0
  }
}
```

`weight` is the number of points that finding added to the total score. Weights
can differ from the base rule weight because extra matches give a small
repetition bonus, and URL points are capped per link.

### Risk bands

| Score | Classification |
| --- | --- |
| `0–9` | `Safe` |
| `10–29` | `Suspicious` |
| `30–100` | `Phishing` |

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | Missing/empty subject or body, too long, or not strings |
| `401` | Not logged in |

---

## 6. Scan history

Returns the logged-in user's scans, newest first, with pagination, filtering
and search.

```
GET /api/history?page=1&limit=10&classification=Phishing&q=invoice
```

**Auth:** required

**Query parameters**

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | positive integer |
| `limit` | `10` | 1–50 |
| `classification` | none | `Safe`, `Suspicious` or `Phishing` (case-insensitive) |
| `q` | none | text searched in subject and body, max 100 characters, case-insensitive |

**Response `200`**

```json
{
  "success": true,
  "scans": [
    {
      "_id": "6750f3a1a9b34c0012ab3501",
      "subject": "URGENT: Your account has been suspended",
      "riskScore": 94,
      "classification": "Phishing",
      "summary": "This email matches several strong phishing patterns ...",
      "detectedWords": ["account suspended", "urgent"],
      "extractedUrls": ["http://192.168.10.24/secure-login/verify"],
      "createdAt": "2026-12-13T09:20:11.000Z",
      "updatedAt": "2026-12-13T09:20:11.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

The list endpoint intentionally does **not** return the full email body — open a
single scan to read it.

If `page` is beyond the last page, the API returns the last valid page instead of
an empty result.

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | Invalid classification or search longer than 100 characters |
| `401` | Not logged in |

---

## 7. Single scan

```
GET /api/history/:id
```

**Auth:** required

**Example**

```
GET /api/history/6750f3a1a9b34c0012ab3501
```

**Response `200`**

```json
{
  "success": true,
  "scan": {
    "_id": "6750f3a1a9b34c0012ab3501",
    "subject": "URGENT: Your account has been suspended",
    "emailBody": "Dear customer, ...",
    "riskScore": 94,
    "classification": "Phishing",
    "findings": [],
    "recommendations": [],
    "summary": "...",
    "createdAt": "2026-12-13T09:20:11.000Z"
  }
}
```

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | `id` is not a valid MongoDB ObjectId |
| `401` | Not logged in |
| `404` | No such scan **or** the scan belongs to another user |

> Ownership is enforced in the query itself
> (`findOne({ _id, userId })`). A user cannot read another user's scan even with
> the correct id — they get `404`, so the API does not reveal that it exists.

---

## 8. Delete a scan

```
DELETE /api/history/:id
```

**Auth:** required

**Response `200`**

```json
{
  "success": true,
  "message": "Scan deleted successfully.",
  "id": "6750f3a1a9b34c0012ab3501"
}
```

**Errors**

| Status | Meaning |
| --- | --- |
| `400` | Invalid scan id |
| `401` | Not logged in |
| `404` | Scan does not exist or belongs to another user |

---

## 9. Dashboard statistics

One request returns everything the dashboard needs.

```
GET /api/dashboard/stats
```

**Auth:** required

**Response `200`**

```json
{
  "success": true,
  "stats": {
    "totalScans": 3,
    "safeCount": 1,
    "suspiciousCount": 0,
    "phishingCount": 2,
    "averageRiskScore": 42,
    "threatRate": 67,
    "lastScanAt": "2026-12-13T09:20:11.000Z",
    "trend": [
      { "date": "2026-12-07", "total": 0, "safe": 0, "suspicious": 0, "phishing": 0 },
      { "date": "2026-12-08", "total": 1, "safe": 0, "suspicious": 0, "phishing": 1 },
      { "date": "2026-12-09", "total": 0, "safe": 0, "suspicious": 0, "phishing": 0 },
      { "date": "2026-12-10", "total": 1, "safe": 1, "suspicious": 0, "phishing": 0 },
      { "date": "2026-12-11", "total": 0, "safe": 0, "suspicious": 0, "phishing": 0 },
      { "date": "2026-12-12", "total": 0, "safe": 0, "suspicious": 0, "phishing": 0 },
      { "date": "2026-12-13", "total": 1, "safe": 0, "suspicious": 0, "phishing": 1 }
    ],
    "recentScans": [
      {
        "_id": "6750f3a1a9b34c0012ab3501",
        "subject": "URGENT: Your account has been suspended",
        "riskScore": 94,
        "classification": "Phishing",
        "summary": "...",
        "createdAt": "2026-12-13T09:20:11.000Z"
      }
    ]
  }
}
```

**Field notes**

- `threatRate` = `(suspiciousCount + phishingCount) / totalScans × 100`, rounded.
- `averageRiskScore` is rounded to the nearest integer.
- `trend` always has exactly **7 entries**, oldest first, and includes days with
  zero scans (using UTC dates).
- `recentScans` returns at most **5** scans.

**Errors**

| Status | Meaning |
| --- | --- |
| `401` | Not logged in |

---

## 10. Error reference

All errors use one shape:

```json
{
  "success": false,
  "message": "Human-readable explanation."
}
```

| Status | Used for |
| --- | --- |
| `400` | Bad input, invalid id, malformed JSON |
| `401` | Missing, invalid or expired token; wrong credentials |
| `404` | Unknown route, or resource not found/not owned |
| `409` | Duplicate email registration |
| `413` | Request body larger than 100 KB |
| `500` | Unexpected server error (details are logged, not returned) |

Unknown routes return JSON, for example:

```json
{
  "success": false,
  "message": "Route not found: GET /api/nothing"
}
```

Malformed JSON returns `400` with
`"Invalid JSON in request body."` — never an HTML error page.

---

## 11. Postman quick start

1. Create a collection named **PhishGuard**.
2. Add a variable `baseUrl` = `http://localhost:5000/api`.
3. `POST {{baseUrl}}/auth/register` with a JSON body.
4. Copy `token` from the response.
5. Add an environment variable `token`.
6. On protected requests open **Authorization → Bearer Token** and enter
   `{{token}}`.
7. Test in this order:
   - `GET {{baseUrl}}/auth/me`
   - `POST {{baseUrl}}/analyze`
   - `GET {{baseUrl}}/history`
   - `GET {{baseUrl}}/history/<id from analyze>`
   - `GET {{baseUrl}}/dashboard/stats`
   - `DELETE {{baseUrl}}/history/<id>`

### cURL equivalents

```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Archana","email":"archana@example.com","password":"Phish@1234"}'

# Analyze (replace TOKEN)
curl -X POST http://localhost:5000/api/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"subject":"Urgent","emailBody":"Verify your account now: http://192.168.1.5/login"}'
```

PowerShell users can call `Invoke-RestMethod` instead of `curl`.
