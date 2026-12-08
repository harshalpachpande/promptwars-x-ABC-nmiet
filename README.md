# CampusGrid — Smart Campus Resource, Timetabling & Sustainability Ecosystem

**Selected Vertical:** Campus Environment (Institutional Automation, Campus Utilities, Student & Academic Operations)

---

## 1. Identified Real-World Problem
Universities and technical campuses routinely lose **25–40% of classroom/lab capacity and HVAC energy** due to fragmented manual scheduling:
1. **Oversized Room Mismatches:** Small seminars (18–25 students) are frequently booked into 110–240 seat lecture halls or auditoriums running full central HVAC and AV rigs.
2. **Timetable Collisions:** Overlapping departmental classes, lab reservations, and student club events cause last-minute room scrambles.
3. **Zero Scenario Visibility:** Facilities and academic planners lack a tool to simulate how exam surges, placement drives, or electricity tariff spikes impact grid draw and room capacity.
4. **Slow Unprioritized Maintenance Queues:** A broken chair in a collaboration pod and a chiller leak or blown projector before a 200-student exam enter the same flat inbox without SLA routing.

---

## 2. Proposed Solution
**CampusGrid** is a full-stack, Vercel-deployable Next.js decision-intelligence platform serving **Operations Directors**, **Academic Schedulers**, and **Student / Club Leads**. It unifies:
- **Constraint-Satisfaction Room & Lab Allocator** with explainable 100-point scoring and conflict-free fallback slot discovery.
- **Automated Energy Consolidation Optimizer** that detects underutilized high-wattage rooms and applies right-sized moves in one click.
- **Interactive Weekly Timetable Grid & Collision Resolver** for viewing, filtering, adding, and resolving schedule overlaps.
- **What-If Campus Load & Tariff Simulator** to stress-test attendance surges, HVAC eco-setbacks, and utility cost/CO₂ impacts.
- **Automated Maintenance & SLA Triage Engine** that classifies issues, cross-checks upcoming room exams/labs, scores urgency (`0–100`), assigns SLAs (`2h–72h`), and routes to specialized campus teams.

---

## 3. Approach & Algorithmic Logic

```mermaid
flowchart LR
  A["Session Request / Schedule"] --> B["Constraint Solver (/api/allocate)"]
  B -->|"Hard checks: capacity, time, equipment, ADA"| C["Weighted 100-pt Scorer"]
  C -->|"45% Capacity Fit + 30% kWh/Seat + 15% Wing Sync + 10% Bldg"| D["Ranked Rooms / Alt Slots"]
  A --> E["Consolidation Engine (/api/optimize)"]
  E -->|"Detect <45% fill or >8 kW waste"| F["Conflict-Free Right-Sizing Moves"]
  G["Incident Report"] --> H["Triage Engine (/api/triage)"]
  H -->|"NLP Keywords + Room Tier + Exam Context"| I["Priority Score + SLA + Team"]
```

### Core Decision Algorithms
1. **Multi-Factor Room Allocation (`src/lib/algorithms/allocator.ts`)**
   - **Hard Constraints:** Zero time-slot overlap, `room.capacity >= expectedAttendees`, required equipment (`GPU Workstations`, `Oscilloscopes`, `4K Projector`, `Audio PA System`, etc.), wheelchair accessibility, and campus hours (`08:00–20:00`).
   - **Soft Objective Score (`0–100`):**
     - **Capacity Fit (45 pts):** Peaks at `70%–96%` seat occupancy; penalizes empty oversized halls.
     - **Energy Efficiency (30 pts):** Rewards lower `kW / attendee`.
     - **Wing Consolidation (15 pts):** Prefers buildings already active in that time window to avoid powering idle HVAC zones.
     - **Preferred Building Bonus (10 pts):** Soft preference alignment.
   - **Fallback Slot Search:** When a slot is saturated, scans `Mon–Fri` (`08:00–19:00`) for the highest-scoring conflict-free alternatives.

2. **Energy Consolidation & What-If Simulation (`src/lib/algorithms/optimizer.ts`)**
   - Flags sessions with `<45%` seat utilization or high base power (`>= 8 kW`) and iteratively simulates conflict-free consolidation into smaller equipment-compatible rooms.
   - Calculates weekly kWh saved, monthly USD savings (`4.33 weeks/month`), and CO₂ reduction using `0.42 kg CO₂ / kWh`.
   - `runCampusSimulation()` stress-tests attendance surges (`-20%` to `+60%`), tariff changes (`$0.08–$0.40/kWh`), occupancy caps (`70%–100%`), and zone HVAC eco-setbacks (`0%–35%`).

