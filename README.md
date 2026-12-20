# PhishGuard

**A MERN Stack Based Phishing Email Detection System**

PhishGuard analyses an email's subject, body and links, calculates a transparent
risk score, classifies it as **Safe**, **Suspicious** or **Phishing**, explains
every finding, and stores the result in a private scan history.

This project was built as a college Full Stack Development mini project using the
compulsory MERN stack: **MongoDB, Express.js, React.js and Node.js**.

---

## Table of contents

1. [Features](#1-features)
2. [Tech stack](#2-tech-stack)
3. [Architecture](#3-architecture)
4. [Project structure](#4-project-structure)
5. [How detection works](#5-how-detection-works)
6. [Getting started](#6-getting-started)
7. [API overview](#7-api-overview)
8. [Using the app](#8-using-the-app)
9. [Testing](#9-testing)
10. [Security notes](#10-security-notes)
11. [Troubleshooting](#11-troubleshooting)
12. [Limitations and future scope](#12-limitations-and-future-scope)

---

## 1. Features

- **Email analysis** – subject, body, suspicious phrases and every URL.
- **Weighted risk score (0–100)** with a clear classification:
  - `0–9` → Safe
  - `10–29` → Suspicious
  - `30–100` → Phishing
- **Explainable findings** – every rule that fired, with severity and score weight.
- **URL intelligence** – HTTP links, raw IP hosts, shorteners, punycode,
  suspicious TLDs, look-alike brand domains, `@` tricks, deep subdomains,
  odd ports, credential paths, and visible-text vs real-destination mismatch.
- **Recommendations** – what the user should do next.
- **Private scan history** – search, filter by classification, pagination,
  view details, delete a scan.
- **Dashboard** – total scans, phishing/suspicious counts, average risk,
  7-day activity chart, threat breakdown, recent scans.
- **Authentication** – registration and login with bcrypt hashing and JWT.
- **Responsive UI** – dark cybersecurity theme, works on desktop and mobile.
- **Link safety** – links in results are rendered as **plain text**, never as
  clickable anchors, so a suspicious URL cannot be opened accidentally.

---

## 2. Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, React Router 6, Vite 6, plain CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose 9 |
| Auth | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Tooling | npm, Postman, Git/GitHub |
| Testing | Node's built-in `node:test` runner |

No UI framework or chart library is used. The design system and charts are
hand-written CSS/SVG, which keeps `node_modules` small and the code easy to
explain in a viva.

---

## 3. Architecture

```
┌──────────────────────────┐        JSON over HTTP        ┌──────────────────────────┐
│   React SPA (Vite)       │  ──────────────────────────▶ │   Express REST API       │
│   localhost:5173         │  Authorization: Bearer JWT   │   localhost:5000         │
│                          │ ◀──────────────────────────  │                          │
│  Pages: Login/Register   │                              │  Routes → Controllers    │
│  Dashboard, Scanner,     │                              │  → Models (Mongoose)     │
│  Result, History,Profile │                              │  → Utils/analyzer.js     │
└──────────────────────────┘                              └────────────┬─────────────┘
                                                                       │
                                                                       ▼
                                                          ┌──────────────────────────┐
                                                          │  MongoDB                 │
                                                          │  phishguard.users        │
                                                          │  phishguard.scans        │
                                                          └──────────────────────────┘
```

**Request flow for a scan**

1. The user submits subject and body from the React scanner.
2. The browser sends `POST /api/analyze` with the JWT.
3. `authMiddleware` verifies the token and loads the user.
4. `analyzeController` validates the input.
5. `Utils/analyzer.js` applies rules and returns score, findings, links and
   recommendations.
6. The controller saves the scan with `userId` and returns it.
7. The React app opens the result page and shows the explanation.

---

## 4. Project structure

```
FishGaurdSoftware/
├── Backend/
│   ├── Config/
│   │   └── db.js                 # Mongoose connection
│   ├── Controllers/
│   │   ├── analyzeController.js  # POST /api/analyze
│   │   ├── authController.js     # register, login, me
│   │   ├── dashboardController.js# dashboard statistics
│   │   └── historyController.js  # list, detail, delete
│   ├── Middleware/
│   │   └── authMiddleware.js     # JWT verification
│   ├── Models/
│   │   ├── User.js
│   │   └── Scan.js
│   ├── Routes/
│   │   ├── analyzeRoutes.js
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   └── historyRoutes.js
│   ├── Tests/
│   │   └── analyzer.test.js      # detection unit tests
│   ├── Utils/
│   │   └── analyzer.js           # all detection rules
│   ├── .env.example
│   ├── package.json
│   └── Server.js
├── Frontend/
│   ├── src/
│   │   ├── api/client.js         # fetch wrapper
│   │   ├── components/           # layout, gauge, badges, dialogs…
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/                # Login, Register, Dashboard, Scanner,
│   │   │                         # ScanResult, History, Profile, NotFound
│   │   ├── utils/format.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── API_DOCS.md
├── VIVA_GUIDE.md
├── README.md
└── .gitignore
```

---

## 5. How detection works

PhishGuard is a **rule-based** detector, not a trained machine-learning model.
Every point in the score can be traced to a visible rule.

### 5.1 Text rules

| Rule | What it catches | Base weight |
| --- | --- | --- |
| Credential theft | “verify your account”, “confirm your password”… | 14 |
| Account threat | “account suspended”, “unauthorized login”… | 14 |
| Sensitive data | OTP, CVV, Aadhaar, PAN, passport… | 13 |
| Financial bait | bank account, credit card, wire transfer… | 10 |
| Prize bait | “you have won”, lottery, cash reward… | 10 |
| Secrecy | “keep this confidential”, “do not tell”… | 10 |
| Urgency | “urgent”, “immediately”, “within 24 hours”… | 9 |
| Link bait | “click here”, “open attachment”… | 8 |
| Generic greeting | “Dear customer / user / account holder” | 5 |
| Embedded content | `<script>`, `<iframe>`, `<form>` in the body | 12 |
| Shouting subject | 70%+ capital letters | 5 |
| Excessive “!!!” | 3 or more exclamation marks | 3 |
| Many links | 5 or more links | 5 |

Repeating the same phrase within one rule adds only **+2 per extra phrase
(max +4)**, so an attacker cannot inflate the score by repeating a word.

### 5.2 URL rules

Each URL is parsed with the standard `URL` class and inspected for:

| Signal | Weight |
| --- | --- |
| Explicit `http://` (unencrypted) | +10 |
| Raw IP address as host | +14 |
| Link shortener (bit.ly, tinyurl…) | +12 |
| High-risk TLD (.zip, .xyz, .tk, .top…) | +10 |
| `@` in the URL (destination disguise) | +18 |
| Punycode host (`xn--`) | +14 |
| 4+ subdomain labels | +8 |
| URL length over 90 characters | +5 |
| Hyphen in hostname | +5 |
| Non-standard port | +6 |
| Heavily percent-encoded URL | +5 |
| Brand name in a non-official domain | +16 |
| Credential words in the path | +5 / +8 |
| Displayed link text points to a different domain | +20 |

Each link contributes at most **30 points**, and all links together at most
**55 points**. The final score is capped at **100**.

### 5.3 Worked example (the built-in phishing sample)

```
Subject: URGENT: Your account has been suspended
Body:    Dear customer, your account has been suspended … verify your account …
         click here http://192.168.10.24/secure-login/verify … bank account …
```

| Finding | Points |
| --- | --- |
| Credential phrases (verify / update / confirm password) | 18 |
| Account threat phrases (3 matches) | 18 |
| Urgency (“urgent”, “immediately”) | 11 |
| Financial (“bank account”) | 10 |
| Link bait (“click here”) | 8 |
| Generic greeting (“Dear customer”) | 5 |
| URL: HTTP + raw IP | 24 |
| **Total** | **94 → Phishing** |

### 5.4 Why links are never clickable

The result page renders each URL inside a `<span>`/`<code>` block, not an `<a>`
tag. This is intentional: a user must never accidentally open a malicious link
while reading the analysis. A copy button is provided for safe inspection.

---

## 6. Getting started

### Prerequisites

- Node.js 18 or newer (tested on Node 26)
- npm
- MongoDB Community Server running locally
- Postman (optional, for API testing)

### 6.1 Start MongoDB

Make sure the MongoDB service is running:

```powershell
Get-Service MongoDB
```

If it is stopped:

```powershell
Start-Service MongoDB
```

### 6.2 Backend setup

```powershell
cd C:\Users\Hello\Documents\FishGaurdSoftware\Backend
npm install
```

Create `Backend/.env` (copy `Backend/.env.example`):

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/phishguard
JWT_SECRET=replace_with_a_long_random_secret
```

> The real `.env` is git-ignored. Never commit it or share the JWT secret.

Start the API:

```powershell
npm start
```

Expected output:

```
MongoDB Connected: 127.0.0.1/phishguard
PhishGuard API running at http://localhost:5000
```

Check it: <http://localhost:5000/api/health>

### 6.3 Frontend setup

Open a **second** PowerShell window:

```powershell
cd C:\Users\Hello\Documents\FishGaurdSoftware\Frontend
npm install
npm run dev
```

Open <http://localhost:5173> and register an account.

If the API runs somewhere else, copy `Frontend/.env.example` to
`Frontend/.env` and update `VITE_API_URL`.

### 6.4 Production build (optional)

```powershell
cd Frontend
npm run build
npm run preview
```

---

## 7. API overview

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Create an account |
| POST | `/api/auth/login` | No | Log in and receive a JWT |
| GET | `/api/auth/me` | Yes | Current user profile |
| POST | `/api/analyze` | Yes | Analyze and save an email |
| GET | `/api/history` | Yes | Paginated, searchable history |
| GET | `/api/history/:id` | Yes | One scan (owned by the user) |
| DELETE | `/api/history/:id` | Yes | Delete an owned scan |
| GET | `/api/dashboard/stats` | Yes | Dashboard statistics |
| GET | `/api/health` | No | Server + database health |

Protected requests need:

```
Authorization: Bearer <JWT>
```

Full request/response examples are in [API_DOCS.md](API_DOCS.md).

---

## 8. Using the app

1. **Register** with a name, email and password (minimum 8 characters).
2. You are logged in automatically and land on the **Dashboard**.
3. Open **Scan email**, paste the subject and body, or load one of the samples.
4. Click **Analyze email**. The result page shows:
   - risk gauge and classification,
   - summary and recommended actions,
   - every finding with its weight,
   - matched phrases,
   - links as non-clickable text,
   - the original email rendered as plain text.
5. Open **History** to search, filter, revisit or delete scans.
6. Open **Profile** to see account details and log out.

---

## 9. Testing

### Detection unit tests

```powershell
cd Backend
npm test
```

Covers safe emails, suspicious phrases, full phishing samples, repeated-phrase
scoring, anchor-text mismatch, URL extraction and multi-part domains.

### Manual API test (Postman)

1. `POST /api/auth/register` with JSON `{ "name", "email", "password" }`.
2. Copy `token` from the response.
3. In protected requests, add header `Authorization: Bearer <token>`.
4. `POST /api/analyze` with `{ "subject": "...", "emailBody": "..." }`.
5. Check `GET /api/history` and `GET /api/dashboard/stats`.

---

## 10. Security notes

- Passwords are hashed with **bcrypt (10 rounds)**; plain passwords are never
  stored or returned.
- JWT expires after **1 day**. Changing `JWT_SECRET` invalidates old tokens.
- Every scan is stored with the owner's `userId`, and every history query
  includes `userId` in the filter. Guessing another user's scan id returns
  **404**, not their data.
- Inputs are validated (required fields, email format, password length,
  subject/body length limits, valid ObjectId, allowed classification filters).
- Request bodies are limited to 100 KB.
- Bad JSON returns a clean **400** JSON error instead of an HTML stack trace.
- Email content is displayed as text — the frontend never uses
  `dangerouslySetInnerHTML`, so embedded HTML/scripts cannot execute.
- `.env`, `node_modules`, builds and Visual Studio cache are git-ignored.

> For production you would also add rate limiting, helmet headers, stricter
> CORS, HTTPS and email-verification. These are intentionally out of scope for
> a local mini project.

---

## 11. Troubleshooting

| Problem | Cause | Fix |
| --- | --- | --- |
| `Missing MONGO_URI` / `JWT_SECRET` | `Backend/.env` missing | Copy `.env.example` to `.env` |
| `MongoDB Connection Failed` | MongoDB service stopped | `Start-Service MongoDB` |
| Login says “Invalid email or password” | Wrong password, or the account was created in a different database | Log in with a freshly registered account |
| `mongosh` shows no users | Connected to the default `test` database, or a misspelled DB name | `mongosh "mongodb://127.0.0.1:27017/phishguard"` |
| `401 Not authorized` with an old token | `JWT_SECRET` changed, or the token expired | Log in again |
| Frontend cannot reach API | Backend not running, or wrong `VITE_API_URL` | Start backend; check `Frontend/.env` |
| Port 5000 already in use | Another process is listening | Stop it or change `PORT` in `.env` |

The backend logs the **actual database name** on startup
(`MongoDB Connected: 127.0.0.1/phishguard`). Always compare that line with the
database you inspect in `mongosh`.

---

## 12. Limitations and future scope

**Current limitations**

- Rule-based, not machine learning; novel phishing emails may score low.
- Analyses the text the user pastes, not full email headers (SPF/DKIM/DMARC).
- No attachment inspection or file upload.
- Single-language rules (English).

**Future enhancements**

- Train an ML classifier (TF-IDF + Logistic Regression / Naive Bayes) on a
  public phishing dataset and combine it with the rule score.
- Header analysis: SPF, DKIM, DMARC, Reply-To mismatch.
- Browser extension or mail-client integration.
- Admin dashboard and threat intelligence feeds.
- Email verification, password reset, rate limiting, audit logs.

---

## Author

**Archana** – third-year Information Science Engineering
Full Stack Development mini project.

> Educational project. Do not use it as the only defence against real phishing.
