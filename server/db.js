const crypto = require('node:crypto');
const { Pool, Client } = require('pg');

const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/property_platform';

function getDatabaseUrl() {
  return process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
}

const dbUrl = getDatabaseUrl();
const needsSsl =
  dbUrl.includes('sslmode=require') ||
  (!dbUrl.includes('localhost') && !dbUrl.includes('127.0.0.1'));

const pool = new Pool({
  connectionString: dbUrl,
  ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash).split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

async function ensureDatabaseExists(connectionString) {
  const url = new URL(connectionString);
  const dbName = url.pathname.replace(/^\//, '');
  if (!dbName) return;

  const adminUrl = new URL(connectionString);
  adminUrl.pathname = '/postgres';

  const client = new Client({ connectionString: adminUrl.toString() });
  try {
    await client.connect();
    const safeDbName = `"${dbName.replace(/"/g, '""')}"`;
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE ${safeDbName}`);
      console.log(`Created PostgreSQL database "${dbName}".`);
    }
  } finally {
    await client.end().catch(() => {});
  }
}

async function createTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('tenant', 'owner', 'staff', 'super_admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check
      CHECK (role IN ('tenant', 'owner', 'staff', 'super_admin'));
    ALTER TABLE users ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS upi_id TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_account TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS portal TEXT NOT NULL DEFAULT 'saas';
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_portal_check;
    ALTER TABLE users ADD CONSTRAINT users_portal_check CHECK (portal IN ('saas', 'explore'));

    CREATE TABLE IF NOT EXISTS properties (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      listing_type TEXT NOT NULL DEFAULT 'Rent' CHECK (listing_type IN ('Rent', 'Buy', 'Rent & Buy')),
      monthly_rent_cents INTEGER NOT NULL DEFAULT 150000,
      sale_price_cents INTEGER,
      bedrooms INTEGER NOT NULL DEFAULT 2,
      bathrooms INTEGER NOT NULL DEFAULT 2,
      area_sqft INTEGER NOT NULL DEFAULT 1150,
      image_url TEXT,
      description TEXT,
      owner_phone TEXT
    );

    ALTER TABLE properties ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'Rent';
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS monthly_rent_cents INTEGER NOT NULL DEFAULT 150000;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS sale_price_cents INTEGER;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS bedrooms INTEGER NOT NULL DEFAULT 2;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS bathrooms INTEGER NOT NULL DEFAULT 2;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS area_sqft INTEGER NOT NULL DEFAULT 1150;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS image_url TEXT;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS description TEXT;
    ALTER TABLE properties ADD COLUMN IF NOT EXISTS owner_phone TEXT;

    CREATE TABLE IF NOT EXISTS property_inquiries (
      id SERIAL PRIMARY KEY,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      inquiry_type TEXT NOT NULL CHECK (inquiry_type IN ('Rent', 'Buy')),
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS property_images (
      id SERIAL PRIMARY KEY,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'image/webp',
      data BYTEA NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS units (
      id SERIAL PRIMARY KEY,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_number TEXT NOT NULL,
      floor INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (property_id, unit_number)
    );

    CREATE TABLE IF NOT EXISTS tenancies (
      id SERIAL PRIMARY KEY,
      unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      start_date DATE NOT NULL DEFAULT CURRENT_DATE,
      end_date DATE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS maintenance_requests (
      request_id SERIAL PRIMARY KEY,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
      tenant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issue_description TEXT NOT NULL,
      attachment_url TEXT,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
      created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      resolution_date TIMESTAMPTZ
    );

    ALTER TABLE maintenance_requests
      ADD COLUMN IF NOT EXISTS unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL;
    ALTER TABLE maintenance_requests
      ADD COLUMN IF NOT EXISTS attachment_url TEXT;
    ALTER TABLE maintenance_requests
      ADD COLUMN IF NOT EXISTS satisfaction_rating INTEGER CHECK (satisfaction_rating BETWEEN 1 AND 5);
    ALTER TABLE maintenance_requests
      ADD COLUMN IF NOT EXISTS satisfaction_feedback TEXT;

    CREATE TABLE IF NOT EXISTS maintenance_assignments (
      id SERIAL PRIMARY KEY,
      request_id INTEGER UNIQUE NOT NULL REFERENCES maintenance_requests(request_id) ON DELETE CASCADE,
      staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS amenities (
      id SERIAL PRIMARY KEY,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      amenity_name TEXT NOT NULL,
      availability_status TEXT NOT NULL DEFAULT 'Available'
    );

    CREATE TABLE IF NOT EXISTS amenity_bookings (
      id SERIAL PRIMARY KEY,
      amenity_id INTEGER NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
      property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      booking_date DATE NOT NULL,
      check_in_time TIME NOT NULL,
      check_out_time TIME NOT NULL,
      status TEXT NOT NULL DEFAULT 'Booked' CHECK (status IN ('Booked', 'Checked In', 'Checked Out', 'Cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS check_in_out (
      id SERIAL PRIMARY KEY,
      booking_id INTEGER UNIQUE NOT NULL REFERENCES amenity_bookings(id) ON DELETE CASCADE,
      checked_in_at TIMESTAMPTZ,
      checked_out_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      priority TEXT NOT NULL DEFAULT 'normal',
      message TEXT NOT NULL,
      linked_type TEXT,
      linked_id INTEGER,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS rent_invoices (
      id SERIAL PRIMARY KEY,
      tenancy_id INTEGER NOT NULL REFERENCES tenancies(id) ON DELETE CASCADE,
      unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
      tenant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      currency TEXT NOT NULL DEFAULT 'USD',
      due_date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid', 'Overdue')),
      idempotency_key TEXT UNIQUE,
      payment_method TEXT,
      payment_ref TEXT,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE rent_invoices
      ADD COLUMN IF NOT EXISTS payment_method TEXT;

    CREATE TABLE IF NOT EXISTS staff_payouts (
      id SERIAL PRIMARY KEY,
      staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      note TEXT NOT NULL DEFAULT 'Maintenance payout',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid')),
      payment_method TEXT,
      payment_ref TEXT,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_staff_payouts_staff_id
      ON staff_payouts (staff_id);

    CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
      ON notifications (user_id, created_at DESC)
      WHERE is_read = FALSE;
    CREATE INDEX IF NOT EXISTS idx_rent_invoices_tenant_id
      ON rent_invoices (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_rent_invoices_status
      ON rent_invoices (status);

    CREATE INDEX IF NOT EXISTS idx_users_owner_role
      ON users (owner_id, role);
    CREATE INDEX IF NOT EXISTS idx_users_portal
      ON users (portal, email);
    CREATE INDEX IF NOT EXISTS idx_properties_owner_id
      ON properties (owner_id);
    CREATE INDEX IF NOT EXISTS idx_property_images_property_id
      ON property_images (property_id);
    CREATE INDEX IF NOT EXISTS idx_units_property_id
      ON units (property_id);
    CREATE INDEX IF NOT EXISTS idx_tenancies_unit_id
      ON tenancies (unit_id);
    CREATE INDEX IF NOT EXISTS idx_tenancies_user_id
      ON tenancies (user_id);
    CREATE INDEX IF NOT EXISTS idx_maintenance_unit_id
      ON maintenance_requests (unit_id);
    CREATE INDEX IF NOT EXISTS idx_assignments_request_id
      ON maintenance_assignments (request_id);
    CREATE INDEX IF NOT EXISTS idx_assignments_staff_id
      ON maintenance_assignments (staff_id);
    CREATE INDEX IF NOT EXISTS idx_maintenance_property_status
      ON maintenance_requests (property_id, status);
    CREATE INDEX IF NOT EXISTS idx_maintenance_created_date
      ON maintenance_requests (created_date DESC, request_id DESC);
    CREATE INDEX IF NOT EXISTS idx_maintenance_tenant_id
      ON maintenance_requests (tenant_id);
    CREATE INDEX IF NOT EXISTS idx_amenities_property_id
      ON amenities (property_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_amenity_date_status
      ON amenity_bookings (amenity_id, booking_date, status)
      WHERE status != 'Cancelled';
    CREATE INDEX IF NOT EXISTS idx_bookings_active_date
      ON amenity_bookings (booking_date, status)
      WHERE status IN ('Booked', 'Checked In');
    CREATE INDEX IF NOT EXISTS idx_bookings_user_id
      ON amenity_bookings (user_id);
  `);
}

async function seedDatabase() {
  const passwordHash = hashPassword('password123');
  const demoUsers = [
    { name: 'Demo Tenant', email: 'tenant@demo.com', role: 'tenant' },
    { name: 'Demo Owner', email: 'owner@demo.com', role: 'owner' },
    { name: 'Super Admin', email: 'admin@demo.com', role: 'super_admin' },
    { name: 'Demo Staff', email: 'staff@demo.com', role: 'staff' },
    { name: 'Alex Rivera', email: 'alex.staff@demo.com', role: 'staff' },
    { name: 'Priya Nair', email: 'priya.staff@demo.com', role: 'staff' },
    { name: 'Marcus Chen', email: 'marcus.staff@demo.com', role: 'staff' },
    { name: 'Sofia Patel', email: 'sofia.staff@demo.com', role: 'staff' },
    { name: 'Daniel Brooks', email: 'daniel.staff@demo.com', role: 'staff' },
  ];

  for (const user of demoUsers) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [user.name, user.email, passwordHash, user.role]
    );
  }

  const ownerRes = await pool.query(`SELECT id FROM users WHERE email = 'owner@demo.com' LIMIT 1`);
  const ownerId = ownerRes.rows[0]?.id || null;

  if (ownerId) {
    await pool.query(
      `UPDATE users
       SET owner_id = $1
       WHERE owner_id IS NULL
         AND role IN ('tenant', 'staff')
         AND email LIKE '%@demo.com'`,
      [ownerId]
    );
  }

  let propertyRes = await pool.query(
    `SELECT id FROM properties WHERE name = 'Sunset Residences' LIMIT 1`
  );
  if (propertyRes.rowCount === 0) {
    propertyRes = await pool.query(
      `INSERT INTO properties (name, address, owner_id, listing_type, monthly_rent_cents, sale_price_cents, bedrooms, bathrooms, area_sqft, image_url, description, owner_phone)
       VALUES ('Sunset Residences', '100 Sunset Blvd, Austin, TX', $1, 'Rent & Buy', 150000, 38500000, 2, 2, 1150, '/properties/sunset.svg', 'Modern sunlit apartments with gym, pool, and clubhouse access.', '+1 (555) 234-5678')
       RETURNING id`,
      [ownerId]
    );
  } else {
    await pool.query(
      `UPDATE properties
       SET listing_type = COALESCE(NULLIF(listing_type, ''), 'Rent & Buy'),
           monthly_rent_cents = COALESCE(monthly_rent_cents, 150000),
           sale_price_cents = COALESCE(sale_price_cents, 38500000),
           image_url = COALESCE(image_url, '/properties/sunset.svg'),
           description = COALESCE(description, 'Modern sunlit apartments with gym, pool, and clubhouse access.'),
           owner_phone = COALESCE(owner_phone, '+1 (555) 234-5678')
       WHERE id = $1`,
      [propertyRes.rows[0].id]
    );
  }
  const propertyId = propertyRes.rows[0].id;

  const extraListings = [
    {
      name: 'Harborview Lofts',
      address: '420 Bayfront Ave, Seattle, WA',
      listing_type: 'Rent',
      monthly_rent_cents: 220000,
      sale_price_cents: null,
      bedrooms: 2,
      bathrooms: 2,
      area_sqft: 1280,
      image_url: '/properties/harbor.svg',
      description: 'Waterfront loft living with high ceilings, co-working lounge, and EV parking.',
      owner_phone: '+1 (555) 234-5678',
    },
    {
      name: 'Oakridge Villas',
      address: '88 Oakridge Lane, Denver, CO',
      listing_type: 'Buy',
      monthly_rent_cents: 0,
      sale_price_cents: 54000000,
      bedrooms: 3,
      bathrooms: 3,
      area_sqft: 1950,
      image_url: '/properties/oakridge.svg',
      description: 'Spacious 3-bedroom townhome with private garden patio and solar-ready roof.',
      owner_phone: '+1 (555) 234-5678',
    },
  ];
  for (const item of extraListings) {
    const exists = await pool.query(`SELECT id FROM properties WHERE name = $1 LIMIT 1`, [item.name]);
    if (exists.rowCount === 0) {
      await pool.query(
        `INSERT INTO properties (name, address, owner_id, listing_type, monthly_rent_cents, sale_price_cents, bedrooms, bathrooms, area_sqft, image_url, description, owner_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          item.name,
          item.address,
          ownerId,
          item.listing_type,
          item.monthly_rent_cents,
          item.sale_price_cents,
          item.bedrooms,
          item.bathrooms,
          item.area_sqft,
          item.image_url,
          item.description,
          item.owner_phone,
        ]
      );
    }
  }

  const amenityNames = ['Gym', 'Pool', 'Clubhouse'];
  for (const name of amenityNames) {
    const existing = await pool.query(
      `SELECT id FROM amenities WHERE property_id = $1 AND amenity_name = $2 LIMIT 1`,
      [propertyId, name]
    );
    if (existing.rowCount === 0) {
      await pool.query(
        `INSERT INTO amenities (property_id, amenity_name, availability_status)
         VALUES ($1, $2, 'Available')`,
        [propertyId, name]
      );
    }
  }

  for (const unit of [
    { unit_number: 'Unit 101', floor: 1 },
    { unit_number: 'Unit 102', floor: 1 },
  ]) {
    await pool.query(
      `INSERT INTO units (property_id, unit_number, floor)
       VALUES ($1, $2, $3)
       ON CONFLICT (property_id, unit_number) DO NOTHING`,
      [propertyId, unit.unit_number, unit.floor]
    );
  }

  const tenantRes = await pool.query(`SELECT id FROM users WHERE email = 'tenant@demo.com' LIMIT 1`);
  const unit101Res = await pool.query(
    `SELECT id FROM units WHERE property_id = $1 AND unit_number = 'Unit 101' LIMIT 1`,
    [propertyId]
  );
  if (tenantRes.rowCount > 0 && unit101Res.rowCount > 0) {
    const tenantId = tenantRes.rows[0].id;
    const unitId = unit101Res.rows[0].id;
    const existingTenancy = await pool.query(
      `SELECT id FROM tenancies WHERE unit_id = $1 AND user_id = $2 AND is_active = TRUE LIMIT 1`,
      [unitId, tenantId]
    );
    if (existingTenancy.rowCount === 0) {
      await pool.query(
        `INSERT INTO tenancies (unit_id, user_id, is_active) VALUES ($1, $2, TRUE)`,
        [unitId, tenantId]
      );
    }
  }

  const invoiceCount = await pool.query(`SELECT 1 FROM rent_invoices LIMIT 1`);
  if (invoiceCount.rowCount === 0) {
    const activeTenancy = await pool.query(
      `SELECT t.id AS tenancy_id, t.unit_id, t.user_id AS tenant_id
       FROM tenancies t
       JOIN users u ON u.id = t.user_id
       JOIN units un ON un.id = t.unit_id
       WHERE u.email = 'tenant@demo.com' AND un.unit_number = 'Unit 101' AND t.is_active = TRUE
       LIMIT 1`
    );
    if (activeTenancy.rowCount > 0) {
      const { tenancy_id, unit_id, tenant_id } = activeTenancy.rows[0];
      await pool.query(
        `INSERT INTO rent_invoices (tenancy_id, unit_id, tenant_id, amount_cents, currency, due_date, status)
         VALUES ($1, $2, $3, 150000, 'USD', CURRENT_DATE + INTERVAL '7 days', 'Pending')`,
        [tenancy_id, unit_id, tenant_id]
      );
    }
  }

  // Multi-owner portfolio seed (idempotent for fresh local or cloud DBs)
  const multiOwners = [
    {
      name: 'Elena Vance',
      email: 'elena.owner@demo.com',
      phone: '+1 (555) 310-4421',
      props: [
        { name: 'Cedar Park Residences', address: '215 Cedar Park Rd, Austin, TX', type: 'Rent & Buy', rent: 195000, sale: 43500000, bed: 2, bath: 2, sqft: 1340, img: '/properties/sunset.svg', desc: 'Sun-drenched corner residences near Cedar Park trails with private balconies and smart thermostats.' },
        { name: 'Barton Creek Townhomes', address: '504 Barton Creek Dr, Austin, TX', type: 'Buy', rent: 0, sale: 61500000, bed: 3, bath: 3, sqft: 2120, img: '/properties/oakridge.svg', desc: 'Contemporary 3-story townhomes with rooftop terrace, two-car garage, and greenbelt views.' },
      ],
      primaryProp: 'Cedar Park Residences',
      amenity: 'Cedar Park Clubhouse',
      units: [
        { number: '201', floor: 2, tenant: { name: 'Maya Lin', email: 'maya.tenant@demo.com' } },
        { number: '202', floor: 2, tenant: { name: 'Liam Carter', email: 'liam.tenant@demo.com' } },
      ],
      staff: [
        { name: 'Carlos Gomez', email: 'carlos.elena.staff@demo.com', upi: 'carlos@okaxis' },
        { name: 'Nadia Ali', email: 'nadia.elena.staff@demo.com', upi: 'nadia@okaxis' },
      ],
    },
    {
      name: 'Marcus Sterling',
      email: 'marcus.owner@demo.com',
      phone: '+1 (555) 489-7710',
      props: [
        { name: 'Emerald Bay Suites', address: '780 Pike St, Seattle, WA', type: 'Rent', rent: 265000, sale: null, bed: 2, bath: 2, sqft: 1410, img: '/properties/harbor.svg', desc: 'Downtown Seattle high-rise suites with concierge, sky lounge, and panoramic Puget Sound views.' },
      ],
      primaryProp: 'Emerald Bay Suites',
      amenity: 'Emerald Sky Lounge',
      units: [
        { number: '401', floor: 4, tenant: { name: 'Noah Bennett', email: 'noah.tenant@demo.com' } },
        { number: '402', floor: 4, tenant: { name: 'Ava Martinez', email: 'ava.tenant@demo.com' } },
      ],
      staff: [
        { name: 'Liam OConnor', email: 'liam.marcus.staff@demo.com', upi: 'liam@okhdfc' },
        { name: 'Chloe Kim', email: 'chloe.marcus.staff@demo.com', upi: 'chloe@okicici' },
      ],
    },
    {
      name: 'Priya Kapoor',
      email: 'priya.owner@demo.com',
      phone: '+1 (555) 622-9034',
      props: [
        { name: 'Highland Terrace Homes', address: '1420 Highland Ave, Denver, CO', type: 'Rent & Buy', rent: 230000, sale: 49500000, bed: 3, bath: 2, sqft: 1780, img: '/properties/oakridge.svg', desc: 'Brick-and-timber craftsman homes in LoHi with chef kitchen, fenced yard, and mountain views.' },
      ],
      primaryProp: 'Highland Terrace Homes',
      amenity: 'Highland Garden Patio',
      units: [
        { number: '501', floor: 1, tenant: { name: 'Zara Khan', email: 'zara.tenant@demo.com' } },
      ],
      staff: [
        { name: 'Rohan Mehta', email: 'rohan.priya.staff@demo.com', upi: 'rohan@oksbi' },
      ],
    },
  ];

  for (const o of multiOwners) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'owner') ON CONFLICT (email) DO NOTHING`,
      [o.name, o.email, passwordHash]
    );
    const oRes = await pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [o.email]);
    const oId = oRes.rows[0].id;

    for (const p of o.props) {
      const pExists = await pool.query(`SELECT id FROM properties WHERE name = $1 LIMIT 1`, [p.name]);
      if (pExists.rowCount === 0) {
        await pool.query(
          `INSERT INTO properties (name, address, owner_id, listing_type, monthly_rent_cents, sale_price_cents, bedrooms, bathrooms, area_sqft, image_url, description, owner_phone)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [p.name, p.address, oId, p.type, p.rent, p.sale, p.bed, p.bath, p.sqft, p.img, p.desc, o.phone]
        );
      }
    }

    const primRes = await pool.query(`SELECT id FROM properties WHERE name = $1 LIMIT 1`, [o.primaryProp]);
    const primId = primRes.rows[0]?.id;
    if (!primId) continue;

    for (const st of o.staff) {
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, owner_id, upi_id)
         VALUES ($1, $2, $3, 'staff', $4, $5)
         ON CONFLICT (email) DO UPDATE SET owner_id = EXCLUDED.owner_id`,
        [st.name, st.email, passwordHash, oId, st.upi]
      );
    }

    for (const u of o.units) {
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, owner_id)
         VALUES ($1, $2, $3, 'tenant', $4)
         ON CONFLICT (email) DO UPDATE SET owner_id = EXCLUDED.owner_id`,
        [u.tenant.name, u.tenant.email, passwordHash, oId]
      );
      const tRes = await pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [u.tenant.email]);
      const tId = tRes.rows[0].id;
      await pool.query(
        `INSERT INTO units (property_id, unit_number, floor) VALUES ($1, $2, $3) ON CONFLICT (property_id, unit_number) DO NOTHING`,
        [primId, u.number, u.floor]
      );
      const uRes = await pool.query(`SELECT id FROM units WHERE property_id = $1 AND unit_number = $2 LIMIT 1`, [primId, u.number]);
      const uId = uRes.rows[0].id;
      const activeT = await pool.query(`SELECT id FROM tenancies WHERE unit_id = $1 AND is_active = TRUE LIMIT 1`, [uId]);
      if (activeT.rowCount === 0) {
        await pool.query(`INSERT INTO tenancies (unit_id, user_id, is_active) VALUES ($1, $2, TRUE)`, [uId, tId]);
      }
    }

    const amExists = await pool.query(`SELECT id FROM amenities WHERE property_id = $1 AND amenity_name = $2 LIMIT 1`, [primId, o.amenity]);
    if (amExists.rowCount === 0) {
      await pool.query(`INSERT INTO amenities (property_id, amenity_name, availability_status) VALUES ($1, $2, 'Available')`, [primId, o.amenity]);
    }
  }

  // Sample maintenance requests (only if table is empty) for realistic SLA & rating KPIs
  const maintAny = await pool.query(`SELECT 1 FROM maintenance_requests LIMIT 1`);
  if (maintAny.rowCount === 0 && tenantRes.rowCount > 0 && unit101Res.rowCount > 0) {
    const tId = tenantRes.rows[0].id;
    const uId = unit101Res.rows[0].id;
    await pool.query(
      `INSERT INTO maintenance_requests (property_id, unit_id, tenant_id, issue_description, status, created_date, resolution_date, satisfaction_rating, satisfaction_feedback)
       VALUES
         ($1, $2, $3, 'Kitchen faucet leak repaired', 'Completed', NOW() - INTERVAL '18 hours', NOW() - INTERVAL '6 hours', 5, 'Very quick turnaround!'),
         ($1, $2, $3, 'AC filter replacement & cooling check', 'In Progress', NOW() - INTERVAL '4 hours', NULL, NULL, NULL),
         ($1, $2, $3, 'Balcony door latch adjustment', 'Pending', NOW() - INTERVAL '1 hour', NULL, NULL, NULL)`,
      [propertyId, uId, tId]
    );
  }

  // Dedicated Explore-portal demo accounts (isolated from PropFlow SaaS)
  for (const expUser of [
    { name: 'Explore Customer', email: 'explore.customer@demo.com', role: 'tenant' },
    { name: 'Explore Property Owner', email: 'explore.owner@demo.com', role: 'owner' },
  ]) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, portal)
       VALUES ($1, $2, $3, $4, 'explore')
       ON CONFLICT (email) DO UPDATE SET portal = 'explore'`,
      [expUser.name, expUser.email, passwordHash, expUser.role]
    );
  }
}

async function initDb() {
  const connectionString = getDatabaseUrl();
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    if (err.code === '3D000') {
      await ensureDatabaseExists(connectionString);
      await pool.query('SELECT 1');
    } else if (err.code === '28P01' || err.code === '28000') {
      console.error(
        'PostgreSQL authentication failed. Please update DATABASE_URL in server/.env with your local PostgreSQL username and password.'
      );
      throw err;
    } else {
      console.error(`PostgreSQL connection failed (${err.code || err.message}). Check DATABASE_URL in server/.env.`);
      throw err;
    }
  }

  await createTables();
  await seedDatabase();
}

module.exports = {
  pool,
  initDb,
  hashPassword,
  verifyPassword,
};
