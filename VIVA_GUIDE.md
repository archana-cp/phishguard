# PhishGuard — Viva & Demo Guide

This guide is written for the project presentation. It explains what to say,
which files to open, and how to answer the questions examiners usually ask.

---

## 1. The 30-second introduction

> “PhishGuard is a MERN stack web application that checks whether an email is
> phishing. A user pastes the email subject and body. The backend runs a
> rule-based detection engine, gives the email a risk score from 0 to 100,
> classifies it as Safe, Suspicious or Phishing, and explains every rule that
> matched. The result is saved in a private history, and the dashboard shows
> statistics and a 7-day activity chart.”

Then point at the three bands:

| Score | Meaning |
| --- | --- |
| 0–9 | Safe |
| 10–29 | Suspicious |
| 30–100 | Phishing |

---

## 2. One-minute architecture answer

> “The frontend is React with Vite. It calls a REST API built with Express and
> Node.js. The API uses Mongoose to store users and scans in MongoDB.
> Authentication is JWT based: after login the token is stored in
> `localStorage` and sent as a Bearer token. A middleware verifies the token and
> attaches the user to the request. Every scan is saved with the user's id, so
> history is private.”

```
React (5173) → Express (5000) → MongoDB (27017)
                 │
                 ├── Routes
                 ├── Middleware (JWT)
                 ├── Controllers (validation + logic)
                 ├── Utils/analyzer.js (rules)
                 └── Models (Mongoose)
```

---

## 3. Demo script (5–7 minutes)

### Preparation

```powershell
# Terminal 1
cd C:\Users\Hello\Documents\FishGaurdSoftware\Backend
npm start

# Terminal 2
cd C:\Users\Hello\Documents\FishGaurdSoftware\Frontend
npm run dev
```

Open <http://localhost:5173>. Have a fresh account ready, because the examiners
should see the empty states first.

### Step 1 — Show the auth flow (45 s)

1. Register with name, email, password.
2. Point out the password strength meter and the show/hide button.
3. Mention: “The password is hashed with bcrypt before it is stored, and the
   backend returns a JWT.”
4. Land on the empty dashboard: “New accounts start clean.”

### Step 2 — Scan the phishing sample (90 s)

1. Click **Scan email**.
2. Click **Phishing email** sample.
3. Point out the live link counter.
4. Click **Analyze email**.
5. On the result page explain:
   - gauge and score (usually 90+),
   - **Phishing** badge,
   - summary,
   - each finding with its points — “this is the explainability”,
   - matched phrases,
   - links shown as **plain text with a copy button, never clickable**.

### Step 3 — Scan the safe sample (45 s)

1. Scan another email, choose **Safe email**.
2. Show a low score and **Safe** badge.
3. Say: “Same engine, different result — the rules are the difference.”

### Step 4 — History (60 s)

1. Open **History**.
2. Filter by **Phishing** and **Safe**.
3. Type “meeting” in search — only matching scans remain.
4. Open one scan, then come back.
5. Delete a scan and confirm in the modal.

### Step 5 — Dashboard (45 s)

1. Open **Dashboard**.
2. Point out total scans, phishing count, average risk, threat rate.
3. Point at the 7-day stacked chart and the classification breakdown.

### Step 6 — Security talk (45 s)

1. Open **Profile** → show account info and security notes.
2. Say: “If I paste another user's scan id, I get 404. The database query
   includes `userId`, so privacy is enforced at the query level.”
3. Log out and log back in to show the session works.

### Backup if the internet/DB fails

Everything is local, so there is no internet dependency. If MongoDB is stopped:

```powershell
Start-Service MongoDB
```

If a port is busy, change `PORT` in `Backend/.env`, or stop the old process.

---

## 4. File-by-file walkthrough

Open these in this order if the examiner says “show me the code”.

| File | What to say |
| --- | --- |
| `Backend/Server.js` | Entry point. Loads `.env` relative to the file, fails fast if secrets are missing, registers routes, JSON 404 and error handlers, handles graceful shutdown. |
| `Backend/Config/db.js` | Single Mongoose connection. |
| `Backend/Models/User.js` | Name, unique lowercase email, hashed password, timestamps. |
| `Backend/Models/Scan.js` | Owner id, email content, score, classification, findings array, recommendations, summary, timestamps. |
| `Backend/Middleware/authMiddleware.js` | Reads `Bearer` token, verifies it, loads the user without the password. |
| `Backend/Controllers/authController.js` | Register/login/me. Validation, duplicate check, bcrypt, JWT. |
| `Backend/Utils/analyzer.js` | **The core.** Rules, URL analysis, scoring, explanations. No Express/Mongo code, so it is unit-testable. |
| `Backend/Controllers/analyzeController.js` | Validates input, calls the analyzer, saves the scan. |
| `Backend/Controllers/historyController.js` | Pagination, filter, search, detail, delete. All queries include `userId`. |
| `Backend/Controllers/dashboardController.js` | MongoDB aggregation for counts, average, 7-day trend, recent scans. |
| `Backend/Tests/analyzer.test.js` | 7 unit tests with Node's built-in test runner. |
| `Frontend/src/App.jsx` | Routes and protected route wrapper. |
| `Frontend/src/context/AuthContext.jsx` | Token restore, login, register, logout. |
| `Frontend/src/api/client.js` | Small `fetch` wrapper, attaches the token, handles 401. |
| `Frontend/src/pages/*` | Login, Register, Dashboard, Scanner, ScanResult, History, Profile, NotFound. |
| `Frontend/src/styles.css` | Hand-written design system; no UI library. |

