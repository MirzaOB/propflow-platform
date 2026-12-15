# PropFlow – Complete Project Analysis & Technical Documentation

**Project Name:** PropFlow – Real-Time Property Rental, Maintenance & Amenity Management Platform  
**Project Location:** `C:\Users\ADMIN\Desktop\Projects\Real-Time Property Rental, Maintenance & Amenity Management Platform`  
**Document Scope:** Full architectural, functional, API, database, UI/UX, security, QA, and compliance audit based on direct source-code inspection and executed tests.

---

## Table of Contents

- [PART 1 – Project Overview](#part-1--project-overview)
- [PART 2 – Technology Stack](#part-2--technology-stack)
- [PART 3 – Complete Project Directory Structure](#part-3--complete-project-directory-structure)
- [PART 4 – Complete Module and Feature Documentation](#part-4--complete-module-and-feature-documentation)
- [PART 5 – Complete Frontend/UI Documentation](#part-5--complete-frontendui-documentation)
- [PART 6 – Complete API Documentation](#part-6--complete-api-documentation)
- [PART 7 – Complete Database Documentation](#part-7--complete-database-documentation)
- [PART 8 – Complete Business Workflows](#part-8--complete-business-workflows)
- [PART 9 – Security Audit](#part-9--security-audit)
- [PART 10 – Testing and Quality Assurance](#part-10--testing-and-quality-assurance)
- [PART 11 – Requirement Compliance Audit](#part-11--requirement-compliance-audit)
- [PART 12 – Missing Features and Future Enhancements](#part-12--missing-features-and-future-enhancements)
- [PART 13 – Final Project Assessment](#part-13--final-project-assessment)

---

## PART 1 – Project Overview

### 1. Project Introduction
**PropFlow** is a centralized, real-time web platform built for residential property operations. It connects **Tenants**, **Property Owners**, and **Maintenance Staff** in a single role-aware workspace to manage units, tenancies, maintenance requests, conflict-free amenity bookings, simulated rent payments, notifications, and operational analytics.

### 2. Problem Statement
Traditional rental management relies on fragmented manual channels (phone calls, texts, spreadsheets), causing:
- No real-time visibility into maintenance request status.
- Miscommunication between tenants, owners, and maintenance staff.
- Double-booked shared amenities due to untracked schedules.

### 3. Project Objectives
- **Primary**: Centralize property/unit/tenancy data, enable real-time maintenance tracking (`< 2s`), improve owner–tenant–staff transparency, and guarantee **0** amenity double bookings.
- **Secondary**: Deliver a clean, responsive web UI and a modular full-stack foundation ready for future Phase 2 extensions.

### 4. Target Users
- **Tenant (`tenant`)**: Reports unit maintenance issues, tracks live repair status, books/checks in/checks out/cancels amenities, pays rent invoices, and views notifications.
- **Property Owner (`owner`)**: Oversees portfolio KPIs, creates units, assigns tenancies, manages amenities, assigns maintenance staff, issues rent invoices, and exports analytics reports.
- **Maintenance Staff (`staff`)**: Views task queue with SLA-age indicators, assigns/claims requests, and updates statuses (`Pending` → `In Progress` → `Completed`).

### 5. Main Use Cases
1. Role-based login & tenant self-registration.
2. Submitting a maintenance request tied to a property/unit and tracking it live via Server-Sent Events (SSE).
3. Assigning maintenance staff and updating repair lifecycle (`Pending` → `In Progress` → `Completed`).
4. Scheduling shared amenities (`Gym`, `Pool`, `Clubhouse`) with server-side transactional overlap prevention (`409 Conflict`).
5. Tracking actual amenity `Check-In` and `Check-Out` timestamps.
6. Issuing and paying rent invoices with idempotency keys (local simulation).
7. Monitoring SLA compliance (`≤ 48h`), amenity utilization, and exporting CSV reports.

### 6. Core Business Requirements
- System response time `≤ 2 seconds`.
- Zero amenity booking conflicts (`0` double bookings).
- Maintenance resolution target `≤ 48 hours` and completion rate `≥ 90%`.
- Role-based access control (RBAC) across Tenant, Owner, and Staff.

### 7. Project Scope
- **In-Scope (Phase 1)**: Responsive web app (desktop & mobile), maintenance tracking, amenity availability & booking, check-in/check-out, real-time dashboards, documentation.
- **Phase 2 Implemented Locally**: In-app notifications, simulated idempotent rent payments, admin analytics & CSV export, multi-route SaaS shell.
- **Out of Scope / Deferred**: Live cloud deployment (skipped per user direction), native Android/iOS apps, live Stripe payment gateway, external push/SMS/email alerts, AI predictive maintenance, IoT smart-lock integrations.

### 8. Current Project Completion Assessment
PropFlow is a **fully functional local full-stack application** covering all Phase 1 functional requirements plus local Phase 2 modules (notifications, simulated rent payments, analytics/CSV, multi-route SaaS UI). The primary remaining assignment items are **live cloud deployment**, a **tenant satisfaction rating (`≥ 4/5`)** mechanism, and **automated browser/UI test scripts** in the repository.

---

## PART 2 – Technology Stack

All technologies below are verified directly from `server/package.json`, `client/package.json`, and source files.

| Layer | Technology | Version | Where Used | Responsibility & Interaction |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router) | `^15.1.0` (built `15.5.29`) | `client/src/app/**` | Client-rendered App Router pages (`'use client'`), routing (`next/link`, `usePathname`, `useParams`), and static/dynamic builds |
| **UI Library** | React / React DOM | `^19.0.0` | `client/src/**` | Component rendering, hooks (`useState`, `useEffect`, `useCallback`, `useContext`, `useRef`, `useMemo`) |
| **Styling** | Tailwind CSS + PostCSS + Autoprefixer | `^3.4.17` / `^8.4.49` / `^10.4.20` | `client/tailwind.config.mjs`, `globals.css`, all components | Utility-first responsive layout, semantic status badges, PropFlow CSS custom properties |
| **State Management** | React Context API | Built-in (React 19) | `client/src/context/AppContext.js` | Centralized auth bootstrap, data fetching, `EventSource` SSE listener, notification read actions |
| **API Client** | Native `fetch` API | Browser built-in | `client/src/lib/api.js` | JSON REST requests with `Authorization: Bearer <token>` and `Idempotency-Key` headers |
| **Icons** | Inline SVGs | N/A | `AppShell.js`, `AuthView.js`, `MaintenanceSection.js`, `AmenitySection.js`, `PaymentsSection.js`, `AnalyticsSection.js` | Single-weight vector icons with `aria-hidden="true"` (no external icon library) |
| **Backend Framework** | Express.js on Node.js | `^4.21.2` (Node `v26.10.0`) | `server/index.js` | REST API routing, JSON body parsing, CORS, RBAC middleware |
| **CORS & Config** | `cors` + `dotenv` | `^2.8.5` / `^16.4.7` | `server/index.js`, `server/test.js` | Origin restriction (`CLIENT_URL`) and `.env` loading |
| **Database Engine** | PostgreSQL | Local `postgresql-x64-19` | Local service | Relational persistence, partial indexes, transactions, `pg_advisory_xact_lock`, `FOR UPDATE` |
| **Database Driver** | `pg` (`Pool`, `Client`) | `^8.13.3` | `server/db.js`, `server/index.js` | Parameterized SQL queries and connection pooling (`max: 10`) |
| **Auth & Crypto** | Node `node:crypto` | Built-in | `server/db.js`, `server/index.js` | `scryptSync` + `timingSafeEqual` password hashing; HMAC-SHA256 JWT-like tokens |
| **Real-Time** | Server-Sent Events (SSE) | HTTP `text/event-stream` | `server/sse.js`, `AppContext.js` | Unidirectional server-to-client push (`EventSource`) with 25s heartbeat |
| **Testing** | Node `node:test` + `node:assert/strict` | Built-in | `server/test.js` | Automated API & PostgreSQL integration test suite |
| **Deployment** | None active | N/A | Local `:3000` / `:5000` / `:5432` | Running locally; no `Dockerfile`, `vercel.json`, or CI/CD config in repo |

---

## PART 3 – Complete Project Directory Structure

```text
├── README.md                                  # Project setup & reference documentation
├── PROPFLOW_COMPLETE_PROJECT_DOCUMENTATION.md # This comprehensive report
├── server/
│   ├── .env                                   # Active local environment variables (gitignored/private)
│   ├── .env.example                           # Environment variable template
│   ├── package.json                           # Backend dependencies & scripts (dev, start, test)
│   ├── db.js                                  # PostgreSQL pool, auto-DB creation, DDL, indexes, idempotent seeding
│   ├── sse.js                                 # SSE client Set, heartbeat timer, broadcast(event, data)
│   ├── index.js                               # Express app, auth/RBAC middleware, 31 REST/SSE endpoints
│   └── test.js                                # 7 automated integration tests (node --test)
└── client/
    ├── next.config.mjs                        # Next.js config (reactStrictMode: true)
    ├── postcss.config.mjs                     # PostCSS plugins (tailwindcss, autoprefixer)
    ├── tailwind.config.mjs                    # Tailwind content globs for src/**
    ├── .env.example                           # Frontend env template (NEXT_PUBLIC_API_URL)
    ├── package.json                           # Frontend dependencies & scripts (dev, build, start)
    └── src/
        ├── context/
        │   └── AppContext.js                  # Global auth, data hydration, SSE EventSource, notification actions
        ├── lib/
        │   └── api.js                         # Centralized fetch wrapper & 27 API helper methods
        ├── app/
        │   ├── globals.css                    # Tailwind directives, PropFlow CSS tokens, reduced-motion rule
        │   ├── layout.js                      # Root HTML shell wrapping {children} in <AppProvider>
        │   ├── page.js                        # Role-specific Overview dashboard (Owner / Tenant / Staff)
        │   ├── properties/page.js             # Properties directory with unit/amenity/issue counts
        │   ├── units/page.js                  # Units table + Owner Add Unit form
        │   ├── tenants/page.js                # Owner-only Tenants directory + Assign Tenancy form
        │   ├── maintenance/page.js            # Searchable Maintenance Requests view
        │   ├── maintenance/[id]/page.js       # Request Detail page with timeline, staff assign & status actions
        │   ├── amenities/page.js              # Amenities cards + Owner Add/Toggle Availability
        │   ├── bookings/page.js               # Amenity booking, conflict handling, check-in/out & cancel
        │   ├── payments/page.js               # Rent invoices & idempotent simulated payment
        │   ├── analytics/page.js              # Owner/Staff SLA, amenity utilization, revenue & CSV export
        │   ├── notifications/page.js          # Full notification history & mark-read controls
        │   └── settings/page.js               # Account profile, SSE connection status & sign-out
        └── components/
            ├── AppShell.js                    # Collapsible sidebar, mobile drawer, top header, breadcrumbs, bell
            ├── AuthView.js                    # Sign In / Create Account tabs + 1-click Demo Login buttons
            ├── DashboardCards.js              # 6-card KPI summary strip
            ├── MaintenanceSection.js          # Maintenance form, status tabs, table/mobile cards, staff assign
            ├── AmenitySection.js              # Booking form, 409 alert, amenity cards, check-in/out/cancel
            ├── PaymentsSection.js             # Owner invoice creator + Tenant Pay Rent list
            ├── AnalyticsSection.js            # SLA bar, amenity utilization bars, revenue summary, CSV export
            ├── Header.js                      # Legacy standalone header (superseded by AppShell.js)
            └── OwnerPanel.js                  # Legacy collapsible panel (superseded by /units, /tenants, /amenities)
```

---

## PART 4 – Complete Module and Feature Documentation

### A. Authentication and Authorization
- **Purpose**: Identify users, hash passwords securely, issue signed tokens, and enforce role-based access.
- **Roles**: `tenant`, `owner`, `staff`.
- **Frontend**: `client/src/components/AuthView.js`, `client/src/context/AppContext.js`, `client/src/lib/api.js`.
- **Backend**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`; middleware `authMiddleware` (`server/index.js:L70-79`) and `requireOwner` (`L81-86`).
- **Database**: `users`.
- **Business Logic & Security**:
  - Passwords hashed with `crypto.scryptSync` + 16-byte random salt (`server/db.js:L21-34`).
  - Tokens signed with HMAC-SHA256 (`HS256`, 7-day expiry) and verified with `crypto.timingSafeEqual` (`server/index.js:L30-68`).
  - Public `/api/auth/register` hardcodes `role = 'tenant'` regardless of client input (`server/index.js:L113`).
- **Limitation**: `AuthView.js` still renders a role dropdown during registration (`L213-227`) even though the backend forces `'tenant'`.

### B. Property Management
- **Purpose**: Manage residential properties owned by `owner` accounts.
- **Access**: All authenticated users can read (`GET /api/properties`); `/properties` sidebar link shown to `owner` and `staff`.
- **Frontend**: `client/src/app/properties/page.js`.
- **Backend**: `GET /api/properties` (`server/index.js:L196-205`).
- **Database**: `properties`.
- **Limitation**: No `POST /api/properties` endpoint or UI form to create additional properties (seeded with `'Sunset Residences'`).

### C. Unit Management
- **Purpose**: Track individual rental units within properties and their occupancy.
- **Access**: All authenticated users can view (`GET /api/units`); `owner` can create units (`POST /api/units`).
- **Frontend**: `client/src/app/units/page.js`.
- **Database**: `units` (with `UNIQUE (property_id, unit_number)`).
- **Error Handling**: Returns `409` on duplicate unit number (`23505`) and `400` on invalid `property_id` (`23503`).

### D. Tenancy Management
- **Purpose**: Link tenants to units with active lease tracking.
- **Access**: `owner` only (`GET /api/tenants`, `POST /api/tenancies`, `/tenants` page).
- **Database**: `tenancies` (`unit_id`, `user_id`, `start_date`, `end_date`, `is_active`).
- **Business Logic**: `POST /api/tenancies` runs inside a PostgreSQL transaction: deactivates any prior `is_active = TRUE` tenancy on that unit (`end_date = COALESCE(end_date, CURRENT_DATE)`) before inserting the new active tenancy (`server/index.js:L289-325`).

### E. Maintenance Management
- **Purpose**: Full issue lifecycle from tenant submission to staff resolution.
- **Access**: `tenant` & `owner` create requests; `owner` & `staff` assign staff and update statuses; all authenticated users view.
- **Frontend**: `client/src/app/maintenance/page.js`, `client/src/app/maintenance/[id]/page.js`, `client/src/components/MaintenanceSection.js`.
- **Backend**: `GET /api/maintenance`, `POST /api/maintenance`, `POST /api/maintenance/:id/assign`, `PATCH /api/maintenance/:id`.
- **Database**: `maintenance_requests`, `maintenance_assignments`.
- **Business Logic**:
  - If `unit_id` is omitted on `POST /api/maintenance`, the backend resolves the caller's active tenancy `unit_id` (`server/index.js:L387-393`).
  - `PATCH /api/maintenance/:id` sets `resolution_date = NOW()` when `status === 'Completed'` and clears it otherwise (`L469-472`).
  - Broadcasts `maintenance:created` / `maintenance:updated` via SSE and creates notifications for Owner, Staff, and Tenant.
- **Limitation**: Image attachments and post-resolution tenant satisfaction ratings are not implemented in the backend or UI.

### F. Amenity Management
- **Purpose**: Manage shared property facilities (`Gym`, `Pool`, `Clubhouse`) and their availability state.
- **Access**: All authenticated users view (`GET /api/amenities`); `owner` can create amenities (`POST /api/amenities`) and toggle `Available` / `Maintenance` (`PATCH /api/amenities/:id`).
- **Frontend**: `client/src/app/amenities/page.js`.
- **Real-Time**: Broadcasts `amenity:updated` via SSE.

### G. Amenity Booking Management
- **Purpose**: Conflict-free date/time slot reservations with check-in/check-out tracking.
- **Access**: All authenticated users can book; booking owner, `owner`, or `staff` can check in, check out, or cancel.
- **Frontend**: `client/src/app/bookings/page.js`, `client/src/components/AmenitySection.js`.
- **Backend**: `POST /api/bookings`, `PATCH /api/bookings/:id/checkin`, `PATCH /api/bookings/:id/checkout`, `PATCH /api/bookings/:id/cancel`.
- **Database**: `amenity_bookings`, `check_in_out`.
- **Concurrency & Locking**:
  - `POST /api/bookings` opens a transaction, acquires `SELECT pg_advisory_xact_lock($1)` on `amenity_id`, locks the amenity row with `FOR UPDATE`, verifies `availability_status === 'Available'`, checks overlap (`check_in_time < $4::time AND check_out_time > $3::time` where `status != 'Cancelled'`), and returns `409 Conflict` on overlap (`server/index.js:L608-678`).
  - `check_in_out` records `checked_in_at` and `checked_out_at` timestamps via `ON CONFLICT (booking_id) DO UPDATE`.

### H. Notifications
- **Purpose**: Persistent in-app alert history with unread counter and live delivery.
- **Backend**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`.
- **Triggers**: Maintenance created (notifies property owner), staff assigned (notifies staff), maintenance status changed (notifies tenant), rent invoice created (notifies tenant).
- **Frontend**: Notification bell popover in `AppShell.js` + full page `client/src/app/notifications/page.js`.

### I. Real-Time Communication (SSE)
- **Implementation**: `server/sse.js` maintains an in-memory `Set` of active `res` streams, sends `: connected\n\n` on open, and sends `: heartbeat\n\n` every 25s.
- **Frontend**: `AppContext.js` opens one persistent `EventSource(`${API_URL}/api/events`)` per authenticated user (`[user?.id]`), listening to `maintenance:created`, `maintenance:updated`, `booking:created`, `booking:updated`, `amenity:updated`, `notification:created`, and `payment:updated`, triggering `fetchAllRef.current()`.
- **Limitation**: `GET /api/events` does not require an auth token (`EventSource` cannot set custom `Authorization` headers), though payloads contain only event notifications and clients still fetch via authenticated REST endpoints.

### J. Rent Payment Management (Simulated)
- **Purpose**: Owner invoice issuance and tenant rent payment tracking.
- **Important Distinction**: Payments are **local simulations** (`SIM-<8-char-uuid>` reference generated server-side). No Stripe SDK, Stripe Checkout, or external payment processor is connected.
- **Backend**: `GET /api/payments/invoices`, `POST /api/payments/invoices` (`requireOwner`), `POST /api/payments/invoices/:id/pay`.
- **Idempotency**: `POST /api/payments/invoices/:id/pay` locks the row with `FOR UPDATE`, returns the existing paid invoice if `Idempotency-Key` matches, and returns `409` if already `Paid` (`server/index.js:L1041-1085`).

### K. Analytics and Reporting
- **Purpose**: Operational SLA tracking, amenity utilization, rent collection summary, and CSV export.
- **Access**: `owner` and `staff` only (`403` for `tenant`).
- **Frontend**: `client/src/app/analytics/page.js`, `client/src/components/AnalyticsSection.js`.
- **Backend**: `GET /api/analytics`, `GET /api/analytics/export` (`text/csv`).

### L. Dashboard Management
- **Owner Overview** (`/`): 6 KPI cards (`DashboardCards`), 4 portfolio stat links (Properties, Occupied Units, Active Tenants, Open Maintenance), `AnalyticsSection`, and Recent Activity feed.
- **Tenant Overview** (`/`): 6 KPI cards, Assigned Property & Unit card, Upcoming Bookings card, My Maintenance Requests card, and Recent Notifications card.
- **Staff Overview** (`/`): 6 KPI cards and Assigned/Active Maintenance Queue with SLA-age priority badges (`Standard`, `Attention (>18h)`, `Urgent (>36h)`).

---

## PART 5 – Complete Frontend/UI Documentation

### Design System (`client/src/app/globals.css`)
- **CSS Variables**: `--color-primary: #0f766e`, `--color-secondary: #14b8a6`, `--color-accent: #0369a1`, `--color-background: #f0fdfa`, `--color-foreground: #0f172a`.
- **Canvas & Surfaces**: `#F0FDFA` background with `bg-white/90 backdrop-blur-sm` cards and `border-teal-100` borders.
- **Accessibility**: Explicit `<label htmlFor>`, `role="tablist"`/`role="tab"` on `AuthView`, `role="alert"` on errors/409 conflicts, `aria-live="polite"` on SSE status, `focus-visible` rings, and `@media (prefers-reduced-motion: reduce)` in `globals.css`.

### Pages & Components Summary
| Component / Page | File | Purpose & Key Interactions |
| :--- | :--- | :--- |
| `AppProvider` | `src/context/AppContext.js` | Auth bootstrap, parallel data hydration, persistent `EventSource`, `markRead`, `markAllRead`, `logout` |
| `AppShell` | `src/components/AppShell.js` | Collapsible sidebar, mobile drawer, breadcrumbs, SSE badge, notification popover, role badge, logout |
| `AuthView` | `src/components/AuthView.js` | Sign In / Register tabs, form inputs, 3 1-click Demo Login buttons (`tenant@demo.com`, `owner@demo.com`, `staff@demo.com`) |
| `DashboardCards` | `src/components/DashboardCards.js` | 6-card responsive grid (Pending, In Progress, Completed, Completion Rate %, Avg Resolution, Active Bookings) |
| `MaintenanceSection` | `src/components/MaintenanceSection.js` | New request form, status filter pills (`All`, `Pending`, `In Progress`, `Completed`), desktop table + mobile cards, `#ID` link to detail, staff dropdown, status buttons |
| `AmenitySection` | `src/components/AmenitySection.js` | Date/time booking form, `409` alert banner, amenity cards with `Check In`, `Check Out`, `Cancel` buttons & `In:`/`Out:` timestamps |
| `PaymentsSection` | `src/components/PaymentsSection.js` | Owner invoice creator (`unit_id`, `amountDollars`, `dueDate`) + invoice list with Tenant `Pay Rent` button (`Idempotency-Key`) |
| `AnalyticsSection` | `src/components/AnalyticsSection.js` | `SLA ≤ 48h` progress bar, Amenity Utilization horizontal bars, Rent Collection summary, `Export CSV` button |
| Module Pages | `src/app/*/page.js` | Dedicated routes for `/properties`, `/units`, `/tenants`, `/maintenance`, `/maintenance/[id]`, `/amenities`, `/bookings`, `/payments`, `/analytics`, `/notifications`, `/settings` |

---

## PART 6 – Complete API Documentation

All **31 routes** verified in `server/index.js`:

### System & Real-Time
| Method | Endpoint | Auth | Roles | Purpose | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | No | Any | Health check (`{ ok: true }`) | `200` |
| `GET` | `/api/events` | No | Any | SSE stream (`text/event-stream`) | `200` |

### Authentication
| Method | Endpoint | Auth | Roles | Request Body | Response / Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Public (forced `tenant`) | `{ name, email, password }` | `201` `{ token, user }`, `400`, `409` |
| `POST` | `/api/auth/login` | No | Any | `{ email, password }` | `200` `{ token, user }`, `400`, `401` |
| `GET` | `/api/auth/me` | Yes | Any | — | `200` `{ user }`, `401` |

### Properties, Units, Staff & Tenants
| Method | Endpoint | Auth | Roles | Request Body | Response / Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/properties` | Yes | Any | — | `200` `[{ id, name, address, owner_id }]` |
| `GET` | `/api/units` | Yes | Any | — | `200` units joined with active tenancy |
| `POST` | `/api/units` | Yes | `owner` | `{ property_id?, unit_number, floor? }` | `201` unit, `400`, `403`, `409` |
| `GET` | `/api/staff` | Yes | Any | — | `200` `[{ id, name, email, role }]` |
| `GET` | `/api/tenants` | Yes | `owner` | — | `200` `[{ id, name, email }]`, `403` |
| `POST` | `/api/tenancies` | Yes | `owner` | `{ unit_id, user_id, start_date? }` | `201` tenancy, `400`, `403` |

### Maintenance
| Method | Endpoint | Auth | Roles | Request Body | Response / Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/maintenance` | Yes | Any | — | `200` requests joined with property/unit/staff |
| `POST` | `/api/maintenance` | Yes | Any | `{ property_id?, unit_id?, issue_description }` | `201` request, `400` |
| `POST` | `/api/maintenance/:id/assign` | Yes | `owner`, `staff` | `{ staff_id }` | `200` request, `400`, `403`, `404` |
| `PATCH` | `/api/maintenance/:id` | Yes | `owner`, `staff` | `{ status }` (`Pending`\|`In Progress`\|`Completed`) | `200` request, `400`, `403`, `404` |

### Amenities & Bookings
| Method | Endpoint | Auth | Roles | Request Body | Response / Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/amenities` | Yes | Any | — | `200` amenities with upcoming `bookings` |
| `POST` | `/api/amenities` | Yes | `owner` | `{ property_id?, amenity_name, availability_status? }` | `201` amenity, `400`, `403` |
| `PATCH` | `/api/amenities/:id` | Yes | `owner` | `{ availability_status }` (`Available`\|`Maintenance`) | `200` amenity, `400`, `403`, `404` |
| `POST` | `/api/bookings` | Yes | Any | `{ amenity_id, property_id?, booking_date, check_in_time, check_out_time }` | `201` booking, `400`, `404`, `409` |
| `PATCH` | `/api/bookings/:id/checkin` | Yes | Booking owner, `owner`, `staff` | — | `200` booking, `400`, `403`, `404` |
| `PATCH` | `/api/bookings/:id/checkout` | Yes | Booking owner, `owner`, `staff` | — | `200` booking, `400`, `403`, `404` |
| `PATCH` | `/api/bookings/:id/cancel` | Yes | Booking owner, `owner`, `staff` | — | `200` booking, `400`, `403`, `404` |

### Dashboard, Notifications, Payments & Analytics
| Method | Endpoint | Auth | Roles | Request Body / Params | Response / Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Yes | Any | — | `200` `{ maintenance, bookings }` |
| `GET` | `/api/notifications` | Yes | Any | — | `200` `{ notifications, unreadCount }` |
| `PATCH` | `/api/notifications/:id/read` | Yes | Notification owner | — | `200` notification, `404` |
| `POST` | `/api/notifications/read-all` | Yes | Any | — | `200` `{ ok: true }` |
| `GET` | `/api/payments/invoices` | Yes | `owner` (all), `tenant` (own) | — | `200` invoices array |
| `POST` | `/api/payments/invoices` | Yes | `owner` | `{ unit_id, amount_cents, due_date }` | `201` invoice, `400`, `403` |
| `POST` | `/api/payments/invoices/:id/pay` | Yes | Invoice tenant, `owner` | Header `Idempotency-Key?` | `200` paid invoice, `403`, `404`, `409` |
| `GET` | `/api/analytics` | Yes | `owner`, `staff` | — | `200` `{ sla, amenityUsage, revenue }`, `403` |
| `GET` | `/api/analytics/export` | Yes | `owner`, `staff` | — | `200` `text/csv` attachment, `403` |

---

## PART 7 – Complete Database Documentation

**Engine:** PostgreSQL 19 (`postgresql-x64-19`) · **Database Name:** `property_platform` · **Schema File:** `server/db.js`

```mermaid
erDiagram
    USERS ||--o{ PROPERTIES : owns
    USERS ||--o{ TENANCIES : occupies
    PROPERTIES ||--o{ UNITS : contains
    UNITS ||--o{ TENANCIES : assigned
    PROPERTIES ||--o{ AMENITIES : provides
    USERS ||--o{ MAINTENANCE_REQUESTS : creates
    UNITS ||--o{ MAINTENANCE_REQUESTS : receives
    USERS ||--o{ MAINTENANCE_ASSIGNMENTS : assigned
    MAINTENANCE_REQUESTS ||--o| MAINTENANCE_ASSIGNMENTS : has
    AMENITIES ||--o{ AMENITY_BOOKINGS : receives
    USERS ||--o{ AMENITY_BOOKINGS : makes
    AMENITY_BOOKINGS ||--o| CHECK_IN_OUT : tracks
    USERS ||--o{ NOTIFICATIONS : receives
    TENANCIES ||--o{ RENT_INVOICES : bills
    UNITS ||--o{ RENT_INVOICES : billed_for
    USERS ||--o{ RENT_INVOICES : owes
```

### Tables Summary (11 Tables)
1. **`users`**: `id` (PK), `name`, `email` (UNIQUE), `password_hash`, `role` (`CHECK IN ('tenant','owner','staff')`), `created_at`.
2. **`properties`**: `id` (PK), `name`, `address`, `owner_id` (FK → `users.id` `ON DELETE SET NULL`).
3. **`units`**: `id` (PK), `property_id` (FK → `properties.id` `ON DELETE CASCADE`), `unit_number`, `floor` (default `1`), `created_at`, `UNIQUE (property_id, unit_number)`.
4. **`tenancies`**: `id` (PK), `unit_id` (FK `CASCADE`), `user_id` (FK `CASCADE`), `start_date`, `end_date`, `is_active` (default `TRUE`).
5. **`maintenance_requests`**: `request_id` (PK), `property_id` (FK `CASCADE`), `unit_id` (FK `SET NULL`), `tenant_id` (FK `CASCADE`), `issue_description`, `status` (`CHECK IN ('Pending','In Progress','Completed')`), `created_date`, `resolution_date`.
6. **`maintenance_assignments`**: `id` (PK), `request_id` (UNIQUE FK `CASCADE`), `staff_id` (FK `CASCADE`), `assigned_at`.
7. **`amenities`**: `id` (PK), `property_id` (FK `CASCADE`), `amenity_name`, `availability_status` (default `'Available'`).
8. **`amenity_bookings`**: `id` (PK), `amenity_id` (FK `CASCADE`), `property_id` (FK `CASCADE`), `user_id` (FK `CASCADE`), `booking_date`, `check_in_time`, `check_out_time`, `status` (`CHECK IN ('Booked','Checked In','Checked Out','Cancelled')`), `created_at`.
9. **`check_in_out`**: `id` (PK), `booking_id` (UNIQUE FK `CASCADE`), `checked_in_at`, `checked_out_at`.
10. **`notifications`**: `id` (PK), `user_id` (FK `CASCADE`), `title`, `type`, `priority`, `message`, `linked_type`, `linked_id`, `is_read`, `created_at`.
11. **`rent_invoices`**: `id` (PK), `tenancy_id` (FK `CASCADE`), `unit_id` (FK `CASCADE`), `tenant_id` (FK `CASCADE`), `amount_cents` (`CHECK > 0`), `currency` (`'USD'`), `due_date`, `status` (`CHECK IN ('Pending','Paid','Overdue')`), `idempotency_key` (UNIQUE), `payment_ref`, `paid_at`, `created_at`.

### Key Indexes & Partial Indexes (`server/db.js:L169-204`)
- Partial indexes: `idx_notifications_user_unread` (`WHERE is_read = FALSE`), `idx_bookings_amenity_date_status` (`WHERE status != 'Cancelled'`), `idx_bookings_active_date` (`WHERE status IN ('Booked', 'Checked In')`).
- Standard indexes on `rent_invoices(tenant_id, status)`, `units(property_id)`, `tenancies(unit_id, user_id)`, `maintenance_requests(unit_id, property_id+status, created_date DESC, tenant_id)`, `maintenance_assignments(request_id, staff_id)`, `amenities(property_id)`, `amenity_bookings(user_id)`.

---

## PART 8 – Complete Business Workflows

### Maintenance Lifecycle
```mermaid
flowchart LR
    A[Tenant/Owner submits issue] --> B[POST /api/maintenance]
    B --> C[Saved as Pending + Notify Owner]
    C --> D[SSE maintenance:created]
    D --> E[Owner/Staff assigns Staff]
    E --> F[PATCH status: In Progress / Completed]
    F --> G[resolution_date set + Notify Tenant + SSE maintenance:updated]
```

### Amenity Booking & Check-In/Out
```mermaid
flowchart LR
    A[User selects amenity, date, time] --> B[POST /api/bookings]
    B --> C[BEGIN + pg_advisory_xact_lock + FOR UPDATE]
    C --> D{Available & No Overlap?}
    D -- No --> E[ROLLBACK + 409 Conflict / 400]
    D -- Yes --> F[INSERT Booked + COMMIT + SSE booking:created]
    F --> G[Check-In / Check-Out / Cancel]
    G --> H[Upsert check_in_out + SSE booking:updated]
```

---

## PART 9 – Security Audit

| Severity | Finding | Location & Evidence | Risk & Remediation |
| :--- | :--- | :--- | :--- |
| **High** | Hardcoded JWT secret fallback | `server/index.js:L11` (`JWT_SECRET \|\| 'dev-secret-change-me'`) | If `JWT_SECRET` is unset in production, tokens can be forged. Fail startup in production if `JWT_SECRET` is missing. |
| **Medium** | Unauthenticated SSE stream | `server/index.js:L104-106` (`GET /api/events` has no `authMiddleware`) | Any client can subscribe to broadcast events (`maintenance:*`, `booking:*`, `payment:updated`, `notification:created`) containing names/descriptions. Pass a short-lived token or scoped cookie on SSE. |
| **Medium** | No rate limiting on auth/API | `server/index.js` | `/api/auth/login` and `/api/auth/register` have no rate limiter, enabling brute-force attempts. Add `express-rate-limit` before deployment. |
| **Low** | LocalStorage token storage | `client/src/lib/api.js:L8-16` | Bearer token in `localStorage` is readable by XSS. Acceptable for local Phase 1; prefer `httpOnly` Secure cookies in production. |
| **Low** | No HTTPS enforcement | Local `http://localhost:3000` / `:5000` | Traffic is unencrypted locally; enforce TLS/HTTPS in production. |
| **Pass** | SQL injection | `server/index.js`, `server/db.js` | All queries use `$1, $2` parameterized placeholders; `ensureDatabaseExists` sanitizes identifier quotes. |
| **Pass** | Password hashing | `server/db.js:L21-34` | `scryptSync` with 16-byte random salt and `timingSafeEqual`. |
| **Pass** | RBAC & IDOR | `server/index.js` | `register` forces `tenant`; `PATCH /api/maintenance/:id` requires `owner`/`staff`; booking actions & invoice payments verify ownership or `owner` role. |

---

## PART 10 – Testing and Quality Assurance

- **Executed Automated Backend Suite (`cd server; npm test`)**: **7/7 passed** in `864.97ms` (`0` failed, `0` skipped):
  1. `Auth login and /api/auth/me work for demo users` (`201.16ms`) — verifies login, `/api/auth/me`, and public registration role-forcing to `tenant`.
  2. `Units and staff endpoints return seeded ERD records` (`40.95ms`).
  3. `Maintenance lifecycle, unit default, and staff assignment complete within 2s` (`88.16ms`) — verifies `Pending` → `In Progress` → `Completed`, tenant `403` guard, and `< 2000ms` latency.
  4. `Amenity booking rejects overlapping slots with 409 and supports check-in/out within 2s` (`51.43ms`).
  5. `Dashboard and SSE /api/events endpoints respond cleanly` (`38.04ms`).
  6. `Booking cancel and Owner CRUD (units, tenancies, amenities) work end-to-end` (`83.87ms`).
  7. `Notifications, rent invoice idempotent payment, and analytics/CSV export work end-to-end` (`146.23ms`).
- **Frontend Build (`cd client; npm run build`)**: Passed on Next.js `15.5.29` (`14/14` routes compiled, exit code `0`).
- **Untested / Gaps**: No committed Playwright or Jest/RTL test suite inside `client/` (only ad-hoc Playwright runs were executed during development).

---

## PART 11 – Requirement Compliance Audit

| Requirement | Implementation | Status | Evidence | Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| Centralized property management | Multi-route Next.js app + Express + PostgreSQL | **Fully Implemented** | `client/src/app/**`, `server/index.js` | None |
| Maintenance request tracking | Create, assign staff, `Pending` → `In Progress` → `Completed` | **Fully Implemented** | `MaintenanceSection.js`, `maintenance/[id]/page.js` | None |
| Real-time status updates | Native SSE `/api/events` + `EventSource` | **Fully Implemented** | `server/sse.js`, `AppContext.js` | Add SSE auth for production |
| Tenant-owner/staff communication | Live dashboards + persistent notification bell/history | **Fully Implemented** | `notifications` table, `AppShell.js` | Optional external email/push |
| Amenity availability | Live `Available` / `Maintenance` status & cards | **Fully Implemented** | `amenities/page.js`, `AmenitySection.js` | None |
| Date/time booking | Date & time inputs + upcoming schedule list | **Fully Implemented** | `AmenitySection.js` | Optional slot-grid UI |
| Double-booking prevention | `pg_advisory_xact_lock` + `FOR UPDATE` + `409` | **Fully Implemented** | `server/index.js:L608-650`, `test.js` | None |
| Check-in/check-out | Dedicated `check_in_out` table + timestamps | **Fully Implemented** | `server/db.js:L134-139`, `AmenitySection.js` | None |
| Role-specific dashboards | Tailored Owner, Tenant, Staff views | **Fully Implemented** | `client/src/app/page.js` | None |
| Responsive web application | Tailwind responsive grids, mobile drawer & cards | **Fully Implemented** | `AppShell.js`, `MaintenanceSection.js` | None |
| Resolution target ≤48h & ≥90% rate | Tracked in `GET /api/analytics` & `DashboardCards` | **Fully Implemented** | `AnalyticsSection.js`, `server/index.js` | None |
| Zero booking conflicts | Verified by automated test | **Fully Implemented** | `server/test.js:L219-232` | None |
| Response time ≤2 seconds | Verified `< 200ms` in API tests | **Fully Implemented** | `server/test.js` (`864ms` total) | None |
| User satisfaction ≥4/5 | No rating/feedback table or UI | **Not Implemented** | Not present in `db.js` or `client/` | Add rating endpoint & UI |
| Live deployment | Local-only (`:3000`, `:5000`, `:5432`) | **Not Implemented** | Skipped per user request | Deploy to Vercel + Neon/Render |
| Technical documentation | `README.md` + this report | **Fully Implemented** | `README.md`, `PROPFLOW_COMPLETE_PROJECT_DOCUMENTATION.md` | None |

---

## PART 12 – Missing Features and Future Enhancements

### Essential Remaining (Phase 1 Assignment Gaps)
1. **Live Cloud Deployment**: Deploy `client/` (Vercel) and `server/` + PostgreSQL (Render/AWS/Neon).
2. **Tenant Satisfaction Rating (`≥ 4/5` KPI)**: Add a 1–5 rating submission on completed maintenance requests.

### Minor Technical Debt & Hardening
- Remove the unused role selector in `AuthView.js` registration UI (since backend enforces `'tenant'`).
- Add `authMiddleware` (via token/cookie) to `GET /api/events` and rate limiting to `/api/auth/*` before production.
- Add committed frontend unit/E2E tests in `client/`.

### Optional Phase 2 / Future Enhancements
- Real Stripe Checkout / PaymentIntent & webhook verification (replacing `SIM-` simulation).
- External email/SMS/Web Push notifications.
- Image attachments on maintenance requests.
- Native mobile apps (Android & iOS) and smart IoT lock integrations.

---

## PART 13 – Final Project Assessment

1. **Overall Maturity**: Solid, clean, production-structured local full-stack MVP with clear separation between `client/` and `server/`.
2. **Backend Assessment**: Well-structured Express monolith (`server/index.js`) with strong PostgreSQL concurrency handling (`pg_advisory_xact_lock`, `FOR UPDATE`, idempotency keys) and zero ORM overhead.
3. **Frontend Assessment**: Cohesive PropFlow design system across 12 dedicated App Router pages with persistent SSE state and accessible UI primitives.
4. **Database Assessment**: Normalized 11-table PostgreSQL schema with proper foreign keys, check constraints, and partial indexes.
5. **Security & Testing**: Strong password hashing, parameterized SQL, and solid RBAC/IDOR checks; `7/7` backend integration tests pass cleanly. Needs SSE auth, rate limiting, and `JWT_SECRET` enforcement before public deployment.
6. **Highest-Priority Next Tasks**: (1) Add tenant satisfaction rating (`≥ 4/5` KPI), (2) secure `/api/events` and enforce `JWT_SECRET`, (3) deploy live when ready.
