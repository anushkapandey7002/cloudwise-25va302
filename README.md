# CloudWise — ABES Cloud Service-Model & Cost Advisor

## 1. Project Overview

- **Project name:** CloudWise
- **Student name:** Anushka Pandey
- **University roll number:** `2500320100264` (Section: CSE 1)
- **Problem chosen:** Problem 2 — CloudWise (Service-model and cost advisor)
- **Summary (≤ 15 words):** Recommends cloud models, compares ABES Cloud monthly costs, and simulates 24-hour elastic scaling.

---

## 2. System Parameters

Every system parameter and ABES Cloud rate card value from Page 1 is centralized in **one file**: [`src/lib/config.ts`](./src/lib/config.ts).

| Parameter | Value | Constant in `src/lib/config.ts` |
|---|---|---|
| Target utilisation | `70%` (`0.7`) per instance | `SYSTEM_PARAMETERS.targetUtilisation` |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMETERS.minimumInstances` |
| Scale-up delay | `1 hour` (serves from next hour) | `SYSTEM_PARAMETERS.scaleUpDelayHours` |
| Billing month | `30 days` (`720 hours`) | `SYSTEM_PARAMETERS.daysPerMonth` / `hoursPerMonth` |
| On-premise amortization | `36 months` | `SYSTEM_PARAMETERS.onPremiseAmortizationMonths` |

**Sizing formula implemented in `src/lib/calculator.ts`:**

```text
instancesNeeded(h) = max(minimumInstances, ceil(rps(h) / (capacity × targetUtilisation)))
```

All ABES Cloud rate card prices (IaaS Small/Medium/Large, Reserved 40% off × 720h, PaaS ₹6/hr, SaaS ₹150/user/mo, On-premise ₹2,40,000/36 + ₹3,000/mo, Storage ₹2/GB-mo, Data-out ₹5/GB) are also defined in `src/lib/config.ts` and displayed live on `/how-we-decide`.

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](./docs/architecture.png)

*(Vector source also stored at [`docs/architecture.svg`](./docs/architecture.svg).)*

| Layer | Technology / Platform | Service Model | Why this choice |
|---|---|---|---|
| **Frontend (UI)** | Next.js 14 App Router + React 18 + Recharts on **Vercel Hobby** | **PaaS** | Managed global edge hosting, automatic HTTPS, zero server management, fast static/SSR loads |
| **Backend (API)** | Next.js Route Handlers on **Vercel Serverless Functions** | **PaaS (Serverless / FaaS)** | Stateless per-request execution, auto-scales to demand spikes, scales to zero when idle, automatic `VERCEL_GIT_COMMIT_SHA` |
| **Database** | **Neon Postgres** (`@neondatabase/serverless` HTTP driver) | **PaaS / DBaaS** | Persists scenarios & users across redeploys; HTTP queries avoid TCP connection exhaustion in serverless functions |
| **Object Storage** | **Not needed** | — | PDF reports (`jsPDF`) are generated client-side; no user file uploads are stored on server disk |
| **Code & CI/CD** | **GitHub** (public repository + Vercel Git integration) | **SaaS** | Automated build & deploy on every commit; commit SHA verified on `GET /health` |

**Stateless design:** Nothing is kept in server memory or local filesystem. Sessions use HMAC-SHA256 signed `httpOnly` cookies (`AUTH_SECRET`), passwords are hashed with Node `crypto.scryptSync`, and all saved scenarios live in Neon Postgres.

---

## 4. Proof of Zero Cost

Every platform used runs exclusively on an approved **free plan**:

| Service | Free Plan Used | Limit Highlights | Card Required? |
|---|---|---|---|
| **Vercel Hobby** | Hobby (non-commercial) | ~100 GB bandwidth, 100 GB-hrs functions, 100k invocations/mo (pauses at limit, never billed) | **No** |
| **Neon Postgres** | Free Tier | 1 GB storage, 100 compute-hours/mo, scales to zero after 5 min idle, no expiry | **No** |
| **GitHub** | Free Public Repo | Unlimited public repo & Git integration | **No** |

> **Zero-cost confirmation:** I confirm that no credit card or debit card was entered on any platform, and no paid plan or pay-as-you-go trial was started.

---

## 5. Scaling to 800 Users

What happens if all **800 students** open CloudWise at the exact same moment?

1. **Initial burst & page loads:** Vercel's Edge CDN serves the HTML, CSS, JS bundle, and static `/how-we-decide` page with minimal origin load. Pure cost calculations (`estimateWorkload()`) run in the browser too, so interactive slider edits generate **zero backend load**.
2. **What fails first:**
   - **Cold starts & Neon compute wake-up:** If Neon has scaled to zero after 5 minutes of idle time, the first batch of `/api/scenarios` or `/api/auth/login` requests sees a brief (~1–3 s) wake-up latency.
   - **Function concurrency & quota:** Simultaneous saves/reads trigger many serverless function invocations. Hobby limits pause the project only when monthly caps are exceeded (not on a brief spike of 800 requests).
   - **Connection exhaustion (avoided):** Classic Postgres TCP pools fail quickly under serverless concurrency. Because CloudWise uses Neon's stateless **HTTP driver** (`@neondatabase/serverless`), it does not exhaust TCP connections.
3. **How elasticity handles it:**
   - Vercel automatically spins up parallel stateless serverless function instances to serve `POST /api/estimate` and `GET /health` concurrently.
   - Neon serverless compute scales cleanly behind HTTPS without needing sticky sessions (cookies are HMAC-signed).
   - **Production improvement path:** Add Neon connection pooling/PgBouncer, Redis caching for popular public `/scenario/{id}` pages, and lightweight rate limiting on `POST /api/scenarios`.

---

## 6. Setup and API

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and fill values
cp .env.example .env.local

# 3. Initialize database tables & seed evaluator login
node --env-file=.env.local scripts/init-db.mjs
node --env-file=.env.local scripts/seed.mjs

# 4. Start development server
npm run dev
```