---

## 5. How the detection engine works

Answer in three layers.

### Layer 1 — Text rules

Eight weighted phrase categories:

| Category | Base points |
| --- | --- |
| Credential theft | 14 |
| Account threat | 14 |
| Sensitive data request | 13 |
| Financial bait | 10 |
| Prize bait | 10 |
| Secrecy / social engineering | 10 |
| Urgency | 9 |
| Link bait | 8 |

Plus formatting signals: generic greeting (+5), embedded `<script>`/`<iframe>`
(+12), shouting subject (+5), excessive `!!!` (+3), many links (+5).

If several phrases from **one** category match, only **+2 per extra phrase** is
added, capped at **+4**. This stops keyword stuffing from inflating the score.

### Layer 2 — URL rules

Each link is parsed with the standard `URL` object:

- unencrypted `http://` → +10
- raw IP host → +14
- shortener → +12
- high-risk TLD (`.zip`, `.xyz`, `.tk`, …) → +10
- `@` in the link → +18
- punycode → +14
- 4+ subdomains → +8
- long URL → +5
- hyphen in hostname → +5
- non-standard port → +6
- heavy encoding → +5
- brand in a non-official domain → +16
- credential words in the path → +5 or +8
- visible text shows one domain, link points to another → +20

Each link is capped at **30 points**, all links together at **55**.

### Layer 3 — Combine

```
final = min(100, text and formatting points + capped URL points)
```

Then map to the band. Every contribution is returned as a `finding` with a
title, description, weight, severity and evidence.

### Worked example

For the built-in phishing sample the findings add up to **94**:

| Signal | Points |
| --- | --- |
| Credential phrases | 18 |
| Account-threat phrases | 18 |
| Urgency | 11 |
| Financial mention | 10 |
| Link bait | 8 |
| Generic greeting | 5 |
| HTTP + raw IP link | 24 |
| **Total** | **94 → Phishing** |

---

## 6. Why these design decisions?

**Why rule-based and not machine learning?**
> “The project requirement is a detection system, and rules are fully
> explainable. An examiner or user can see exactly why an email scored 94.
> ML would need a labelled dataset, training time, and would produce a score
> nobody can justify. I mention ML as future work.”

**Why store findings as objects instead of a list of strings?**
> “The UI needs a weight and severity per finding so it can show the
> contribution to the score. Structured data also makes the database useful for
> later analysis.”

**Why keep the old arrays (`detectedWords`, `extractedUrls`, `explanations`)?**
> “Backward compatibility. The UI uses `detectedWords` and `extractedUrls`
> directly, and the older fields still work for any existing data.”

**Why are links not clickable?**
> “The whole point is safety. If the email is phishing, rendering a clickable
> link invites an accidental click. The result page shows the URL as inert text
> with a copy button, and email bodies are rendered as plain text, never with
> `dangerouslySetInnerHTML`.”

**Why JWT instead of sessions?**
> “The frontend and backend are separate, so a stateless token is simple. The
> token is sent in the `Authorization` header. It expires in one day.”

**Why bcrypt?**
> “It is a slow, salted hashing algorithm designed for passwords. Even if the
> database leaks, plain passwords are not exposed.”

**Why is the same 401 message used for wrong email and wrong password?**
> “It prevents account enumeration — an attacker cannot test which emails are
> registered.”

**Why does the dashboard use aggregation?**
> “Counting and grouping in MongoDB avoids loading every scan into Node. It also
> fills missing days with zero so the chart is always seven columns.”

**Why no chart library?**
> “The chart is simple stacked bars, so CSS is enough and keeps the dependency
> count low. Fewer packages means a smaller install and nothing extra to
> explain.”

---

## 7. Database schema

### `users`

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | primary key |
| `name` | String | required |
| `email` | String | required, unique, lowercase |
| `password` | String | bcrypt hash |
| `createdAt` / `updatedAt` | Date | timestamps |

### `scans`

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | primary key |
| `userId` | ObjectId | ref `User`, indexed |
| `subject` | String | required |
| `emailBody` | String | required |
| `riskScore` | Number | 0–100 |
| `classification` | String | `Safe`, `Suspicious`, `Phishing` |
| `detectedWords` | [String] | matched phrases |
| `extractedUrls` | [String] | links found |
| `explanations` | [String] | readable reasons |
| `findings` | [Finding] | structured rule results |
| `recommendations` | [String] | next steps |
| `summary` | String | one-line verdict |
| `createdAt` / `updatedAt` | Date | timestamps |

