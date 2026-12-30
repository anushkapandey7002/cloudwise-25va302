# CloudWise — 3-Minute Viva Cheat Sheet & Demo Video Script

## 1. Demo Video Script (Target: 2 min 30 sec)

Keep it screen-recorded, crisp, clear voiceover, no filler:

1. **0:00 – 0:20 (Intro + Live Health Check)**
   - Introduce yourself (name, roll number, CSE 1, Problem 2 — CloudWise).
   - Open `https://your-app.vercel.app/health` and point out `roll_no`, `problem: 2`, and `commit` matching your GitHub repo.
2. **0:20 – 0:55 (Advisor & Recommendation Engine)**
   - Open the main Advisor page (`/`).
   - Switch between **College ERP** and **Food Delivery** presets to show how the 24-hour traffic curve updates live.
   - Toggle **OS-level control** and **Data must stay on campus** so evaluators see the recommended Service Model (`IaaS / PaaS / SaaS`) and Deployment Model (`Private / Hybrid / Community / Public`) change live with dynamic reasoning.
3. **0:55 – 1:25 (Monthly Cost Breakdown & Elasticity Simulator)**
   - Scroll to the stacked cost chart & table: point out **Compute**, **Storage (₹2/GB-mo)**, and **Transfer Out (₹5/GB)** shown separately for all options.
   - Point out the Elasticity Simulator KPIs: **Over-provisioning waste %**, **Monthly money saved**, and the amber **SLA breach hours** caused by the **1-hour scale-up delay**. Switch the tab from IaaS VM to **PaaS**.
4. **1:25 – 1:55 (Bonus Features)**
   - Show the **Mixed Plan Optimizer** (`r` reserved base + on-demand peak automatically minimizing cost).
   - Show the **48-Month Break-Even Chart** (CapEx + upkeep crossover point).
   - Click **Export PDF** and flash the generated PDF report.
5. **1:55 – 2:30 (Persistence, Compare, Rules & REST API)**
   - Click **Save & get link**, open `/scenario/{id}`, then open `/compare` and compare two saved scenarios side by side.
   - Briefly show `/how-we-decide` (transparent rules + single-file parameters) and mention zero-cost stack (Vercel Hobby + Neon Postgres Free + GitHub).

---

## 2. 3-Minute Viva Cheat Sheet (How to Explain Every File)

| File | What it does (one line) |
|---|---|
| `src/lib/config.ts` | Single source of truth for Page 1 parameters (`targetUtilisation = 0.7`, `minimumInstances = 1`, `scaleUpDelayHours = 1`) and the full ABES Cloud rate card. |
| `src/lib/calculator.ts` | Pure math engine: `instancesNeededForHour`, `simulateElasticity`, `calculateMixedPlan`, `calculateBreakEven`, `estimateWorkload`, and `validateWorkloadInput`. |
| `src/lib/rules.ts` | Priority-ordered rule definitions (`S1–S3`, `D1–D4`) shared between the recommendation engine and `/how-we-decide`. |
| `src/lib/db.ts` | Stateless Neon Postgres HTTP client (`@neondatabase/serverless`) + idempotent `ensureSchema()`. |
| `src/lib/auth.ts` | Stateless HMAC-SHA256 signed cookies + built-in Node `crypto.scryptSync` password hashing (no external auth DB session needed). |
| `src/app/health/route.ts` | Mandatory `GET /health` returning `{ roll_no, problem: 2, commit }`. |
| `src/app/api/estimate/route.ts` | Validates JSON and returns full cost breakdown + recommendation + elasticity simulation. |
| `src/app/api/scenarios/route.ts` | Saves & lists scenarios in Neon Postgres (`POST` returns shareable `/scenario/{id}`). |

### Most Common Live Change Asked in the Viva
If the evaluator says: *"Change target utilisation from 70% to 80% (or scale-up delay from 1 to 2 hours) and redeploy"*:
1. Open **`src/lib/config.ts`**.
2. Edit `targetUtilisation: 0.8` (or `scaleUpDelayHours: 2`).
3. Commit and push to `main`:
   ```bash
   git add src/lib/config.ts
   git commit -m "Update targetUtilisation to 0.80"
   git push
   ```
4. Wait ~45 seconds for Vercel auto-deploy — `/`, `/how-we-decide`, `POST /api/estimate`, and `/health` (`commit` hash) ALL update automatically!

### How to Answer "How does your app cope with 800 users at once?"
- "Static pages and interactive cost calculations run on Vercel's Edge CDN and in the user's browser — zero backend hit while dragging inputs. Backend API routes are stateless serverless functions on Vercel that scale horizontally without sticky sessions. For Postgres, we use Neon's **HTTP driver** (`@neondatabase/serverless`) so 800 concurrent requests won't exhaust TCP connections. The first bottleneck would be cold-start latency if Neon scaled to zero after 5 min idle; adding PgBouncer pooling and CDN caching for read-only `/scenario/[id]` links would harden it further."
