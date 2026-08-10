# VMS — Project Instructions

> Day-to-day working guide for building the full-featured Visitor Management System.
> Read the [README.md](./README.md) first for setup and prerequisites.

---

## Table of Contents

1. [Development Setup](#1-development-setup)
2. [Environment Configuration](#2-environment-configuration)
3. [Database Setup](#3-database-setup)
4. [Running the Application](#4-running-the-application)
5. [Docker Deployment](#5-docker-deployment)
6. [Common Operations](#6-common-operations)
7. [Security Guidelines](#7-security-guidelines)
8. [Sprint Planning](#8-sprint-planning)

---

## 1. Development Setup

**Objective:** Install all prerequisites and configure your dev environment.

- [ ] Install Node.js 18+ (LTS) — [nodejs.org](https://nodejs.org/)
  ```bash
  node --version
  ```
- [ ] Install pnpm globally
  ```bash
  npm install -g pnpm
  ```
- [ ] Install Docker Desktop — [docker.com](https://www.docker.com/products/docker-desktop/)
  > **Why Docker?** It runs PostgreSQL (database), Redis (job queue + pub/sub), and MinIO (S3-compatible file storage) locally without installing them natively. The production deployment also uses Docker Compose to orchestrate the full stack — keeping dev and prod environments identical.
- [ ] Install a REST client (Postman, Bruno, or VS Code Thunder Client)
- [ ] Sign up for Sentry (or set up Glitchtip for self-hosted error tracking)
  ```bash
  # Get your DSN from sentry.io and add to .env
  SENTRY_DSN=https://your-dsn@sentry.io/123456
  ```

### Required Knowledge

| Concept | Where to learn |
|---------|---------------|
| **Express + TypeScript** | Backend scaffold in `backend/src/` |
| **Prisma ORM** | Schema in `backend/prisma/schema.prisma` |
| **React + Vite** | Frontend scaffolds in `frontend/kiosk/` and `frontend/dashboard/` |
| **Socket.IO** | Real-time notifications layer |
| **BullMQ** | Background job queue with Redis (retention cron, heartbeats, reminders) |
| **Sentry** | Error tracking for backend + frontend |
| **Device Auth** | Device-token authentication for kiosk endpoints |

---

## 2. Environment Configuration

**Objective:** Configure environment variables for all system components.

- [ ] Copy `.env.example` to `.env`
  ```bash
  cp .env.example .env
  ```

- [ ] Configure server settings
  > **Why server config?** Port, environment, and CORS origins for the kiosk (5173) and dashboard (5174) frontends. Log level controls pino verbosity.
  ```env
  PORT=4000
  NODE_ENV=development
  CORS_ORIGIN=http://localhost:5173,http://localhost:5174
  LOG_LEVEL=debug
  ```

- [ ] Configure error tracking (Sentry)
  > **Why Sentry?** Error tracking for unhandled backend exceptions, API 5xx responses, and frontend crashes. Swap to Glitchtip for self-hosted.
  ```env
  SENTRY_DSN=https://your-dsn@sentry.io/123456
  SENTRY_ENVIRONMENT=development
  ```

- [ ] Set database connection
  > **Why PostgreSQL?** Connection string for Prisma ORM. Host, port, user, password, and database name. Default is local dev via Docker.
  ```env
  DATABASE_URL="postgresql://postgres:postgres@localhost:5432/vms"
  ```

- [ ] Generate and set JWT secrets
  > **Why JWT?** Tokens for staff/admin login sessions. Access tokens are short-lived (15m); refresh tokens live longer (7d). The kiosk uses device tokens (separate mechanism — not JWT).
  ```bash
  openssl rand -base64 32
  ```
  ```env
  JWT_SECRET=<generated-secret>
  JWT_REFRESH_SECRET=<different-generated-secret>
  JWT_EXPIRATION=15m
  JWT_REFRESH_EXPIRATION=7d
  ```

- [ ] Configure Redis (for BullMQ queues + Socket.IO adapter + cache)
  > **Why Redis?** Three roles: (1) **Background job queue** via BullMQ — handles async tasks like data retention cron, email/SMS dispatch, heartbeat monitoring, and badge expiry enforcement. (2) **Real-time pub/sub** via Socket.IO — notifies hosts instantly when a visitor checks in, and syncs kiosk state across devices. (3) **General cache** — rate-limit counters, session data, frequent DB lookup results.
  ```env
  REDIS_URL=redis://localhost:6379
  ```

- [ ] Configure S3-compatible storage (MinIO for dev)
  > **Why S3 storage?** Object storage for visitor photos (badge headshots, package labels), signed NDA documents, badge templates, and exported reports. Uses S3 SDK — swap endpoint to AWS S3 in production.
  ```env
  S3_ENDPOINT=http://localhost:9000
  S3_REGION=us-east-1
  S3_ACCESS_KEY=minioadmin
  S3_SECRET_KEY=minioadmin
  S3_BUCKET=vms-uploads
  ```

- [ ] Configure email (use Ethereal for dev)
  > **Why email?** Transactional emails: check-in confirmations, visitor invites, host notifications, reminders. Use Ethereal for development; swap to SendGrid / Postmark / SES in production.
  ```env
  SMTP_HOST=smtp.ethereal.email
  SMTP_PORT=587
  SMTP_USER=<ethereal-user>
  SMTP_PASS=<ethereal-pass>
  EMAIL_FROM=noreply@vms.local
  EMAIL_FROM_NAME="VMS Notifications"
  ```

- [ ] Configure SMS (optional, Twilio stub)
  > **Why SMS?** SMS notifications for visitor check-in alerts and reminders. Leave empty to disable SMS.
  ```env
  SMS_PROVIDER=twilio
  TWILIO_ACCOUNT_SID=
  TWILIO_AUTH_TOKEN=
  TWILIO_FROM_NUMBER=
  ```

- [ ] Configure Slack / Teams webhooks (optional)
  > **Why chat webhooks?** Webhook URLs for host notification delivery via chat platform. Leave empty to disable chat notifications.
  ```env
  SLACK_WEBHOOK_URL=
  TEAMS_WEBHOOK_URL=
  ```

- [ ] Set kiosk configuration
  > **Why kiosk config?** Idle timeout resets the kiosk to the welcome screen to protect visitor privacy on shared devices.
  ```env
  KIOSK_IDLE_TIMEOUT_MINUTES=2
  KIOSK_AUTO_RESET=true
  ```

- [ ] Configure kiosk heartbeat monitoring
  > **Why heartbeats?** Each kiosk sends a heartbeat every 60s. A BullMQ recurring job checks for devices that haven't checked in within the timeout (default 5 min) and fires an alert (email + Slack/Teams) — essential for unattended kiosk fleets.
  ```env
  HEARTBEAT_INTERVAL_SECONDS=60
  HEARTBEAT_TIMEOUT_MINUTES=5
  ```

- [ ] Configure upload settings
  > **Why upload limits?** Maximum file size (bytes) for visitor photos, package labels, and signed documents. Upload directory relative to project root.
  ```env
  MAX_FILE_SIZE=5242880
  UPLOAD_DIR=./uploads
  ```

- [ ] Configure badge printing
  > **Why badge settings?** Card dimensions follow standard ID-1 format (credit-card sized). QR code encodes the visit ID for turnstile/building-entry scanning. Default expiry is 8 hours after check-in.
  ```env
  BADGE_CARD_WIDTH_MM=63.5             # ~2.5" — standard ID-1 card width
  BADGE_CARD_HEIGHT_MM=88.9            # ~3.5" — standard ID-1 card height
  BADGE_CORNER_RADIUS_MM=3.0           # ~12px at 96dpi
  BADGE_DEFAULT_EXPIRY_HOURS=8         # Hours from check-in until badge expires
  BADGE_QR_SIZE_PX=64                  # QR code module size in pixels
  BADGE_QR_ERROR_LEVEL=M               # Error correction: L, M, Q, or H
  ```

- [ ] Configure photo capture
  > **Why photo settings?** Badge headshot settings. Photos are resized to max width on upload and a thumbnail is generated for dashboard/kiosk preview. Placeholder (silhouette) shown when visitor skips photo.
  ```env
  PHOTO_STORAGE_PATH=./uploads/photos  # Absolute path; leave empty to default to {UPLOAD_DIR}/photos
  PHOTO_MAX_WIDTH_PX=1024              # Max width for resized badge photos
  PHOTO_THUMBNAIL_SIZE_PX=150          # Thumbnail size for dashboard/kiosk preview
  PHOTO_ALLOW_SKIP=true                # Allow visitors to skip photo at check-in
  PHOTO_PLACEHOLDER_COLOR=#f3f4f6     # Background color for silhouette placeholder
  ```

- [ ] Configure data retention
  > **Why retention?** Auto-purge visitor PII for GDPR/CCPA compliance. Each data category has its own retention period — visitor PII (90d), signed documents (3yr), audit logs (7yr), heartbeat logs (30d).
  ```env
  RETENTION_VISITOR_PII_DAYS=90
  RETENTION_DOCUMENTS_DAYS=1095
  RETENTION_AUDIT_LOG_DAYS=2555
  RETENTION_HEARTBEAT_DAYS=30
  ```

---

## 3. Database Setup

**Objective:** Create, migrate, seed, and explore the PostgreSQL database.

- [ ] Start PostgreSQL (Docker)
  > **Why PostgreSQL?** The primary database for the application — stores all visitor records, visits, user accounts, organizations, locations, departments, signed documents metadata, audit logs, and configuration data. Prisma ORM handles migrations, queries, and type-safe access.
  ```bash
  docker-compose up -d db
  ```

- [ ] Run the initial migration
  ```bash
  cd backend
  npx prisma migrate dev --name init
  ```

- [ ] Generate Prisma Client
  ```bash
  npx prisma generate
  ```

- [ ] Seed sample data
  ```bash
  npx prisma db seed
  ```

- [ ] Verify with Prisma Studio
  ```bash
  npx prisma studio
  # Opens at http://localhost:5555
  ```

---

## 4. Running the Application

**Objective:** Start all services locally.

### 4.1 Infrastructure (Docker)

> **Infrastructure services** — all three run in Docker so you don't install them natively:
> - **PostgreSQL** — the primary database (visits, users, organizations, etc.)
> - **Redis** — powers async job queues (BullMQ) and real-time notifications (Socket.IO)
> - **MinIO** — S3-compatible storage for photos, signed documents, and badge assets

```bash
docker-compose up -d db redis storage
```

### 4.2 Backend API

```bash
cd backend
pnpm install
npx prisma generate
pnpm dev
# → http://localhost:4000
# → Health check: GET /api/health
```

### 4.3 Kiosk Frontend

```bash
cd frontend/kiosk
pnpm install
pnpm dev
# → http://localhost:5173
```

### 4.4 Admin Dashboard

```bash
cd frontend/dashboard
pnpm install
pnpm dev
# → http://localhost:5174
```

---

## 5. Docker Deployment

**Objective:** Run the full stack in containers.

- [ ] Build and start all services
  ```bash
  docker-compose up -d --build
  ```

- [ ] Verify all services are healthy
  ```bash
  docker-compose ps
  ```

- [ ] View logs
  ```bash
  docker-compose logs -f backend
  ```

- [ ] Run migrations in production-like environment
  ```bash
  docker-compose exec backend npx prisma migrate deploy
  ```

---

## 6. Common Operations

### 6.1 Create an Organization

```bash
curl -X POST http://localhost:4000/api/organizations \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme Corp", "slug": "acme"}'
```

### 6.2 Add a Location

```bash
curl -X POST http://localhost:4000/api/organizations/acme/locations \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name": "HQ", "address": "123 Main St", "timezone": "America/New_York"}'
```

### 6.3 Create a Department

```bash
curl -X POST http://localhost:4000/api/locations/<LOCATION_ID>/departments \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Human Resources", "code": "HR", "description": "Handles recruitment, employee relations, and benefits"}'
```

### 6.4 Assign a Host to a Department

```bash
curl -X PUT http://localhost:4000/api/users/<USER_ID> \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"departmentId": "<DEPARTMENT_ID>"}'
```

### 6.5 Create a Host User

```bash
curl -X POST http://localhost:4000/api/users \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"email": "alice@acme.com", "firstName": "Alice", "lastName": "Johnson", "role": "HOST", "locationId": "<LOCATION_ID>", "departmentId": "<DEPARTMENT_ID>"}'
```

### 6.6 Pre-Register a Visitor

**Option A — Invite a visitor to see a specific host:**
```bash
curl -X POST http://localhost:4000/api/invites \
  -H "Authorization: Bearer <HOST_JWT>" \
  -H "Content-Type: application/json" \
  -d '{
    "visitorEmail": "bob@example.com",
    "visitorName": "Bob Smith",
    "hostId": "<HOST_ID>",
    "locationId": "<LOCATION_ID>",
    "scheduledAt": "2026-08-01T09:00:00Z"
  }'
```

**Option B — Invite a visitor to a department (any host can claim):**
```bash
curl -X POST http://localhost:4000/api/invites \
  -H "Authorization: Bearer <HOST_JWT>" \
  -H "Content-Type: application/json" \
  -d '{
    "visitorEmail": "bob@example.com",
    "visitorName": "Bob Smith",
    "departmentId": "<DEPARTMENT_ID>",
    "locationId": "<LOCATION_ID>",
    "scheduledAt": "2026-08-01T09:00:00Z"
  }'
```

**Invite mechanics (applies to both options):**

**Pre-check-in link:** The confirmation email includes a unique link: `https://kiosk/checkin?token=<inviteToken>`. When opened on the kiosk, the token is validated and the visitor's details are pre-filled — skipping the name/company/email entry step. The link expires after the scheduled visit time passes.

**Auto-match by email:** When a visitor checks in at the kiosk and enters their email, the system queries pending invites for that email + location. If a match is found, the visit auto-associates with the invite's host/department and the form is pre-filled. The visitor only needs to confirm or update details.

**Department-invite claim behavior (Option B only):** When an invite targets a department (no specific host), the Invite record has `hostId: null` and `departmentId` is set. The first host to:
1. Acknowledge the check-in notification, OR
2. Greet the visitor in person and mark the visit as acknowledged

...**claims** the invite. This sets `Invite.claimingHostId` and converts the invite from department-scoped to host-scoped. Other hosts in the department stop receiving notifications for that visitor. If no host claims it within the reminder window, it escalates to the **Department Manager**.

**Recurring invites:** Add a `repeatRule` field to the Invite model (JSON, nullable):
```json
{
  "frequency": "weekly" | "monthly",
  "interval": 1,    // every N weeks/months
  "daysOfWeek": [1, 3, 5],  // for weekly: 0=Sun, 1=Mon, etc.
  "endDate": "2027-02-01"    // null = indefinite
}
```
A BullMQ cron job runs daily at midnight, checks for recurring invites whose `repeatRule` matches the current date, and auto-creates child `Visit` records with `status: EXPECTED`. This avoids creating a separate Invite row per occurrence — one row with a rule is sufficient.

### 6.7 Check In a Visitor (Department Routing)

**Option A — Visitor picks a department (notify all hosts in that department):**
```bash
curl -X POST http://localhost:4000/api/visits/checkin \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Bob Smith",
    "email": "bob@example.com",
    "departmentId": "<DEPARTMENT_ID>",
    "locationId": "<LOCATION_ID>",
    "purpose": "Job Interview"
  }'
# Routes: notifies ALL hosts in the selected department
# Badge: shows department name
```

**Option B — Visitor picks a specific host within a department:**
```bash
curl -X POST http://localhost:4000/api/visits/checkin \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Bob Smith",
    "email": "bob@example.com",
    "departmentId": "<DEPARTMENT_ID>",
    "hostId": "<HOST_ID>",
    "locationId": "<LOCATION_ID>",
    "purpose": "Job Interview"
  }'
# Routes: notifies only the specific host
# Badge: shows host name + department
```

**Notification hierarchy:**
1. If `hostId` is provided → notify only that host
2. If only `departmentId` is provided → notify ALL hosts in that department
3. If no hosts are assigned to the department → notify the front desk
4. If no host acknowledges within the reminder window → escalate to **Department Manager** (role), then front desk if the department has no manager assigned

### 6.8 Check Out a Visitor

```bash
curl -X POST http://localhost:4000/api/visits/1/checkout \
  -H "Authorization: Bearer <FRONT_DESK_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"ndaSigned": true, "feedback": {"rating": 5, "remarks": "Great visit"}}'
```

> **Access:** `FRONT_DESK` + `ADMIN` JWTs. Check-outs are **org-scoped** — `bypassTenancy` never applies to this write path, even for admins (see the Multi-Tenancy Isolation note in README.md). Every check-in/check-out is audit-logged with `performedByRole` (`FRONT_DESK` / `ADMIN`).

### 6.9 Emergency Evacuation List

```bash
curl -X GET http://localhost:4000/api/locations/1/evacuation \
  -H "Authorization: Bearer <SECURITY_OR_FRONT_DESK_JWT>"
# Returns all currently checked-in visitors grouped by department
```

> **Access:** `SECURITY` + `FRONT_DESK`. Front desk is granted read access so receptionists can answer "who's in the building right now" when no Security Officer is on shift — the README User Roles table reflects this.

---

## 7. Security Guidelines

**Objective:** Harden the application for production.

- [ ] Change all default credentials immediately
- [ ] Use strong, unique JWT secrets (256 bits minimum)
- [ ] Enable HTTPS with valid SSL certificates
- [ ] Enable Helmet.js middleware
- [ ] Configure rate limiting on auth endpoints
- [ ] Enable audit logging for all visitor operations
- [ ] Restrict CORS to actual frontend domains
- [ ] Encrypt visitor PII at rest (photos, signed documents)
- [ ] Configure data retention policies (auto-purge after N days for GDPR)
- [ ] Keep credentials out of version control

---

## 8. Sprint Planning

> **9 phases × 1–2 weeks each** = ~14–18 weeks total.
> Frontend and backend tasks are developed in parallel within each phase.

---

### Phase 1 — Foundations

**Objective:** Repo scaffold, DB schema, auth, org/location/user CRUD.

#### Backend
- [ ] Initialize Express + TypeScript project structure
- [ ] Set up Prisma with PostgreSQL connection
- [ ] Write the full Prisma schema (all models below)
- [ ] Implement auth: register, login, refresh, logout (JWT)
- [ ] Role-based access control middleware (admin, host, frontdesk, security)
- [ ] **Multi-tenancy isolation middleware** — Prisma middleware that auto-injects `organizationId` on every query unless bypass flag is set
- [ ] Organization CRUD (create, list, get, update)
- [ ] Location CRUD (nested under organization)
- [ ] **Department CRUD** — departments nested under locations (e.g., HR, IT, Finance, Admin). Each department has a name, code, description, and a list of assigned hosts.
- [ ] **Update Visit model** — add `departmentId` field (required for kiosk check-in), make `hostId` nullable (optional, set only if visitor selects a specific host within the department). The visit stores BOTH the department (for routing) and optionally the specific host (for badge naming).
- [ ] User CRUD (with role assignment, location assignment, **department assignment**)
- [ ] **Device model + CRUD** — kiosk device provisioning with hashed tokens
- [ ] Health check endpoint (expanded: db/redis/s3 status + last heartbeat)

#### Frontend — Admin Dashboard
- [ ] Initialize Vite + React + TypeScript + Tailwind + Shadcn/ui
- [ ] Login page with JWT token storage
- [ ] Organization management page
- [ ] Location management page
- [ ] **Department management page** — CRUD table per location, assign hosts to departments
- [ ] User management page (CRUD table with department assignment)

> **Deliverable:** API is running, admin can log in, create orgs, locations, and users.

---

### Phase 2 — Core Check-In Flow

**Objective:** Kiosk UI, visit creation, host lookup, basic email notification.

#### Backend
- [ ] Visit model + CRUD (create, list, get, check-in, check-out)
- [ ] **Department selection during check-in** — visitor picks a department (not a specific host). The visit stores a `departmentId` instead of (or alongside) `hostId`.
- [ ] **Department-based host routing** — on check-in, look up all hosts assigned to the selected department and notify ALL of them. If no hosts are assigned, fall back to notifying the front desk.
- [ ] Host lookup by department (list hosts in a department for kiosk display)
- [ ] **Pre-registration matching (backend)** — when a visitor checks in, query pending invites by email + location. If matched, associate the Visit with the invite's host/department and mark the invite as consumed. Returns match metadata so the kiosk can pre-fill the form.
- [ ] Basic email service (provider-agnostic interface)
- [ ] Email notification sent to **all hosts in the selected department** on check-in
- [ ] **Device-token authentication middleware** — validate `X-Kiosk-Token` header on public kiosk endpoints
- [ ] **Kiosk heartbeat endpoint** — `POST /api/kiosks/:id/heartbeat`, records `lastSeenAt`

#### Frontend — Kiosk
- [ ] Touch-friendly welcome screen with branding
- [ ] Multi-step check-in form: **name → department → [optional: specific host] → purpose → photo**
  1. Visitor enters name, email, company
  2. **Department search/select component** — large touch-friendly dropdown/selector showing departments at the current location
  3. **Optional host selector** — after selecting a department, show a list of hosts in that department. Visitor can pick one (exact person) or skip (notify the whole department). If skipped, badge shows department name instead of a specific host.
  4. Purpose of visit
  5. Photo capture
- [ ] Camera capture component
- [ ] Pre-registered visitor auto-match
- [ ] Success screen with badge preview (shows department name + specific host if selected, or "All hosts in [department] notified")

#### Frontend — Dashboard
- [ ] Visitor log table (searchable, filterable by location/date/status)
- [ ] Check-in/check-out buttons for front desk

> **Deliverable:** A visitor can check in at the kiosk, the host gets an email, and the visit appears in the dashboard.

---

### Phase 3 — Host Experience

**Objective:** Real-time alerts, pre-registration/invites, host dashboard.

#### Backend
- [ ] Socket.IO setup for real-time events
- [ ] "Visitor checked in" real-time notification to **department hosts** — if a specific host was selected, notify only that host. If only a department was selected, notify ALL hosts in the department.
- [ ] "Visitor waiting" reminder (BullMQ delayed job) — if no host acknowledged within the timeout, notify the next tier (all department hosts → front desk)
- [ ] Invite/pre-registration CRUD — supports both `hostId` (exact person) and `departmentId` (anyone in the department can claim the visit)
  - Invite token generation (for pre-check-in link) — store hashed token on Invite, expose raw token once in API response
  - Invite claim endpoint (`POST /api/invites/:id/claim`) — sets `claimingHostId`, converts department-scoped to host-scoped, stops notifications to other hosts
- [ ] **Auto-match UI (kiosk frontend)** — after entering email, the kiosk calls the backend match endpoint. If a match is found, pre-fills the form fields (name, company, host/department) and shows "You have an invitation from [Host] at [Department]" banner. Visitor can confirm, override, or dismiss. Phase 2 handles the backend matching logic; this task implements the kiosk-side flow.
- [ ] Recurring visitor support — `repeatRule` JSON field on Invite model (`{ frequency, interval, daysOfWeek?, endDate }`) + BullMQ cron job that runs daily and auto-creates `EXPECTED` Visit records for matching recurring invites
- [ ] Invite confirmation email with instructions (includes department info + parking/map)

#### Frontend — Dashboard (Host view)
- [ ] Real-time notification toast when visitor arrives
- [ ] My Visitors page (expected, checked-in, history)
- [ ] Pre-register a visitor form
- [ ] Manage recurring visitors

#### Frontend — Kiosk
- [ ] "You have an invitation" auto-fill for pre-registered visitors

> **Deliverable:** Hosts get real-time alerts, can pre-register guests, and manage their visitors.

---

### Phase 4 — Documents & Badges

**Objective:** NDA e-signature flow, PDF generation, badge printing/QR.

#### Badge Layout Reference

The badge follows an exact layout specification documented in the [README.md](./README.md#9-badge-layout) Badge Layout section. Key layout points:

```
┌──────────────────────────────────┐
│   ORG NAME — LOCATION            │  ← 12px small caps, muted gray
│                                  │
│         ┌────────┐               │
│         │  Photo │               │  ← 72px ø circle, gray border
│         │   or   │               │     silhouette placeholder if none
│         │  icon  │               │
│         └────────┘               │
│                                  │
│       Full Name (16px bold)     │  ← Largest text
│       Company Name (13px)        │  ← Omitted if no company
│       Visitor (13px muted)       │
│                                  │
│  ────────────────────────────   │  ← Hairline divider (80% width)
│                                  │
│  Visiting     Host/Dept          │  ← 3 detail rows, label/value
│  Date         26 Jul 2026        │
│  Expires      26 Jul 2026        │
│                                  │
│        ┌────────────┐            │
│        │  QR Code   │            │  ← 64px square, encodes visit ID
│        └────────────┘            │
└──────────────────────────────────┘
```

**Card:** ~2.5" × 3.5", 12px corner radius, white background, one hairline divider, ~20px padding. System sans-serif, no italics. See the full spec in README.md for exact colors, states, and spacing.

#### Implementation Tasks

#### Configuration
- [x] Badge env vars added to `.env.example` and `backend/.env.example` — dimensions, QR settings, expiry hours, photo capture defaults

#### Backend
- [ ] Document model + storage (S3 for signed PDFs)
- [ ] PDF generation service (pdf-lib for NDAs, **badges**)
  - Badge layout: header band → photo circle (placeholder if absent) → name block (name + company + "Visitor") → hairline divider → 3 detail rows (Visiting, Date, Expires) → QR code block
  - All measurements, colors, and spacing per the specification above
- [ ] NDA template management per location
- [ ] **SignatureEvent model** — immutable record: IP address, NTP-synced timestamp, user agent, SHA-256 document hash, consent statement, signature method
- [ ] E-signature capture endpoint (writes to both Document + SignatureEvent)
- [ ] Badge QR code generation (visit ID encoded for turnstile scanning)
- [ ] Badge print endpoint (returns `photoStatus`: `captured` | `placeholder` | `added_later`)
- [ ] **`PUT /api/visits/:id/photo`** — front desk can add photo post-check-in for badge

#### Frontend — Kiosk
- [ ] NDA review & sign screen (draw signature pad)
- [ ] Badge preview after check-in (on-screen card matching the layout spec)
- [ ] "Print badge" button

#### Frontend — Dashboard
- [ ] NDA template editor (admin)
- [ ] Document viewer for signed NDAs
- [ ] Badge template config (preview match to layout spec)

> **Deliverable:** Visitors sign NDAs electronically, receive printable badges with QR codes matching the exact layout specification.

---

### Phase 5 — Admin & Security

**Objective:** Watchlist, approval workflows, screening questions, audit log.

#### Backend
- [ ] Watchlist CRUD (blocked names/emails, with reason)
- [ ] Watchlist check during check-in (silent alert to security)
- [ ] Approval workflow (some visits require admin OK)
- [ ] Screening questions CRUD (per location)
- [ ] Audit log model + auto-logging middleware
- [ ] Emergency evacuation endpoint
- [ ] **Sentry error tracking** — initialize Sentry SDK, capture unhandled exceptions and 5xx responses
- [ ] **Structured JSON logging** — Pino output configured for production log shipping (Axiom/Datadog/ELK)

#### Frontend — Dashboard
- [ ] Watchlist management page
- [ ] Pending approvals queue
- [ ] Screening questions editor per location
- [ ] Audit log viewer
- [ ] Evacuation list view (one-click report)

#### Frontend — Kiosk
- [ ] Dynamic screening questions during check-in
- [ ] "Pending approval" screen if approval required
- [ ] Watchlist silent alert (kiosk shows normal flow)

> **Deliverable:** Security team can manage watchlists, approve visits, view audit logs, and generate evacuation lists.

---

### Phase 6 — Deliveries Module

**Objective:** Package logging, recipient notification, pickup confirmation.

#### Backend
- [ ] Delivery model + CRUD
- [ ] Package photo upload
- [ ] Recipient notification (email/SMS)
- [ ] Pickup confirmation endpoint

#### Frontend — Kiosk
- [ ] "Log a package" mode (carrier, recipient, photo)
- [ ] Pickup confirmation screen

#### Frontend — Dashboard
- [ ] Delivery log (searchable, filterable)
- [ ] Pending pickups view

> **Deliverable:** Front desk can log packages, notify recipients, and confirm pickup.

---

### Phase 7 — Analytics

**Objective:** Reports, charts, CSV/PDF export.

#### Backend
- [ ] Visit analytics queries (daily, weekly, monthly)
- [ ] Top hosts report
- [ ] Busiest times/locations report
- [ ] Delivery volume report
- [ ] CSV export endpoint
- [ ] PDF report generation

#### Frontend — Dashboard
- [ ] Analytics dashboard with charts (Recharts)
- [ ] Date range picker + filters
- [ ] Export as CSV/PDF buttons

> **Deliverable:** Admins can view trends, top hosts, busy times, and export reports.

---

### Phase 8 — Integrations

**Objective:** Slack/Teams, calendar sync, public API/webhooks, access-control stub.

#### Backend
- [ ] Provider-agnostic notification service (abstract email/SMS/chat)
- [ ] Slack webhook integration per location
- [ ] Teams webhook integration per location
- [ ] Google Calendar API integration (read events → expected visitors)
- [ ] Outlook Calendar API integration
- [ ] Public REST API with API keys
- [ ] Webhook event system (visitor.checked_in, etc.)
- [ ] Access control system stub (mock badge/turnstile API)

#### Frontend — Dashboard
- [ ] Integrations settings page
- [ ] Slack/Teams connection wizard
- [ ] Calendar sync settings
- [ ] Webhook management
- [ ] API key management

> **Deliverable:** Platform can notify via Slack/Teams, sync with calendars, and expose webhooks/public API.

---

### Phase 9 — Polish & Production

**Objective:** i18n, offline queue, accessibility, data retention, performance.

#### Backend
- [ ] **Data retention cron job** (BullMQ worker) — runs daily:
  - Hard-delete visitor PII older than `RETENTION_VISITOR_PII_DAYS` (default 90)
  - Hard-delete heartbeat logs older than `RETENTION_HEARTBEAT_DAYS` (default 30)
  - Soft-archive signed documents older than `RETENTION_DOCUMENTS_DAYS` (default 1095)
  - Hard-delete audit logs older than `RETENTION_AUDIT_LOG_DAYS` (default 2555)
  - Each batch is idempotent and logged to its own audit trail
- [ ] **S3 lifecycle policies** — configure object expiration on upload bucket (min(main retention, 7 day buffer))
- [ ] **Kiosk heartbeat monitoring** — BullMQ recurring job checks devices with `lastSeenAt < now - HEARTBEAT_TIMEOUT_MINUTES` and fires alert
- [ ] Rate limiting on all public endpoints
- [ ] Response compression
- [ ] Database connection pooling
- [ ] Performance: optimize kiosk check-in < 60s

#### Frontend — Kiosk
- [ ] Multi-language support (i18n, 3+ languages)
- [ ] Offline queue with IndexedDB + sync on reconnect
- [ ] Idle timeout + auto-reset
- [ ] WCAG AA accessibility (large touch targets, screen reader)
- [ ] Loading states, error boundaries, retry logic

#### Frontend — Dashboard
- [ ] Data retention settings page
- [ ] Loading skeletons, error states
- [ ] Accessibility pass

> **Deliverable:** Production-ready system with i18n, accessibility, offline resilience, and compliance.

---

### Phase 10 — Front Desk (Receptionist) Dashboard

**Objective:** Role-scoped receptionist view, evacuation access for FRONT_DESK, and admin-override audit tagging.

#### Backend
- [x] `AuditLog.performedByRole` field — `ADMIN | FRONT_DESK | DEVICE | HOST | SYSTEM` recorded on every check-in/check-out (`backend/prisma/schema.prisma`)
- [x] RBAC middleware (`authenticate` / `requireRole`) — role-gated staff routes
- [x] `GET /api/locations/:id/evacuation` granted to `SECURITY` + `FRONT_DESK` (org-scoped read)
- [x] Audit service recording `performedByRole`

#### Frontend — Dashboard
- [x] Role-gated routing — `FRONT_DESK` users land on the Front Desk dashboard, not the admin view
- [x] Live visitor board (Expected / Checked-in / Overdue) with real-time updates (Socket.IO in production, interval polling in mock mode)
- [x] One-click check-out per checked-in row + manual walk-in check-in with department→host routing
- [x] Pending approvals queue (read-only visibility for front desk)
- [x] Watchlist alerts (staff-facing — "notify, don't block")
- [x] Deliveries — log a package (carrier, recipient, photo) and confirm pending pickups
- [x] Add/replace visitor photo (`PUT /api/visits/:id/photo`)
- [x] Evacuation list button on the live board

> **Guardrails:** Admin manual check-in/out stays **org-scoped** — `bypassTenancy` is for cross-tenant reads/reporting only and never applies to write paths. Admin actions are audit-tagged as `ADMIN` override, so security reviews can separate them from normal Front Desk or kiosk (`DEVICE`) check-ins.

---

## Prisma Schema Overview

The full schema lives in `backend/prisma/schema.prisma`. Key models:

| Model | Purpose |
|-------|---------|
| `Organization` | Tenant (company) |
| `Location` | Physical site (has branding, hours, questions) |
| `Department` | Sub-unit within a location (e.g., HR, IT, Finance). Visitors select a department during check-in; all hosts assigned to that department are notified. |
| `User` | Staff (host, frontdesk, security, admin). Each host is assigned to a department. |
| `Visitor` | Guest person record |
| `Visit` | Check-in/out event linked to a visitor |
| `Invite` | Pre-registration by a host. Fields: `hostId` (nullable — null for department-targeted invites), `departmentId` (nullable — set when targeting a department), `claimingHostId` (nullable — set when a host claims a department invite), `repeatRule` (JSON, nullable — recurring schedule), `inviteToken` (unique token for pre-check-in link), `scheduledAt` (visit date/time), `expiresAt` (link/token expiry) |
| `Document` | Signed NDAs, uploaded files |
| `WatchlistEntry` | Blocked visitors |
| `Delivery` | Package log |
| `ScreeningQuestion` | Custom questions per location |
| `ScreeningResponse` | Visitor answers |
| `Badge` | QR-coded badge per visit. Fields: visitId, photoStatus (captured/placeholder/added_later), qrCodeUrl, printedAt |
| `AuditLog` | Immutable activity log. Fields: `action`, `performedByUserId`, `performedByRole` (`ADMIN` \| `FRONT_DESK` \| `DEVICE` \| `HOST` \| `SYSTEM` — recorded on every check-in/check-out so security reviews can filter for "admin override" actions), `metadata` (JSON), `deletedVisitorId` (plain String, survives visitor hard-delete), `ipAddress`, `createdAt` |
| `Integration` | Per-location Slack/Teams/Calendar config |
| `WebhookEvent` | Outgoing webhook event log |
| `Device` | Registered kiosk device (token-hashed auth) |
| `SignatureEvent` | Immutable e-signature record (IP, timestamp, document hash) |

---

## Additional Resources

- **Prisma Docs**: https://www.prisma.io/docs
- **Express Docs**: https://expressjs.com/
- **Socket.IO**: https://socket.io/docs/
- **BullMQ**: https://docs.bullmq.io/
- **pdf-lib**: https://pdf-lib.js.org/
- **Tailwind CSS**: https://tailwindcss.com/docs
- **Shadcn/ui**: https://ui.shadcn.com/
- **JWT Debugger**: https://jwt.io/
