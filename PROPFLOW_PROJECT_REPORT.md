# PropFlow — Detailed Project Report

**Project:** PropFlow — Real-Time Property Rental, Maintenance & Amenity Management Platform  
**Live SaaS Frontend (Vercel):** https://propflow-platform-six.vercel.app  
**Live Buy & Rent Portal (Vercel):** https://propflow-platform-six.vercel.app/explore  
**Live Backend API (Render):** https://propflow-platform.onrender.com/api/health  
**Source Repository (GitHub — Private):** https://github.com/MirzaOB/propflow-platform  
**Database & Realtime:** Neon PostgreSQL (`propflow`) + Server-Sent Events (`/api/events`)  

---

## 1. Executive Summary

PropFlow is a full-stack, responsive property operations SaaS and public Buy & Rent marketplace designed for property owners, tenants, maintenance staff, prospective customers, and super administrators. It solves manual rental coordination delays by centralizing unit/tenancy records, real-time maintenance request tracking (`Pending` → `In Progress` → `Completed`), conflict-free shared amenity scheduling with check-in/check-out timestamps, simulated rent & staff payroll gateways, SLA analytics, and direct property discovery with automatic WebP media optimization.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS 3.4 (Teal & Slate theme), Inline SVG Icons, React Context (`AppContext`), `EventSource` (SSE), Google Identity Services (One Tap) |
| **Backend** | Node.js, Express 4, `pg` connection pool, `sharp` (automatic WebP pipeline), `express-rate-limit`, Node `crypto` (`scrypt` + HMAC-SHA256 JWT), Server-Sent Events |
| **Database** | PostgreSQL 18 (Neon) with 14 relational tables and 16+ B-tree, composite, and partial indexes (`server/db.js`) |
| **Hosting & CI** | Vercel (`client/`), Render (`server/` via `render.yaml`), Neon (`propflow`), GitHub (`main` auto-deploy) |

---

## 3. Core Architecture & System Design

```text
Client (Next.js 15 App Router on Vercel)
  ├── PropFlow SaaS Portal (/): Overview, Properties, Units, Tenants, Staff,
  │     Maintenance, Amenities, Bookings, Payments, Analytics, Notifications, Owners, Settings
  ├── PropFlow Homes (/explore): Public Buy & Rent Marketplace + Website Admin
  └── Separate Browser Sessions (prop_platform_token vs prop_explore_token) + SSE
          │
          ▼ HTTPS + CORS
Backend API (Express 4 on Render)
  ├── /api/auth/* & /api/public/* (scrypt + JWT + Email MX/Allowlist + Google One Tap)
  ├── /api/properties & /api/property-images/:id (Owner CRUD + Sharp WebP -> BYTEA)
  ├── /api/units, /api/tenancies, /api/tenants, /api/staff (Owner-isolated CRUD)
  ├── /api/maintenance & /api/uploads (Lifecycle, staff assignment, 1-5★ rating)
  ├── /api/amenities & /api/bookings (pg_advisory_xact_lock + check-in/out)
  ├── /api/payments/* (Idempotent rent invoices + staff payroll payouts)
  ├── /api/analytics & /api/notifications & /api/events (Scoped SSE + CSV export)
  └── /api/admin/owners (Super Admin owner management only)
          │
          ▼ pg Pool (Parameterized SQL + Transactions)
Neon PostgreSQL (propflow)
```

### Key Database Tables (`server/db.js`)
- **`users`:** Role-based accounts (`tenant`, `owner`, `staff`, `super_admin`), `portal` isolation (`saas` vs `explore`), `owner_id` scoping, and optional staff `upi_id` / `bank_account`.
- **`properties` & `property_images`:** Rental/sale listings with owner business contact details (`owner_phone`) and WebP binary image storage (`BYTEA`).
- **`property_inquiries`:** Customer Rent/Buy contact requests linked to properties and owners.
- **`units` & `tenancies`:** Property units and active/historical tenant lease assignments.
- **`maintenance_requests` & `maintenance_assignments`:** Issue lifecycle (`Pending`, `In Progress`, `Completed`), image attachments, resolution timestamps, staff assignments, and `1–5` satisfaction ratings.
- **`amenities`, `amenity_bookings`, & `check_in_out`:** Shared facilities, non-overlapping date/time reservations, and check-in/check-out audit timestamps.
- **`rent_invoices`, `staff_payouts`, & `notifications`:** Idempotent rent billing, staff payroll records (`UPI`, `CARD`, `NETBANKING`, `CASH`, `CHECK`), and real-time user notifications.

---

## 4. Implemented Features & Security Controls

