# PropFlow — Property Operations SaaS & Buy/Rent Marketplace

A full-stack **Real-Time Property Rental, Maintenance & Amenity Management Platform** paired with a standalone **Buy & Rent Property Marketplace** (`PropFlow Homes`).

---

## 1. Two Web Portals in One Platform

| Portal | URL | Purpose | Roles |
| :--- | :--- | :--- | :--- |
| **PropFlow Property SaaS** | `/` | End-to-end rental operations, maintenance tracking, amenity bookings, rent invoices, staff payroll, analytics, and real-time SSE notifications. | `super_admin`, `owner`, `tenant`, `staff` |
| **PropFlow Homes (Buy & Rent Website)** | `/explore` | Public property marketplace with WebP image galleries, owner contact details, Rent/Buy inquiries, and owner-isolated listing management. | Guest, Customer (`tenant`), Property Owner (`owner`), `super_admin` |

---

## 2. How to Use Both Web Applications

### A. PropFlow Property SaaS (`/`)
1. Open `http://localhost:3000/` and sign in with your account.
2. **Owner** (`owner@demo.com` / `password123`):
   - **Overview & Analytics**: View occupied units, open maintenance requests, SLA resolution time (target `<= 48h`), completion rate, rent collection, and export CSV reports.
   - **Units & Tenants**: Add units, register tenants (strictly isolated to your `owner_id`), and assign active leases.
   - **Staff & Payroll**: Register maintenance staff (optional UPI/bank details), assign maintenance requests, and issue/pay staff payouts (`UPI`, `CARD`, `NETBANKING`, `CASH`, `CHECK`).
   - **Maintenance & Amenities**: Update request status (`Pending` → `In Progress` → `Completed`), manage amenity availability (`Available` / `Maintenance`), and issue rent invoices.
3. **Tenant** (`tenant@demo.com` / `password123`):
   - View assigned unit & lease, submit maintenance requests (with optional image attachment), book amenities with real-time double-booking prevention (PostgreSQL advisory lock + HTTP `409`), check in/out, and pay rent invoices via the sandbox gateway with idempotency keys.
4. **Staff** (`staff@demo.com` / `password123`):
   - View assigned maintenance tasks and update statuses (`Pending`, `In Progress`, `Completed`) with live SSE updates.
5. **Super Admin** (`admin@demo.com` / `password123`):
   - Strictly scoped to **Owner Management** (`/owners`): create, view, and delete Property Owner accounts. Blocked (`403`) from private owner operational data.

### B. PropFlow Homes — Buy & Rent Website (`/explore`)
1. Open `http://localhost:3000/explore` (or click **Open Portal** on the SaaS login page).
2. **Guests & Customers**:
   - Search by city, property name, or owner; filter by **All Homes**, **For Rent**, or **For Buy**.
   - Click any property card or **Details** to view the WebP photo gallery, specs (bedrooms, bathrooms, sqft), pricing, and owner contact info (business email & phone).
   - **Sign Up** as a **Customer** (requires a popular email like `@gmail.com`/`@outlook.com` or a verified business domain with live DNS MX records — disposable/fake emails are rejected) and send **Rent** or **Buy** requests directly to the owner.
3. **Property Owners**:
   - **Sign Up** or **Sign In** as a **Property Owner**.
   - **Owner Isolation**: Owners only see, add, edit, and delete **their own** properties — never other owners' listings.
   - Click **+ List Property** to upload property details and up to 8 photos; all uploaded images are automatically converted to **WebP** (`sharp`) and stored as `BYTEA` in PostgreSQL (`property_images`).
4. **Super Admin**:
   - Sign in with the same Super Admin account (`admin@demo.com` / `password123`) and click **Website Admin** to monitor all listings, view customer inquiries, and moderate/remove listings.

### C. Demo Accounts (Email & Password)

| Role | Email (ID) | Password | Access |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@demo.com` | `password123` | Owner Management (`/owners`) & Website Admin (`/explore`) |
| **Property Owner (Main)** | `owner@demo.com` | `password123` | SaaS Operations (`/`) & Own Listings (`/explore`) |
| **Property Owner** | `elena.owner@demo.com` | `password123` | Own Listings & Operations (isolated) |
| **Property Owner** | `marcus.owner@demo.com` | `password123` | Own Listings & Operations (isolated) |
| **Property Owner** | `priya.owner@demo.com` | `password123` | Own Listings & Operations (isolated) |
| **Tenant / Customer** | `tenant@demo.com` | `password123` | Tenant Dashboard (`/`) & Rent/Buy Inquiries (`/explore`) |
| **Maintenance Staff** | `staff@demo.com` | `password123` | Staff Tasks & Maintenance Updates (`/`) |

---

## 3. Technology Stack & Architecture

- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS 3.4, native `fetch` + `EventSource` (SSE).
- **Backend**: Node.js, Express 4, `sharp` (automatic WebP conversion), Server-Sent Events (`/api/events`).
- **Database**: PostgreSQL (`pg` connection pool) with:
  - Transactional locking (`pg_advisory_xact_lock` + `FOR UPDATE`) for conflict-free amenity bookings and idempotent payments.
  - Multi-tenant `owner_id` isolation across properties, units, tenancies, maintenance, amenities, invoices, staff, and payouts.
  - 16+ B-tree, composite, and partial indexes in [server/db.js](server/db.js).

---

## 4. Local Setup & Verification

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ (database `property_platform`)

### Run Locally
```powershell
# 1. Backend
cd server
cp .env.example .env   # configure DATABASE_URL, JWT_SECRET, CLIENT_URL
npm install
npm run dev            # http://localhost:5000

# 2. Frontend
cd ../client
cp .env.example .env.local
npm install
npm run dev            # http://localhost:3000
```

### Tests & Build
- **Backend API & Security Suite** (`cd server; npm test`): **16 / 16** tests passing (auth, RBAC, WebP upload & DB serving, real-email MX validation, cross-owner IDOR protection, booking conflict `409`, idempotent payments, SSE).
- **Frontend Production Build** (`cd client; npm run build`): **17 / 17** Next.js routes compiled cleanly.

---

## 5. Deploying from a Private Repository

1. **Frontend (`client/`) → Vercel**: Connect your private GitHub repository via the Vercel GitHub App, set **Root Directory** to `client`, and set `NEXT_PUBLIC_API_URL` to your deployed backend URL.
2. **Backend (`server/`) → Render / Railway**: Connect the same private repo, set **Root Directory** to `server` (persistent Node server supports long-lived `/api/events` SSE streams), and configure `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_URL`.
3. **Database → Neon / Render PostgreSQL**: Provide `DATABASE_URL`; tables and indexes initialize automatically on startup.