A `Finding` is: `code`, `category`, `title`, `description`, `weight`,
`severity`, `evidence[]`.

There is a compound index on `{ userId: 1, createdAt: -1 }` because the most
common query is “this user's scans, newest first”.

---

## 8. Likely viva questions

**Q: What happens from clicking “Analyze” to seeing the result?**
> “React posts subject and body to `/api/analyze` with the JWT. The middleware
> verifies the token and loads the user. The controller validates lengths and
> calls `analyzeEmailContent`. The analyzer returns score, findings, links and
> recommendations. The controller saves the scan with `userId` and returns it.
> React opens `/scan/:id` and renders the gauge, findings and links.”

**Q: How is the risk score calculated?**
> “Each matched rule adds fixed points; extra matches in the same rule add only
> +2 capped at +4. URL points are capped at 30 per link and 55 overall. The total
> is capped at 100. Then 0–9 is Safe, 10–29 Suspicious, 30+ Phishing.”

**Q: Can a user see another user's scans?**
> “No. Every query filters by `userId` from the verified token. Even a valid
> ObjectId belonging to someone else returns 404, which also avoids leaking that
> the record exists.”

**Q: What if someone sends a huge email body?**
> “The JSON body limit is 100 KB, and the controller enforces 20,000 characters
> for the body and 300 for the subject. Oversized JSON returns 413.”

**Q: How do you prevent XSS from the email content?**
> “The body is displayed inside a `<pre>` as text. React escapes it. The project
> never uses `dangerouslySetInnerHTML`, and embedded `<script>` is treated as a
> detection signal, not executed.”

**Q: What is stored in localStorage, and is that safe?**
> “Only the JWT. It is acceptable for a college project, but production apps
> should prefer an httpOnly cookie to reduce XSS token theft. I note that as a
> limitation.”

**Q: Why does the app show an empty dashboard for a new user?**
> “Statistics come from the user's scans. A new account has none, so the empty
> states guide the user to scan an email.”

**Q: What tests did you write?**
> “Seven unit tests for the analyzer: safe email, one suspicious phrase, classic
> phishing, repeated phrases, anchor-text mismatch, URL extraction and
> multi-part domains. They run with `npm test` using Node's built-in runner. I
> also tested the API manually in Postman.”

**Q: What was the hardest bug?**
> “Login looked broken, but the API was fine — `mongosh` was showing the default
> `test` database while the app used `phishguard`. I fixed the confusion by
> logging the real database name in `/api/health` and startup, and by loading
> `.env` relative to `Server.js` so the working directory no longer matters.”

**Q: Why is `getRootDomain` needed?**
> “To compare registrable domains correctly. `login.verify.paypal.com` is
> PayPal, but `paypal.com.secure-login.xyz` is not. It also handles multi-part
> suffixes like `co.uk` and `co.in`.”

**Q: How does search work?**
> “The backend escapes the search text and builds a case-insensitive regular
> expression over subject and body, restricted to the user. The frontend
> debounces typing by 350 ms.”

**Q: What are the limitations?**
> “Rules can miss novel phrasing, only English is covered, headers like
> SPF/DKIM/DMARC are not analysed, and attachments are not inspected. Future
> work includes an ML classifier, header checks and a browser extension.”

**Q: Why Express 5?**
> “It is the current major version. `express.json` and the routing API are the
> same, and it handles async errors more predictably. All routes are still plain
> Express.”

**Q: Is the score stored or recalculated?**
> “Stored. History must show the verdict the user originally received; changing
> rules later should not silently rewrite old results. The exact rules version is
> not versioned yet — that is a future improvement.”

---

## 9. If something goes wrong during the demo

| Symptom | Quick fix |
| --- | --- |
| Page loads but API calls fail | Backend not running → `cd Backend; npm start` |
| “Invalid or expired token” | Log out and log in again (secret may have changed) |
| Empty history after login | You are logged into a different account; check the email in Profile |
| Dashboard numbers look stale | Refresh; stats are fetched on page load |
| Port 5000 busy | `Get-NetTCPConnection -LocalPort 5000` then stop that process, or change `PORT` |
| MongoDB error on start | `Start-Service MongoDB` |

Keep Postman open with a saved register/login request as a fallback, so you can
prove the API even if the UI has a problem.

---

## 10. Closing statement

> “PhishGuard demonstrates a complete MERN application: authentication, a
> REST API, MongoDB models and aggregation, a rule-based detection engine with
> explainable scoring, and a responsive React interface. The design choices keep
> the system safe — links are never clickable, email content is never rendered
> as HTML, and scans are private to their owner.”