### A. Portal Isolation, Email Validation & Google One Tap
- **Strict SaaS vs. Explore Isolation:** Users are tagged with `portal` (`'saas'` or `'explore'`) in PostgreSQL, receive scoped JWTs (`scope: 'saas'` vs `scope: 'explore'`), and use separate `localStorage` keys (`prop_platform_token` vs `prop_explore_token`). Explore accounts are blocked (`403`) from SaaS workspace APIs, and SaaS tenant/staff/owner accounts are blocked from `/explore` login (`super_admin` retains moderation access on both).
- **Popular & Business Email Verification (`server/index.js`):** Public registration allows popular mail providers (`gmail.com`, `outlook.com`, `yahoo.com`, `icloud.com`, `proton.me`, etc.) and verified business domains passing live DNS `MX` record lookups, rejecting disposable/fake domains with `400`.
- **Google One Tap Sign-In (`/explore`):** Integrated Google Identity Services (`POST /api/public/google`) verifying ID tokens via Google's `tokeninfo` endpoint with `GOOGLE_CLIENT_ID` audience enforcement.
- **Rate Limiting & Password Security:** Passwords hashed with salted `crypto.scryptSync`; auth routes protected by `express-rate-limit` (`authLimiter`); `authMiddleware` + cross-owner IDOR checks enforce `owner_id` boundaries across every mutation endpoint.

### B. Conflict-Free Amenity Bookings & Sandbox Payment Gateways
- **Zero Double-Booking (`server/index.js`):** `POST /api/bookings` acquires `pg_advisory_xact_lock(amenity_id)` and locks existing rows inside a transaction, returning HTTP `409` on any overlapping time slot.
- **Idempotent Rent & Staff Payout Gateways:** Tenants pay rent invoices (`Idempotency-Key` protected, `SIM-*` refs) and owners settle staff payouts via `UPI`, `CARD`, `NETBANKING`, `CASH`, or `CHECK` (with both success and simulated `402` failure paths).

### C. Dashboards, KPIs & Automatic WebP Media Pipeline
- **KPI Tracking & Analytics (`/analytics`):** Tracks `<= 48h` SLA compliance, completion rate, average resolution hours, amenity utilization, rent collection totals, and `1–5` tenant satisfaction ratings, with one-click CSV export.
- **Automatic WebP Conversion (`/explore`):** Property owners upload up to 8 images per listing; `sharp` automatically rotates and converts every photo to `.webp` (`quality: 82`) and stores it in PostgreSQL `property_images`.
- **Scoped Real-Time Updates (`/api/events`):** Authenticated SSE stream delivers `maintenance:*`, `booking:*`, `amenity:updated`, `notification:created`, and `payment:updated` events scoped to matching `user_id` / `owner_id`.

### D. Responsive UI & Brand System
- **Consistent SaaS Shell & Standalone Marketplace:** Collapsible desktop sidebar and mobile navigation drawer (`AppShell.js`), standalone marketplace hero/cards/modals (`explore/page.js`), and legal compliance footers (`LegalFooter.js`).
- **Design Palette:** Deep Teal (`#0F766E`), Bright Teal (`#14B8A6`), Ocean Blue (`#0369A1`), Soft Mint (`#F0FDFA`), and Slate (`#0F172A`) with single-weight inline SVG icons.

---

## 5. Verification Summary

- **Backend Integration & Security Suite (`cd server; npm test`):** **18 / 18** tests passing (auth/RBAC, multi-tenant `owner_id` isolation, cross-owner IDOR protection, portal isolation, email MX/allowlist rejection, `sharp` WebP DB storage, `409` booking conflicts, idempotent payments, maintenance rating + analytics, password change, and authenticated SSE).
- **Frontend Production Build (`cd client; npm run build`):** Exits `0`, compiling all **17** Next.js routes cleanly.
- **Live Cloud Verification:** Verified HTTP `200` on `https://propflow-platform-six.vercel.app/explore`, HTTP `200` (`ok: true`) on `https://propflow-platform.onrender.com/api/health`, CORS `Access-Control-Allow-Origin` header matching Vercel, and **7 properties / 22 users** seeded in Neon PostgreSQL (`propflow`).

---

## 6. Repository Documentation Map

- [README.md](README.md) — Setup, demo credentials, and usage guide for both web portals
- [DEMO_WALKTHROUGH_SCRIPT.md](DEMO_WALKTHROUGH_SCRIPT.md) — 6-scene live presentation & video walkthrough script
- [PROPFLOW_COMPLETE_PROJECT_DOCUMENTATION.md](PROPFLOW_COMPLETE_PROJECT_DOCUMENTATION.md) — Deep technical architecture, API, and schema reference
- [render.yaml](render.yaml) — Render Blueprint configuration for the Express + SSE backend