### Environment Variables (from `.env.example`)

| Variable | Purpose |
|---|---|
| `ROLL_NO` | University roll number returned by `GET /health` |
| `DATABASE_URL` | Neon Postgres connection string (`sslmode=require`) |
| `AUTH_SECRET` | Random 32+ char secret for HMAC-signed session cookies |
| `EVALUATOR_EMAIL` | Test evaluator account email (used only by `scripts/seed.mjs`) |
| `EVALUATOR_PASSWORD` | Test evaluator account password (used only by `scripts/seed.mjs`) |
| `EVALUATOR_NAME` | Display name for the evaluator account |
| `GIT_COMMIT` | Optional fallback commit hash (Vercel injects `VERCEL_GIT_COMMIT_SHA`) |

### API Endpoints

| Method & Path | Description | Auth |
|---|---|---|
| `GET /health` | Returns `{ "roll_no": "...", "problem": 2, "commit": "..." }` | Public |
| `POST /api/estimate` | Validates workload JSON and returns recommendation, monthly cost breakdown, elasticity simulation, mixed plan & break-even | Public |
| `GET /api/estimate` | Returns an example request payload | Public |
| `GET /api/scenarios` | Lists saved scenarios (`?mine=true` filters to signed-in user) | Public |
| `POST /api/scenarios` | Validates, calculates, and saves a scenario to Neon Postgres, returning `/scenario/{id}` | Public |
| `GET /api/scenarios/:id` | Fetches a single saved scenario by ID | Public |
| `DELETE /api/scenarios/:id` | Deletes a scenario (owner or evaluator role only) | Required |
| `POST /api/auth/register` | Creates a new user account (scrypt password hash) | Public |
| `POST /api/auth/login` | Verifies credentials and sets signed `httpOnly` cookie | Public |
| `POST /api/auth/logout` | Clears session cookie | Public |
| `GET /api/auth/me` | Returns current authenticated user or `null` | Public |

#### Example `POST /api/estimate`

```bash
curl -X POST https://YOUR-APP.vercel.app/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CampusBite Food Delivery",
    "users": 250,
    "trafficCurve": [30,18,12,8,8,14,28,48,72,95,130,260,420,380,175,110,95,145,295,490,460,310,145,68],
    "storageGb": 220,
    "dataOutGb": 850,
    "osControlNeeded": false,
    "dataOnCampus": false,
    "context": "startup",
    "vmSize": "auto"
  }'
```

### Bonus Features Implemented

- **Break-even chart (48 months):** Shows the exact month when cumulative on-premise CapEx + upkeep becomes cheaper than each cloud option.
- **Mixed plan optimizer:** Automatically evaluates `r = 0..peakInstances` reserved base instances + on-demand burst to find the cheapest combination.
- **PDF report export:** One-click client-side PDF download (`jsPDF` + `jspdf-autotable`) including recommendation, costs, SLA breaches, and 24-hour schedule.

---

## 7. Important Links

- **Live Frontend:** https://cloudwise-25va302.vercel.app
- **Backend `/health`:** https://cloudwise-25va302.vercel.app/health
- **GitHub Repository:** https://github.com/anushkapandey7002/cloudwise-25va302
- **Demo Video (2–3 min):** https://drive.google.com/file/d/1On4JdIajh8i1fQbx6QDF8x5bTxU6xbP8/view?usp=sharing
- **Architecture Diagram:** [`docs/architecture.png`](./docs/architecture.png)

---

## 8. Test Login for evaluators

- **Name:** Evaluator
- **Email:** evaluator@cloudwise.demo
- **Password:** CloudTest@2026

---

## 9. Declaration

I confirm that this submission is my own individual work completed within the hackathon window, deployed strictly on free-tier plans with no payment card added, and that I can explain every file and make a live change during the viva.

**AI tools used:** Antigravity AI coding assistant — used for initial Next.js scaffolding, Vanilla CSS styling, Recharts chart integration, architecture diagram SVG layout, and README drafting. I reviewed, verified, tested, and understand the calculations, API routes, and deployment setup.