3. **Contextual Maintenance Triage (`src/lib/algorithms/triage.ts`)**
   - Matches issue descriptions against domain rules (`Electrical & HVAC`, `IT & AV Systems`, `Lab Safety`, `Facilities`).
   - Combines severity signals (`+36` hazards / `+22` equipment failure), room criticality tier (`+5` to `+15`), logarithmic impacted-student weight (`+2` to `+20`), and **live schedule awareness** (`+18` if an `Exam` or `Placement Drive` is scheduled in that room).
   - Outputs transparent `triageReasons[]`, urgency (`Critical >= 80`, `High >= 60`, `Medium >= 40`, `Low < 40`), and SLA targets (`2h`, `6h`, `24h`, `72h`).

---

## 4. Technology Stack
- **Framework:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling & Icons:** Tailwind CSS v4, Lucide React
- **Validation & Security:** Zod schema validation on all API endpoints, Next.js middleware (`src/middleware.ts`) enforcing per-request cryptographic CSP nonces (`'strict-dynamic'`, `object-src 'none'`), `Content-Type: application/json` (`415`), and sliding-window API rate limiting (`429`), HMAC-SHA256 signed role session tokens (`src/lib/auth-token.ts`, `POST /api/session`) with server-side RBAC enforcement (`401`/`403`), CSV formula-injection neutralization (`src/lib/export-utils.ts`), and strict HTTP security headers
- **Accessibility:** Skip-to-content link, WAI-ARIA `role="tablist"` / `role="tab"` / `role="tabpanel"` keyboard navigation, `role="progressbar"` meters, `aria-valuetext` slider descriptions, `role="alert"` / `aria-live="polite"` notifications, and an accessible hourly load data table
- **Testing:** Vitest with V8 coverage (`94.5%` statements/lines, `97.05%` functions across `25` tests in `4` suites: unit algorithms, API/RBAC/middleware, multi-step E2E workflows, and SSR WCAG/ARIA structural audits)
- **Hosting Target:** Vercel (zero-config serverless deployment; stateless deterministic APIs paired with client `localStorage` persistence and CSV/JSON export)

---

## 5. Working Methodology & Assumptions
### Working Methodology
1. **Stateless Serverless Reliability:** Vercel serverless functions do not share mutable local memory or writable persistent disks across cold starts. CampusGrid solves this cleanly by keeping all optimization, allocation, simulation, and triage APIs **pure, deterministic, and Zod-validated**, while synchronizing edits in `localStorage` with instant **CSV / JSON export** and one-click dataset reset.
2. **Pre-Seeded Realistic Campus Dataset:** Ships with 13 rooms across 4 campus buildings (`Turing Block`, `Newton Science Wing`, `Main Academic Complex`, `Student Innovation Hub`), 19 realistic bookings (including intentional inefficiencies and a Wednesday `TB-201` scheduling collision so evaluators can immediately test one-click conflict resolution and consolidation), and 4 maintenance tickets.

### Key Assumptions
- Campus operating hours run `08:00–20:00`, Monday through Friday.
- Baseline electricity tariff defaults to `$0.14/kWh` (adjustable in the simulator) and emissions factor uses `0.42 kg CO₂/kWh`.
- Room power draw (`basePowerKw`) models combined HVAC zone + lighting + AV/compute load per active session hour.

---

## 6. Local Development & Testing

```bash
npm install
npm run test        # Run Vitest unit & API integration tests
npm run typecheck   # TypeScript strict verification
npm run lint        # ESLint verification
npm run build       # Production build check
npm run dev         # Start local server at http://localhost:3000
```

### API Endpoints
- `GET /api/health` — Service health & dataset metadata
- `POST /api/session` — Issue HMAC-SHA256 signed role session cookie & token
- `GET | POST` `/api/analytics` — Campus utilization, energy waste, hourly load, and consolidation plan
- `POST /api/allocate` — Constraint-satisfaction room ranking and alternative slot finder
- `POST /api/optimize` — Apply selected or all consolidation moves
- `POST /api/simulate` — Run What-If surge, tariff, and HVAC eco-setback simulation
- `POST /api/triage` — Classify, score, and route a maintenance ticket

---

## 7. Deploying to GitHub & Vercel
1. Ensure this repository is pushed as a **public GitHub repository** with a **single `main` branch** (excluding `node_modules` and `.next`, total size is under `1 MB`).
2. Import the GitHub repository in [Vercel](https://vercel.com/new) — framework preset **Next.js** is auto-detected with zero environment variables required.
3. Click **Deploy** to obtain your public production URL.
