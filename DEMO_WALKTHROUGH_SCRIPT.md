# PropFlow — Live Demo & Video Walkthrough Script

**Live URLs**
- **Buy & Rent Portal (`PropFlow Homes`)**: https://propflow-platform-six.vercel.app/explore
- **Property Operations SaaS (`PropFlow`)**: https://propflow-platform-six.vercel.app
- **Backend API**: https://propflow-platform.onrender.com

*(Tip: Open `https://propflow-platform.onrender.com/api/health` 30 seconds before presenting so the Render Free instance is warm.)*

---

## Scene 1 — Introduction (0:00 – 0:30)
> **Screen:** Open `https://propflow-platform-six.vercel.app/explore`

**Script:**
> "Hi everyone — this is **PropFlow**, a real-time Property Rental, Maintenance, and Amenity Management Platform built with **Next.js 15, Express.js, and PostgreSQL (Neon)**, deployed on **Vercel and Render**.
>
> PropFlow separates public property discovery from internal property operations into two isolated portals:
> 1. **PropFlow Homes (`/explore`)** — a public Buy & Rent marketplace for customers and property owners.
> 2. **PropFlow Property SaaS (`/`)** — an operational workspace for owners, tenants, maintenance staff, and super admins."

---

## Scene 2 — Customer Journey on `/explore` (0:30 – 1:30)
> **Actions:**
> 1. Use the search bar and toggle **All Homes / For Rent / For Buy**.
> 2. Click **Details** on a property card (e.g., *Cedar Park Residences*) to show the WebP photo gallery, beds/baths/sqft, pricing, and owner contact info.
> 3. Click **Sign In** (or **Create Account**). Show **Google One Tap** / **Continue with Google**, or sign in with `explore.customer@demo.com` / `password123`.
> 4. Submit a **Rent** or **Buy** inquiry to the owner.

**Script:**
> "As a visitor on **PropFlow Homes**, I can search across cities and filter between rental and sale listings. Every card shows specs, transparent monthly rent or sale pricing, and direct owner contact details.
>
> Customers can sign up with **Google One Tap** or a verified email — fake and disposable domains are blocked via live DNS MX checks. Once signed in, I can send a Rent or Buy request directly to the property owner."

---

## Scene 3 — Property Owner Isolation & Automatic WebP Upload on `/explore` (1:30 – 2:30)
> **Actions:**
> 1. Sign out and sign in as **Explore Property Owner** (`explore.owner@demo.com` / `password123`).
> 2. Point out that the owner only sees **their own** listings (not other owners' properties).
> 3. Click **+ List Property**, fill in details, upload a `.png` or `.jpg` photo, and click **Publish Listing**.
> 4. Show **Edit** and **Delete** controls on the owner's card.

**Script:**
> "When a **Property Owner** logs into `/explore`, multi-tenant isolation ensures they only see, edit, and delete their own listings — never another owner's properties.
>
> When I upload property photos, the Express backend automatically rotates and converts every image to **WebP** using `sharp` and stores the binary directly in PostgreSQL (`property_images`), serving fast optimized galleries."

---

## Scene 4 — PropFlow Property SaaS: Tenant Workflow (2:30 – 3:45)
> **Actions:**
> 1. Click **Property SaaS →** in the top bar (lands cleanly on the SaaS Login screen — isolated session).
> 2. Sign in as **Tenant**: `tenant@demo.com` / `password123`.
> 3. Show **Overview** (assigned unit, maintenance stats, upcoming bookings, pending rent invoice).
> 4. Go to **Maintenance** → submit a new maintenance request with an optional image.
> 5. Go to **Bookings** → book an amenity slot (e.g., *Gym*), then try booking an overlapping time slot to show the **409 Conflict** protection, and click **Check In / Check Out**.
> 6. Go to **Rent Payments** → pay a pending invoice via the sandbox gateway.

**Script:**
> "Clicking **Property SaaS** takes us to the operations portal, which uses a completely separate session and user scope.
>
> Signing in as a **Tenant**, I see my assigned unit, pending rent invoices, and live request statuses. I can report a maintenance issue, book shared amenities with **zero double-booking** — PostgreSQL advisory locks reject overlapping slots with HTTP `409` — track check-in and check-out timestamps, and pay rent invoices idempotently."

---

## Scene 5 — PropFlow Property SaaS: Staff & Owner Real-Time Operations (3:45 – 5:00)
> **Actions:**
> 1. Sign out and sign in as **Staff**: `staff@demo.com` / `password123` → open a maintenance request → change status to **In Progress** / **Completed**.
> 2. Sign out and sign in as **Owner**: `owner@demo.com` / `password123`.
> 3. Show **Overview**, **Staff & Payroll** (staff list + UPI/cash/check payouts), **Analytics** (`<= 48h` SLA compliance, completion rate, amenity utilization, tenant satisfaction score `/5`, **Export CSV**).
> 4. *(Optional)* Sign back in as **Tenant** on a `Completed` request to submit a **1–5 star satisfaction rating**.

**Script:**
> "Designated **Staff** members only see their owner's queue and update repair statuses from *Pending* to *In Progress* to *Completed*, pushing real-time updates to tenants and owners over **Server-Sent Events (SSE)**.
>
> As an **Owner**, I manage units, tenants, and my own isolated staff roster including payroll payouts, and monitor key KPIs in **Analytics**: `<= 48h` SLA compliance, completion rate, amenity utilization, rent collection, and tenant satisfaction ratings — with one-click CSV export."

---

## Scene 6 — Super Admin & Wrap-Up (5:00 – 5:30)
> **Actions:**
> 1. Sign in as **Super Admin**: `admin@demo.com` / `password123`.
> 2. Show **Owner Management** (`/owners`) on SaaS and **Website Admin** on `/explore`.

**Script:**
> "Finally, the **Super Admin** manages property owner accounts on the SaaS side while remaining blocked from private owner financial/tenant data, and moderates public listings on `/explore`.
>
> Everything is backed by PostgreSQL with 16+ performance indexes, parameterized queries, and 18 automated integration tests. Thank you!"
