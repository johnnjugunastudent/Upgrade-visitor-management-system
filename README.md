# Visitor Management System (VMS)

A full-featured **Visitor Management System** inspired by Envoy Visitors — replacing paper sign-in sheets with a digital, tablet-based check-in kiosk paired with an admin dashboard, host notifications, and third-party integrations.

> **Multi-tenant by design** — supports multiple companies/organizations sharing the same deployment.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Architecture Decisions](#architecture-decisions)
4. [Core Features](#core-features)
5. [User Roles](#user-roles)
6. [Tech Stack](#tech-stack)
7. [Project Structure](#project-structure)
8. [Quick Start](#quick-start)
9. [Roadmap](#roadmap)
10. [Contributing](#contributing)

---

## Overview

The VMS replaces a front-desk sign-in sheet with a digital, tablet-based check-in kiosk, paired with an admin dashboard and host notification system. It supports:

- **Multi-location companies** — each location has its own branding, screening questions, and working hours
- **Department-based routing** — visitors select the department they're visiting; the system automatically notifies all hosts in that department
- **Legal document signing** — NDAs and waivers signed electronically before entry
- **Badge printing** — QR-coded visitor badges with photo, host/department, company, visit date, and expiry time
- **Delivery tracking** — log incoming packages with recipient notification
- **Third-party integrations** — Slack, Teams, Google Calendar, and a public API

---

## Architecture

```
+-- Kiosk UI (React/Vite) ────── +-- Admin/Host UI (React/Vite)
|   Touch-optimized              |   Dashboard | Reports
|   Auto-reset / Offline-queue   |   Settings | Integrations
|   i18n / Device-token auth     |
+───────────────┬────────────────+───────────────┬────────────────+
                │                                │
+───────────────┴────────────────────────────────┴────────────────+
│                    API Gateway (Express)                        │
│  JWT Auth | Device-token auth | RBAC | Rate-limit              │
│  Audit-log | Webhooks | Tenancy isolation (row-level FK)       │
+───────┬─────────────┬──────────────┬───────────────────────────+
        │             │              │
+───────┴──────┐ +────┴────┐ +──────┴───────┐
│  PostgreSQL  │ │  Redis   │ │  S3/MinIO   │
│  (Prisma)    │ │ (Queue)  │ │ (Photos,    │
│  Soft-delete │ │ (Cache)  │ │  Docs, NDA) │
└──────────────┘ └─────────┘ └──────────────┘
```

### Infrastructure Services

| Service | Purpose |
|---------|---------|
| **Docker Compose** | Containerizes all services for consistent local development and production deployment. Runs PostgreSQL (database), Redis (job queue + pub/sub), and MinIO (S3-compatible file storage) as managed containers. The backend API can also run in a container for full-stack deployment. |
| **Redis** | Serves three roles: (1) **BullMQ job queue** backend for async background tasks — data retention cron, heartbeat monitoring, reminder emails, badge expiry enforcement. (2) **Socket.IO adapter** for real-time event broadcasting across multiple server instances — visitor check-in alerts to hosts, kiosk state sync, host acknowledgement. (3) **General cache** — rate-limit counters, session data, frequent DB lookup results, kiosk device last-seen timestamps. |
| **MinIO** | S3-compatible object storage for file uploads. Stores visitor photos (badge headshots, package labels), signed NDA documents, badge templates, and exported reports. Supports lifecycle policies for automatic data retention enforcement — objects auto-expire when the associated visitor PII retention period elapses. |

---

## Architecture Decisions

Design choices that address security, compliance, and operational concerns. These are **non-negotiable invariants** — every implementation phase must respect them.

---

### 1. Kiosk Device Authentication

**Problem:** `POST /api/visits/checkin` is currently a public endpoint. Anyone who discovers the URL can forge check-in records remotely.

**Decision:** Every kiosk device is issued a **device token** (a bearer API key) at provisioning time. The kiosk signs every check-in, check-out, and delivery request with this token via the `X-Kiosk-Token` header. The backend validates the token against a `Device` table (linked to a Location) before processing write operations.

- Tokens are generated server-side (`crypto.randomBytes(32).toString('hex')`), stored as a bcrypt hash, and returned only once at provisioning
- The `Device` model records: `id`, `label`, `locationId`, `tokenHash`, `lastSeenAt`, `isActive`, `firmwareVersion`
- A revoked token still blocks writes even if the device is physically stolen
- Read endpoints (visitor log, evacuation list) still require staff JWT auth — devices cannot read PII
- Falls back to staff JWT for manual check-in at the front desk (receptionist console)

**Schema addition:**
```
model Device {
  id              String   @id @default(uuid())
  label           String   // e.g. "Lobby iPad #3"
  locationId      String
  tokenHash       String
  lastSeenAt      DateTime?
  isActive        Boolean  @default(true)
  firmwareVersion String?
  createdAt       DateTime @default(now())
}
```

---

### 2. E-Signature Legal Validity

**Problem:** "NDA signing = signature pad + PDF" is insufficient for a document that needs to hold up under the ESIGN Act (U.S.) or eIDAS (EU).

**Decision:** Every signed document captures a **signature event record** that stores the minimum required fields for legal defensibility:

- **Timestamp** (NTP-synced server time, not client clock)
- **IP address** of the signing device (kiosk)
- **User agent string**
- **SHA-256 hash of the final PDF content** (to prove the document wasn't altered after signing)
- **Signature method** (e.g., "draw pad", "typed name", "click-to-accept")
- **Consent statement text** shown to the signer (e.g., "I agree that this electronic signature is legally binding")
- All fields are stored in an **immutable `SignatureEvent` model** — never overwritten, only appended

The signed PDF is stored in S3 with the hash and event ID embedded in its metadata. The event record alone (without the PDF) is sufficient to prove that *someone* signed *something* at a given time — the PDF is evidence, not the record itself.

**Schema addition:**
```
model SignatureEvent {
  id               String   @id @default(uuid())
  visitId          String
  documentId       String
  consentStatement String
  ipAddress        String
  userAgent        String?
  documentHash     String   // SHA-256 of final PDF
  signatureMethod  String   // "draw_pad" | "typed_name" | "click_to_accept"
  signedAt         DateTime @default(now())
}
```

---

### 3. Observability & Monitoring

**Problem:** A kiosk fleet runs unattended in lobbies. A basic `/api/health` endpoint won't alert anyone when a kiosk goes offline or the API degrades.

**Decision:** Three layers of observability:

| Layer | Tool / Approach | What it catches |
|-------|----------------|-----------------|
| **Error tracking** | Sentry (or Glitchtip for self-hosted) | Unhandled exceptions, API 5xx, frontend crashes |
| **Structured logging** | Pino to stdout in JSON format; production pipeline ships logs to a destination (e.g., Axiom, Datadog, or ELK) via a log shipper | Debugging, audit trail, performance traces |
| **Kiosk heartbeats** | Each kiosk sends a `POST /api/kiosks/:id/heartbeat` every 60 seconds. A BullMQ recurring job checks for devices that haven't checked in within the threshold (configurable, default 5 minutes) and fires an alert (email + Slack/Teams) | Offline kiosks, network drops, power loss |

**Health endpoint expansion:**
```json
GET /api/health
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": 123456,
  "db": "connected",
  "redis": "connected",
  "s3": "reachable",
  "lastKioskHeartbeat": "2026-07-26T10:00:00Z"
}
```

---

### 4. Data Retention & Privacy

**Problem:** "Auto-purge after N days" is vague. No default policy is defined, which makes schema decisions (soft-delete vs hard-delete, cascading to S3 files, orphaned records) impossible to finalize.

**Decision:**

| Data category | Retention period | Deletion strategy | Rationale |
|--------------|-----------------|-------------------|-----------|
| Visitor PII (name, email, phone, photo) | 90 days after last visit | Hard-delete from DB + S3. Document hash and audit log entries are retained (anonymized) | GDPR / CCPA right-to-erasure compliance |
| Signed documents (NDAs) | 3 years after signing | Soft-delete (isArchived flag). S3 files retained. Audit log kept permanently | Statute of limitations / legal hold requirements |
| Audit logs | 7 years | Hard-delete only after 7 years. Never soft-delete | Compliance / litigation readiness |
| Watchlist entries | Indefinite (until manually removed) | No auto-deletion | Security requirement |
| Kiosk heartbeats / raw logs | 30 days | Hard-delete | Operational, not compliance |

**Implementation:** A daily BullMQ cron job (`data-retention-worker`) performs the deletions in batches to avoid long-running transactions. The job is idempotent and logs each batch. For S3 files, deletion uses S3 lifecycle policies as a second layer of defense — even if the DB delete runs first, S3 objects auto-expire.

**Schema implications:** Soft-delete is used only for signed documents (`isArchived` boolean). Everything else is hard-deleted. The audit log connects to a `deletedVisitorId` String field (not a FK) so the log survives the visitor record deletion.

---

### 5. Photo Capture & Badge Integration

**Problem:** Badges include a photo, but photo capture is marked "optional." If no photo is taken, the badge either shows a placeholder (acceptable) or the flow breaks (unacceptable).

**Decision:** Photo is **optional at check-in time** but **required for badge printing**. The flow:

1. Visitor checks in → photo is attempted (camera screen with skip button)
2. If photo captured → stored, badge generates with photo
3. If photo skipped → visit proceeds, but badge prints with a **silhouette placeholder** and the text "No photo on file"
4. The front desk can add a photo later via `PUT /api/visits/:id/photo`
5. The badge print endpoint returns a `photoStatus` field: `"captured" | "placeholder" | "added_later"`
6. The kiosk idle-timeout resets the camera to protect privacy — the buffer is cleared on timeout

**Photo required for:** Badge print, host notification email (shows placeholder if missing — the email says "no photo available" instead of omitting the section entirely).

---

### 6. Multi-Tenancy Isolation

**Problem:** If tenancy is enforced only through developer discipline ("remember to filter by organizationId"), data leaks are inevitable — a buggy join or missing `WHERE` clause returns rows from other tenants.

**Decision: Row-level `organizationId` foreign keys on every tenant-scoped table.** Not separate schemas per org.

**Rationale:**
- Separate schemas per org would require dynamic `PrismaClient` instances or raw SQL — both fragile and hard to audit
- A single schema with `organizationId` on every row allows a **middleware-based enforcement layer**: a Prisma middleware hook that automatically appends `organizationId = currentUser.orgId` to every query (unless the query is explicitly marked "admin/cross-tenant")
- This is the same pattern used by Prisma Pulse / ZenStack for row-level security

**Rules:**
- Every model that holds tenant data has an `organizationId` field and an index on it
- The Prisma middleware (or a query wrapper) checks: if `req.user.organizationId` exists and the query targets a tenant-scoped model, inject the filter automatically
- Cross-tenant queries require an explicit `bypassTenancy: true` flag in the request context, which is only available to `ADMIN` role users
- The `Organization` and `User` tables themselves are not tenant-scoped (users authenticate into an org)

**Scope of `bypassTenancy`:** `bypassTenancy` exists **only** for cross-tenant *reads* and *reporting* (admin analytics, cross-org audits). It **never** applies to write paths — most importantly, **manual check-in / check-out is always scoped to the acting user's own `organizationId`**. An Admin cannot check a visitor in or out at a location belonging to a different organization, even when `bypassTenancy` is available on other queries. Check-in/out writes are org-scoped, full stop — do not conflate the two mechanisms.

**Example middleware behavior:**
```typescript
// Without bypass — auto-injects organizationId
prisma.visit.findMany({ where: { locationId } })
// → actual query: WHERE locationId = ? AND organizationId = 'current-org-id'

// With bypass — admin can see across orgs
prisma.visit.findMany({ where: { locationId }, bypassTenancy: true })
// → actual query: WHERE locationId = ?
```

---

## Core Features

### 1. Visitor Check-In (Kiosk)
- Touch-friendly welcome screen with company branding
- Visitor enters: name, email, company, phone, purpose
- **Department selection** — visitor picks a department (e.g., HR, IT, Finance) from a searchable dropdown. After selecting a department, they can optionally narrow to a specific host within it.
- **Notification routing** — if a specific host is selected, only that host gets notified. If only a department is selected, ALL hosts in that department get notified. If no hosts are assigned, front desk is notified.
- Badge shows the specific host's name if one was selected, or "[Department] dept." if not.
- Optional photo capture — if skipped, badge shows placeholder silhouette
- Auto-match pre-registered visits by email
- Custom screening questions per location
- NDA / legal document e-signature flow (captures IP, timestamp, document hash for legal validity)
- Printed or digital badge (QR code, name, department, host (if selected), expiry, photo or placeholder)
- Multi-language support
- Idle timeout auto-reset with camera buffer clear
- Offline queue with sync
- **Device-token authenticated** — only registered kiosks can write visits

### 9. Badge Layout

The badge is a printable card (~2.5" × 3.5" / ~64 mm × 89 mm) designed for both on-screen preview and print-on-demand. Below is the exact layout specification.

```
┌──────────────────────────────┐
│   ACME CORP — HQ             │  ← Org + location (12px, small caps, muted gray)
│                              │
│         ┌──────┐             │
│         │  🧑  │             │  ← Photo circle, 72px ø, gray border
│         └──────┘             │      Silhouette placeholder if no photo
│                              │
│       Bob Smith              │  ← Full name, bold, 16px (largest text)
│       Acme Vendors Inc.      │  ← Company name, 13px, regular weight
│       Visitor                │  ← Role label, 13px, muted gray
│                              │
│ ─────────────────────────── │  ← Thin hairline rule
│                              │
│  Visiting     Alice Johnson  │  ← Host name (or "Human Resources dept.")
│  Date         26 Jul 2026    │  ← Visit date
│  Expires      26 Jul 2026    │  ← Expiration time (badge void after)
│                              │
│          ┌────────┐          │
│          │  ████  │          │  ← QR code, 64px square
│          │  ████  │          │      Encodes visit ID for turnstile scan
│          └────────┘          │
└──────────────────────────────┘
```

#### Layout Rules

| Element | Placement | Style |
|---------|-----------|-------|
| **Header band** | Top, centered | Org + location name, 12px, small caps, muted gray (#6b7280) |
| **Photo circle** | Centered below header | 72px diameter, circular clip, 1px solid gray (#d1d5db) border. Shows captured photo or generic silhouette icon on neutral background (#f3f4f6) |
| **Name block** | Centered below photo | Line 1: full name, bold, 16px (#111827). Line 2: company name, 13px, regular (#374151). Line 3: "Visitor" label, 13px, muted gray (#6b7280). Spacing between lines ~4px. Company line omitted if no company recorded. |
| **Divider** | Between name block & detail rows | Single thin hairline rule, 1px, gray (#e5e7eb), spanning ~80% card width, centered |
| **Detail rows** | Below divider, 3 rows | Label/value pairs: left-aligned label (bold, 13px, #6b7280) with right-aligned value (regular, 13px, #111827). ~20px padding from each edge. Row height ~22px. |
| **QR block** | Bottom, centered | 64px × 64px square tile. QR encodes the visit ID (UUID) for scanning at building entry/turnstile. White background with dark module color. |

#### Card Styling

- **Dimensions:** ~2.5" × 3.5" (standard ID-1 / credit card ratio) for print; proportional on-screen
- **Corner radius:** ~12px
- **Background:** White (#ffffff)
- **Padding:** ~20px on all edges
- **Borders:** One hairline divider only — no other internal borders. Optional subtle card shadow (`0 2px 4px rgba(0,0,0,0.1)`) for on-screen preview.
- **Typography:** System sans-serif stack. No italics anywhere — bold for emphasis only.

#### Badge States

| State | Photo area | Name block | Detail rows | QR |
|-------|-----------|------------|-------------|----|
| Photo captured | Shows visitor photo | Normal | All populated | Active |
| Photo placeholder | Silhouette icon + "No photo" tooltip | Normal | All populated | Active |
| Photo added later | Shows visitor photo (retroactive) | Normal | All populated | Active |
| No host selected | N/A | Shows department name as Visiting value | Visiting row shows "[Department] dept." | Active |
| Expired badge | Normal (or placeholder) | Normal | Expires row shows expired time + slight red tint | QR may be voided |

#### Fields Decided

- **Company name** → Appears as line 2 of the name block, between the visitor's full name and the "Visitor" label. Omits the line entirely if no company is stored.
- **Visit date** → Shown as a separate detail row ("Date") for reference. Common uses: check the badge was issued correctly, match against door logs.
- **Expiry** → Shown as a separate detail row ("Expires") — the badge is void after this time. This is the security gate's cutoff.

Both dates are kept separate because visitors may be pre-registered (date set in the future) and the expiry may differ (e.g., a 1-day badge expires at 5 PM even if the visit started at 9 AM).

### 2. Host Notifications
- Real-time alert (in-app + email + optional Slack/Teams + SMS)
- "Visitor waiting" reminders if not acknowledged within X minutes
- Host can message location/status back to front desk
- Email shows visitor photo or "no photo available" placeholder, never omits the section

### 3. Pre-Registration / Invites
- Employees invite visitors ahead of time
- **Two invite targeting modes:**
  - **Specific host (`hostId`)** — the invite is assigned to one person. Only that host is notified when the visitor checks in.
  - **Department (`departmentId`)** — the invite is open to anyone in the department. The first host to acknowledge / greet the visitor **claims** the invite, converting it from department-scoped to host-scoped. Subsequent notifications stop for other hosts in that department.
- **Pre-check-in link:** The confirmation email includes a unique link (e.g., `https://kiosk/checkin?token=<inviteToken>`). Opening it on the kiosk pre-fills the visitor's details and skips the name/company/email step. The link expires after the scheduled visit time passes.
- **Auto-match by email:** When a visitor checks in at the kiosk and enters their email, the system looks up any pending invites for that email + location. If found, the visit auto-associates with the invite's host/department and pre-fills the check-in form — the visitor only needs to confirm or update details.
- **Recurring visitor decision:** A single `Invite` row stores a `repeatRule` field (JSON with `{ "frequency": "weekly" | "monthly", "interval": number, "endDate": string }` or `null` for one-time). A BullMQ cron job checks recurring invites daily and auto-creates child `Visit` records for the current date if conditions match. This avoids proliferating rows for each occurrence.
- Auto-sends confirmation email with instructions, parking info, maps
- Recurring visitor support (contractors, weekly visitors)

### 4. Visitor Log & Checkout
- Full searchable/filterable log per location
- Manual or automatic checkout (end-of-day via BullMQ cron)
- Emergency evacuation list — "who's in the building now"

### 5. Watchlist & Security
- Admin-managed blocked names/emails
- Silent alert to security on match (notify, don't block — let security decide)
- Configurable approval workflows

### 6. Deliveries
- Log incoming packages (carrier, recipient, photo)
- Auto-notify recipient
- Pickup confirmation (signature or tap-to-confirm)

### 7. Admin Dashboard
- Multi-location management with branding per location
- User/role management
- Visitor policy configuration
- Analytics: visits over time, top hosts, busy times
- Exportable reports (CSV/PDF)

### 8. Integrations
- Slack / Microsoft Teams notifications
- Google Calendar / Outlook sync for expected visitors
- Access control system stub (badge/turnstile API)
- Public API + webhooks

### 10. Front Desk (Receptionist) Dashboard

Users with the `FRONT_DESK` role land on a purpose-built receptionist view, not the full admin dashboard. Analytics/reporting, integrations, org/location/department management, user management, and billing stay Admin-only.

- **Live visitor board (primary/default screen)** — Expected / Checked-in / Overdue sections or a filterable list. Each row shows visitor name, host or department, purpose, check-in time, and status. Updates in real time (Socket.IO events in production; interval polling in mock mode) — no manual refresh needed.
- **Manual check-in / check-out** — walk-in check-in form mirroring the kiosk department→host routing (Core Features §1); one-click check-out directly on each checked-in row (wraps `POST /api/visits/:id/checkout`, §6.8 in INSTRUCTIONS.md).
- **Pending approvals queue** — read-only visibility so front desk can tell a waiting visitor what's happening (approvals stay with admins).
- **Watchlist alerts** — staff-facing silent alert (Architecture Decision — Watchlist & Security); never blocks the visitor's own kiosk flow ("notify, don't block").
- **Deliveries** — log a package (carrier, recipient, photo) and confirm pending pickups.
- **Add/replace visitor photo** — wraps `PUT /api/visits/:id/photo` for visitors who skipped the photo step at the kiosk.
- **Evacuation list** — read access granted to `FRONT_DESK` (see INSTRUCTIONS §6.9).

**Audit tagging:** every check-in / check-out audit entry records `performedByRole` — `ADMIN` | `FRONT_DESK` | `DEVICE` | `HOST` | `SYSTEM` — so a security review can filter specifically for "Admin override" actions, a meaningfully different signal than a normal Front Desk or kiosk check-in.

---

## User Roles

| Role | Permissions |
|------|-------------|
| **Visitor** | Check-in at kiosk, no login required |
| **Host / Employee** | Gets notified, can pre-register guests |
| **Department Manager** | Manages a department's hosts, receives escalation alerts when no host acknowledges a visitor within the reminder window, configures department-level screening rules |
| **Front Desk / Receptionist** | Role-scoped **Front Desk dashboard** — live visitor board (expected / checked-in / overdue, real-time updates), one-click check-out on every checked-in row, manual walk-in check-in with department→host routing, pending-approvals visibility, watchlist alerts, deliveries (log package with photo, confirm pickup), add photo post-check-in, emergency evacuation list. Check-in/out audit entries tagged `FRONT_DESK` |
| **Admin** | Configure locations, users, security, integrations, analytics. Cross-tenant queries (with bypass flag). Manual check-in/out — org-scoped only and audit-tagged as `ADMIN` override |
| **Security Officer** | View visitor logs, watchlist flags, evacuation lists |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React (Vite), TypeScript, Tailwind CSS, Shadcn/ui |
| **Kiosk UI** | Separate React route tree, touch-optimized |
| **Backend** | Node.js / Express, TypeScript |
| **Database** | PostgreSQL via Prisma ORM |
| **Auth** | JWT-based (staff), Device-token (kiosk), SSO-ready |
| **File Storage** | S3-compatible (MinIO / AWS S3) with lifecycle policies |
| **Real-time** | Socket.IO for live host alerts & kiosk state |
| **Background Jobs** | BullMQ + Redis — job queue for async tasks (retention cron, heartbeat monitoring, email/SMS dispatch, reminders, badge expiry) |
| **Email** | Provider-agnostic (Nodemailer / SendGrid / Postmark) |
| **SMS** | Provider-agnostic (Twilio stub) |
| **PDF** | pdf-lib (NDAs, badges) |
| **Error Tracking** | Sentry (or Glitchtip for self-hosted) |
| **Container** | Docker Compose — orchestrates local dev services (PostgreSQL, Redis, MinIO) and production deployment |

---

## Project Structure

```
vms/
│
+-- backend/                     # Express + TypeScript API
│   +-- src/
│   │   +-- controllers/        # Route handlers
│   │   +-- services/           # Business logic
│   │   +-- middleware/         # Auth, tenancy isolation, validation, error handling
│   │   +-- routes/             # Express route definitions
│   │   +-- utils/              # Prisma client, JWT helpers
│   │   +-- types/              # Shared TS types
│   │   +-- config/             # Logger, env config
│   │   +-- workers/            # BullMQ workers (retention, heartbeats)
│   │   +-- app.ts              # Express app setup
│   │   +-- server.ts           # Entry point
│   +-- prisma/
│   │   +-- schema.prisma       # Full database schema
│   │   +-- seed.ts             # Sample data seeder
│   +-- tests/
│   +-- package.json
│   +-- tsconfig.json
│
+-- frontend/                    # Frontend apps (React/Vite)
│   +-- kiosk/                   # Touch-optimized kiosk frontend (Phase 2+)
│   │   +-- src/
│   │   │   +-- components/
│   │   │   +-- pages/
│   │   │   +-- hooks/
│   │   │   +-- lib/            # Device-token storage, offline queue
│   │   +-- package.json
│   +-- dashboard/               # Admin & host dashboard (live)
│       +-- src/
│       │   +-- components/
│       │   +-- pages/
│       │   +-- hooks/
│       │   +-- lib/            # API client, mock store
│       +-- package.json
│
+-- docker-compose.yml           # PostgreSQL + Redis + MinIO + API
+-- .env.example                 # Environment template
+-- README.md                    # This file
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- pnpm (or npm)

### Setup

> **Infrastructure services** — all three run in Docker so you don't install them natively:
> - **PostgreSQL** — the primary database (visits, users, organizations, etc.)
> - **Redis** — powers async job queues (BullMQ) and real-time notifications (Socket.IO)
> - **MinIO** — S3-compatible storage for photos, signed documents, and badge assets

```bash
# 1. Clone and enter
git clone https://github.com/your-org/vms.git
cd vms

# 2. Start infrastructure (PostgreSQL + Redis + MinIO)
docker-compose up -d db redis storage

# 3. Install backend deps
cd backend
pnpm install

# 4. Copy env and configure
cp .env.example .env
# Edit DATABASE_URL, JWT_SECRET, etc.

# 5. Migrate and seed
npx prisma migrate dev --name init
npx prisma db seed

# 6. Start backend
pnpm dev
# → http://localhost:4000

# 7. Start the admin dashboard (in another terminal)
cd frontend/dashboard
pnpm install && pnpm dev
# → http://localhost:5174 (admin dashboard)
# Demo logins (mock mode by default) — password is "password" for all:
#   alice@acme.com  → Admin (full admin dashboard)
#   elena@acme.com  → Front Desk (receptionist dashboard)

# 8. Kiosk frontend (Phase 2+) — scaffold lands at frontend/kiosk/
cd frontend/kiosk
pnpm install && pnpm dev
# → http://localhost:5173 (kiosk)
```

---

## Roadmap

| Phase | Focus | Status |
|-------|-------|--------|
| **1** | Foundations: DB schema, auth (JWT + device-token), org/location/user/device CRUD, tenancy middleware | 📝 |
| **2** | Core check-in: kiosk UI, visit creation, host lookup, email, device-token auth on kiosk endpoints | ⏳ |
| **3** | Host experience: real-time alerts, pre-registration, host dashboard, heartbeat monitoring | ❌ |
| **4** | Documents & badges: NDA e-sign + SignatureEvent, PDF generation, QR badges, photo placeholder, badge env vars | ⏳ |
| **5** | Admin & security: watchlist, approval workflows, screening questions, audit log, Sentry | ❌ |
| **6** | Deliveries module | ❌ |
| **7** | Analytics dashboard + CSV/PDF exports | ❌ |
| **8** | Integrations: Slack, Teams, Calendar, webhooks, access control | ❌ |
| **9** | Polish: i18n, offline queue, accessibility, data retention cron, S3 lifecycle policies | ❌ |
| **10** | Front Desk dashboard: role-scoped receptionist view, evacuation access for FRONT_DESK, admin-override audit tagging (`performedByRole`) | ✅ |

See [INSTRUCTIONS.md](./INSTRUCTIONS.md) for the detailed sprint breakdown.

---

## Contributing

1. Create a branch named after the feature: `git checkout -b feature/your-feature`
2. Commit with clear messages
3. Push: `git push origin feature/your-feature`
4. Open a Pull Request to `main`

> Ensure all tests pass before submitting. Keep branches focused on a single feature.

---

<p align="center">Built with ❤️ for modern visitor management.</p>
