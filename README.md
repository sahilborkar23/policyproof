# PolicyProof

**Deterministic expense policy verification with AI-assisted policy drafting.**

PolicyProof helps finance teams turn natural-language expense guidelines into structured, versioned rules and lets employees verify expenses before submitting claims—with deterministic verdicts (**Approved**, **Rejected**, or **Needs finance review**) and zero LLM guessing at decision time.

- **Production App:** [https://policyproof-ivory.vercel.app](https://policyproof-ivory.vercel.app)
- **Production MCP Endpoint:** `https://policyproof-ivory.vercel.app/api/mcp`
- **Repository:** [https://github.com/sahilborkar23/policyproof](https://github.com/sahilborkar23/policyproof)

---

## 1. Project Overview

### What PolicyProof Does
Expense policies are usually buried in PDFs or wikis, leading to rejected claims and manual back-and-forth for finance teams. PolicyProof separates **AI-assisted drafting** from **deterministic enforcement**:

- **AI drafts policies** into a strict Zod schema through a Model Context Protocol (MCP) server (`create_policy`).
- **Finance teams review, test, and publish** immutable versioned policy snapshots in a protected console.
- **Employees check expenses** with zero login required and receive an instant verdict backed by a 4-gate rule trace.

### Intended Users & Main Features
- **Finance Teams (`/finance`, `/finance/[id]`):**
  - Protected session login using an HMAC-SHA256 signed `HttpOnly` cookie.
  - Create and edit structured expense policies (category spending caps, receipt thresholds, and manual-review clauses).
  - Run a deterministic boundary test suite before publishing.
  - Publish versioned snapshots isolated from future draft edits.
- **Employees (`/check`, `/check/[id]`):**
  - No login required; accesses only published policies.
  - Instant evaluation against published category rules, currency checks, receipt thresholds, and manual-review clauses.
  - Clear decision outcomes (`Approved`, `Rejected`, `Needs finance review`) with exact rule explanations.
- **AI Assistants (`/api/mcp`):**
  - Streamable HTTP MCP server authenticated via Bearer token.
  - Exposes `create_policy` so clients such as Claude can draft structured policies, run boundary tests, and return Finance review links.

### Technology Stack
- **Framework:** Next.js 16 (App Router), React 19, TypeScript 5
- **Styling & Motion:** Tailwind CSS 4, Framer Motion, Lucide React
- **Validation:** Zod v4
- **Database:** Supabase (PostgreSQL) via `@supabase/supabase-js`
- **MCP Server:** `@modelcontextprotocol/server` and `mcp-handler` (Streamable HTTP)
- **Deployment:** Vercel

---

## 2. Architecture & Workflow

```
Claude (MCP Client)
   │  Streamable HTTP + Bearer Auth
   ▼
/api/mcp  ──► Zod Validation ──► Deterministic Test Runner ──► Supabase (Draft Policy)
                                                                      │
Finance Console (/finance, /finance/[id])                             │
   └─► Review rules & clauses ─► Run boundary tests ─► Publish v1 ────┤
                                                                      ▼
Employee Claim Checker (/check, /check/[id]) ◄── Published Snapshot Only
   └─► Deterministic 4-Gate Engine (Clauses → Currency → Cap → Receipt)
       └─► APPROVED | REJECTED | NEEDS_FINANCE_REVIEW
```

### Core Components
- **Next.js Frontend & API Routes (`app/`):** Hosts the public landing page (`/`), employee claim checker (`/check`, `/check/[id]`), finance console (`/finance`, `/finance/[id]`), and server-side API routes (`app/api/**`).
- **Supabase Persistence (`lib/supabase-admin.ts`, `lib/policy-store.ts`):** Stores policy drafts, immutable published snapshots, and claim check submissions using server-side Supabase credentials (never exposed to the browser).
- **Deterministic Rule Engine (`lib/rule-engine.ts`):** Pure TypeScript evaluation with zero AI calls at decision time. Evaluates claims in a fixed order:
  1. **Manual-review clauses** (keyword matches route to `NEEDS_FINANCE_REVIEW`)
  2. **Currency match** (foreign currency routes to `NEEDS_FINANCE_REVIEW`)
  3. **Category coverage & spending cap** (uncovered category routes to `NEEDS_FINANCE_REVIEW`; amount strictly above `maxAmount` is `REJECTED`)
  4. **Receipt threshold** (missing receipt when required is `REJECTED`; otherwise `APPROVED`)
- **Finance Authentication (`lib/finance-auth.ts`):** Verifies the finance admin password using timing-safe comparison and issues a 24-hour signed `HttpOnly` cookie (`SameSite=Lax`, `Secure` in production).
- **MCP Server (`app/api/mcp/route.ts`, `lib/mcp-server.ts`, `lib/mcp-auth.ts`):** Streamable HTTP endpoint enforcing Bearer token authentication and `Origin` header validation, exposing `create_policy`.

---

## 3. Local Setup

### Prerequisites
- **Node.js** 20 or later and **npm**
- A **Supabase** project with the PolicyProof tables configured

### Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/sahilborkar23/policyproof.git
   cd policyproof
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your local values:
   ```bash
   cp .env.example .env.local
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available `package.json` Scripts
- `npm run dev` — Start the Next.js development server.
- `npm run build` — Build the Next.js production bundle.
- `npm run start` — Start the production server after building.
- `npm run lint` — Run ESLint across the codebase.
- `npm run test:engine` — Run deterministic rule engine unit tests (in-memory, read-only).
- `npm run test:mcp` — Run end-to-end MCP server integration tests against a running server.

---

## 4. Environment Variables

Configure these in `.env.local` for local development and in Vercel (**Settings → Environment Variables**) for Preview/Production. Never commit `.env.local` or share secret values.

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL` | Required | Your Supabase project URL (`https://<project-ref>.supabase.co`). |
| `SUPABASE_SECRET_KEY` | Required | Server-side Supabase secret key used only in API routes and server code. |
| `FINANCE_ADMIN_PASSWORD` | Required | Password used to sign in to the Finance Console (`/finance`). |
| `FINANCE_SESSION_SECRET` | Required | Secret (at least 16 characters; 32+ recommended) used to sign Finance session cookies. |
| `MCP_API_KEY` | Required | Bearer token required in the `Authorization` header for `/api/mcp`. |
| `NEXT_PUBLIC_APP_URL` | Optional | Canonical app URL (e.g. `https://policyproof-ivory.vercel.app`) used in MCP response links and origin checks. Auto-detected from proxy headers if omitted. |
| `MCP_ALLOWED_ORIGINS` | Optional | Comma-separated extra browser `Origin` headers allowed to call `/api/mcp` (not required for server-to-server clients such as Claude connectors). |

---

## 5. Claude MCP Setup

PolicyProof exposes a production Streamable HTTP MCP server that connects directly to Claude using static Bearer authentication.

- **Connector URL:** `https://policyproof-ivory.vercel.app/api/mcp`
- **Transport:** Streamable HTTP
- **Authentication:** Bearer token (`Authorization: Bearer <MCP_API_KEY>`)
- **Exposed Tool:** `create_policy` (*Create Expense Policy Draft*)

### Option A — Claude.ai / Claude Desktop (Custom Connector)
1. Open Claude → **Settings → Connectors** → click **Add custom connector**.
2. Set **Name** to `PolicyProof`.
3. Set **Remote MCP server URL** to `https://policyproof-ivory.vercel.app/api/mcp`.
4. Under **Authentication**, choose **Request headers / Static credential** and enter:
   - **Header:** `Authorization`
   - **Value:** `Bearer <your MCP_API_KEY>` *(enter directly in Claude's secure input field; never paste into chat or git)*.
5. Save and connect. In a new Claude chat, enable the **PolicyProof** connector and ask Claude to list its available PolicyProof tools to confirm `create_policy` is discovered.

### Option B — Claude Code CLI
```bash
claude mcp add --transport http policyproof https://policyproof-ivory.vercel.app/api/mcp --header "Authorization: Bearer <YOUR_MCP_API_KEY>"
```
Verify the connection with `claude mcp list` or `/mcp` inside a session.

---

## 6. Five-Minute Demo Walkthrough

1. **Open the production app (`0:00–0:45`):**
   - Visit [https://policyproof-ivory.vercel.app](https://policyproof-ivory.vercel.app).
   - Click through the 3 interactive hero pipeline scenarios (`Meals · $24.50`, `Over cap · $92.00`, `Client wine · $64.00`) to show how the deterministic 4-gate rule engine works.
2. **Draft a policy with Claude via MCP (`0:45–1:45`):**
   - In Claude (with the PolicyProof connector enabled), ask:
     *"Create a USD Meals expense policy for PolicyProof Demo with a $75 spending limit, receipt required above $25, manual finance review for alcohol or wine, and boundary test claims."*
   - Show Claude invoking `create_policy` and returning a draft policy with passing boundary tests and a Finance Console link. Note that employees cannot see the policy while it is a draft.
3. **Review, test, and publish in Finance Console (`1:45–2:45`):**
   - Open [https://policyproof-ivory.vercel.app/finance](https://policyproof-ivory.vercel.app/finance) and sign in with the Finance admin password.
   - Open the newly created policy (or click **+ New policy** to create one manually, adding category rules, manual-review clauses, and boundary test claims).
   - Inspect **Category rules** (`Meals`, `$75` cap, receipt above `$25`) and **Unsupported clauses** (`Alcohol & Wine`).
   - Click **Run tests** to confirm all boundary tests pass deterministically (`100%`), then click **Publish → Publish policy**.
4. **Verify employee claim outcomes (`2:45–4:30`):**
   - Open the published policy in the Employee Claim Checker (`/check` or `/check/<policy-id>`).
   - Run three live claims against the published policy:
     - **Approved:** `Meals`, `$20`, `USD`, Receipt attached → **Approved** (within `$75` cap).
     - **Rejected:** `Meals`, `$90`, `USD`, Receipt attached → **Rejected** (exceeds `$75` cap).
     - **Needs finance review:** `Meals`, `$40`, `USD`, Receipt attached, description `"Client dinner with wine"` → **Needs finance review** (flagged by alcohol/wine clause).
5. **Confirm persistence (`4:30–5:00`):**
   - Refresh the browser tab to verify the published policy remains persisted in Supabase and available to employees without logging in.

---

## 7. Testing & Verification

### Read-Only Local Checks (Safe Anytime — No Database Writes)
These commands run locally without modifying Supabase records:
```bash
npm run lint
npx tsc --noEmit
npm run build
npm run test:engine
```
- `npm run test:engine` executes `scripts/test-rule-engine.ts` (9 deterministic boundary tests covering exact receipt/cap boundaries, always/never receipt rules, manual-review clauses, uncovered categories, and foreign currencies) completely in memory.

### Integration Tests (Write Test Records to Configured Supabase)
The following integration scripts test live HTTP routes against a running server (`http://localhost:3000` by default) and **create/publish test policies in the Supabase database configured in `.env.local`**:
```bash
npm run test:mcp
node --import tsx scripts/test-public-check.ts
node --import tsx scripts/test-finance-flow.ts
```
- Only run these when you intentionally want to exercise live API + Supabase writes (and prefer a dedicated dev/staging Supabase project if you do not want test rows in production).

---

## 8. Deployment

PolicyProof is deployed on **Vercel** directly from the `main` branch of `sahilborkar23/policyproof`:

- **Production URL:** [https://policyproof-ivory.vercel.app](https://policyproof-ivory.vercel.app)
- **Framework Preset:** Next.js (default build command `next build`, root directory `./`)
- **Production Branch:** `main`
- **Environment Variables:** Configure the 5 required variables (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `FINANCE_ADMIN_PASSWORD`, `FINANCE_SESSION_SECRET`, `MCP_API_KEY`) plus `NEXT_PUBLIC_APP_URL` in Vercel **Project Settings → Environment Variables** for Production (and Preview as appropriate).
- **Redeployment:** Any push to `main` triggers a new Production deployment; after updating environment variables in Vercel, trigger a **Redeploy** so the new configuration takes effect.

---

## 9. Serverpod Cloud Deployment (CodeStorm by IGDTUW)

The `codestorm-serverpod` branch includes a full Dart/Serverpod 4.2 port of PolicyProof in `policyproof_cloud/`, deployed on **Serverpod Cloud** (project ID `policyproof-codestorm`, configured in `scloud.yaml`) with its own managed PostgreSQL database — completely isolated from the production Vercel app and Supabase database.

- **Backend Runtime:** Dart 3.13 + Serverpod 4.2.0 (`policyproof_cloud/policyproof_cloud_server/`)
- **Database:** Serverpod Cloud managed PostgreSQL (`pp_policies`, `pp_claim_checks`, `pp_sessions`)
- **Frontend:** Dark-navy Single-Page App (`web/app/index.html`) served directly via Serverpod `SpaRoute`

### What Runs on Serverpod Cloud
- **Deterministic 4-Gate Rule Engine (`lib/src/rule_engine/policy_rule_engine.dart`):** Full Dart port of PolicyProof's zero-AI evaluator (Manual-review clauses → Currency → Category & cap → Receipt threshold) plus boundary test runner.
- **PostgreSQL Persistence (`lib/src/store/policy_store.dart`):** Stores policy drafts, immutable versioned published snapshots, Finance sessions, and persisted employee claim checks.
- **REST API Routes (`lib/src/web/routes/policyproof_api_routes.dart`):**
  - `GET /api/health` — Live Serverpod + PostgreSQL health check
  - `POST /api/evaluate` — Stateless deterministic claim evaluator
  - `GET/POST/DELETE /api/finance/auth` — Protected Finance Console session auth
  - `GET/POST /api/finance/policies`, `GET/PUT/DELETE /api/finance/policies/:id`, `POST /api/finance/policies/:id/test`, `POST /api/finance/policies/:id/publish`
  - `GET /api/public/policies`, `GET /api/public/policies/:id`, `POST /api/public/policies/:id/check`

### Local Verification & Redeploy (No Secrets Committed)
```bash
cd policyproof_cloud/policyproof_cloud_server
dart analyze
dart test test/rule_engine_test.dart
serverpod cloud deploy
```
Configure any custom Finance password via `serverpod cloud password set financeAdminPassword "<your-secret>"` (never commit `config/passwords.yaml`).
