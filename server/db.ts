import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

const dbPathEnv = process.env.SAL7LYY_DB_PATH?.trim();
const resolvedDbPath = dbPathEnv
  ? path.resolve(process.cwd(), dbPathEnv)
  : path.resolve(process.cwd(), 'data', 'sal7lyy.db');

fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

export const db = new DatabaseSync(resolvedDbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Customer','Technician','SuperAdmin','OperationsManager','Dispatcher','CustomerSupport','BranchManager')),
      gender TEXT DEFAULT 'male',
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_codes (
      id TEXT PRIMARY KEY,
      target TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      consumed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      governorate_ar TEXT NOT NULL,
      governorate_en TEXT NOT NULL,
      address_ar TEXT NOT NULL,
      address_en TEXT NOT NULL,
      phone TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','planned','inactive')) DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coverage_areas (
      id TEXT PRIMARY KEY,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      governorate_ar TEXT NOT NULL,
      governorate_en TEXT NOT NULL,
      city_ar TEXT NOT NULL,
      city_en TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      radius_km REAL NOT NULL DEFAULT 15,
      status TEXT NOT NULL CHECK(status IN ('active','planned','suspended')) DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      icon_name TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      base_price_egp REAL NOT NULL,
      inspection_fee_egp REAL NOT NULL DEFAULT 0,
      estimated_minutes INTEGER NOT NULL DEFAULT 60,
      warranty_days INTEGER NOT NULL DEFAULT 30,
      supports_commercial INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customer_addresses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('residential','commercial')),
      organization_type TEXT,
      governorate TEXT NOT NULL,
      city TEXT NOT NULL,
      street_address TEXT NOT NULL,
      building_floor TEXT,
      lat REAL,
      lng REAL,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS technicians (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      branch_id TEXT REFERENCES branches(id),
      specialty_category_id TEXT REFERENCES service_categories(id),
      technician_type TEXT NOT NULL DEFAULT 'verified',
      experience_years INTEGER NOT NULL DEFAULT 2,
      bio_ar TEXT,
      bio_en TEXT,
      national_id_last4 TEXT,
      approval_status TEXT NOT NULL CHECK(approval_status IN ('pending','under_review','approved','rejected','suspended')) DEFAULT 'pending',
      is_available INTEGER NOT NULL DEFAULT 1,
      working_hours TEXT NOT NULL DEFAULT '09:00 - 21:00',
      commission_rate REAL NOT NULL DEFAULT 0.20,
      rating_avg REAL NOT NULL DEFAULT 0,
      completed_jobs_count INTEGER NOT NULL DEFAULT 0,
      academy_graduate INTEGER NOT NULL DEFAULT 0,
      payout_method TEXT DEFAULT 'instapay_or_bank',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS maintenance_requests (
      id TEXT PRIMARY KEY,
      reference_code TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES users(id),
      category_id TEXT NOT NULL REFERENCES service_categories(id),
      service_id TEXT REFERENCES services(id),
      branch_id TEXT REFERENCES branches(id),
      assigned_technician_id TEXT REFERENCES technicians(id),
      property_type TEXT NOT NULL CHECK(property_type IN ('residential','commercial')) DEFAULT 'residential',
      commercial_segment TEXT,
      governorate TEXT NOT NULL,
      city TEXT NOT NULL,
      street_address TEXT NOT NULL,
      lat REAL,
      lng REAL,
      issue_description TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_time_slot TEXT NOT NULL,
      urgency TEXT NOT NULL CHECK(urgency IN ('standard','urgent')) DEFAULT 'standard',
      pricing_mode TEXT NOT NULL CHECK(pricing_mode IN ('fixed_dispatch','quotation')) DEFAULT 'fixed_dispatch',
      status TEXT NOT NULL,
      agreed_price_egp REAL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS request_status_history (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor_user_id TEXT REFERENCES users(id),
      actor_role TEXT NOT NULL,
      reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      technician_id TEXT NOT NULL REFERENCES technicians(id),
      amount_egp REAL NOT NULL,
      estimated_hours REAL NOT NULL DEFAULT 1.5,
      notes TEXT,
      status TEXT NOT NULL CHECK(status IN ('pending','accepted','rejected','expired')) DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_reports (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      technician_id TEXT NOT NULL REFERENCES technicians(id),
      inspection_notes TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      spare_parts_json TEXT NOT NULL DEFAULT '[]',
      labor_fee_egp REAL NOT NULL DEFAULT 0,
      parts_total_egp REAL NOT NULL DEFAULT 0,
      total_estimate_egp REAL NOT NULL DEFAULT 0,
      customer_approved INTEGER NOT NULL DEFAULT 0,
      completion_notes TEXT,
      customer_signature_name TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      request_id TEXT NOT NULL UNIQUE REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id),
      subtotal_egp REAL NOT NULL,
      parts_egp REAL NOT NULL DEFAULT 0,
      tax_egp REAL NOT NULL DEFAULT 0,
      total_egp REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('issued','paid','refunded','void')) DEFAULT 'issued',
      issued_at TEXT NOT NULL,
      paid_at TEXT
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      idempotency_key TEXT NOT NULL UNIQUE,
      method TEXT NOT NULL CHECK(method IN ('cash','card','wallet','bank_transfer')),
      provider TEXT NOT NULL DEFAULT 'cash_on_completion',
      provider_ref TEXT,
      amount_egp REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','confirmed','refunded','failed')) DEFAULT 'pending',
      created_at TEXT NOT NULL,
      confirmed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS warranties (
      id TEXT PRIMARY KEY,
      warranty_code TEXT NOT NULL UNIQUE,
      request_id TEXT NOT NULL UNIQUE REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id),
      service_name_ar TEXT NOT NULL,
      service_name_en TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 30,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','claimed','expired','void')) DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS warranty_claims (
      id TEXT PRIMARY KEY,
      warranty_id TEXT NOT NULL REFERENCES warranties(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id),
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('submitted','under_review','approved','resolved','rejected')) DEFAULT 'submitted',
      resolution_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      ticket_code TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id),
      request_id TEXT REFERENCES maintenance_requests(id),
      category TEXT NOT NULL CHECK(category IN ('complaint','inquiry','billing','warranty','technical')),
      subject TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('open','in_progress','resolved','closed')) DEFAULT 'open',
      priority TEXT NOT NULL CHECK(priority IN ('normal','high')) DEFAULT 'normal',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id),
      sender_role TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academy_courses (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      category_ar TEXT NOT NULL,
      category_en TEXT NOT NULL,
      level TEXT NOT NULL CHECK(level IN ('beginner','intermediate','advanced')),
      duration_weeks INTEGER NOT NULL,
      branch_name_ar TEXT NOT NULL,
      branch_name_en TEXT NOT NULL,
      summary_ar TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      curriculum_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS academy_enrollments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES academy_courses(id) ON DELETE CASCADE,
      applicant_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      governorate TEXT NOT NULL,
      experience_level TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL CHECK(status IN ('applied','interview','enrolled','graduated','rejected')) DEFAULT 'applied',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id TEXT PRIMARY KEY,
      question_ar TEXT NOT NULL,
      question_en TEXT NOT NULL,
      answer_ar TEXT NOT NULL,
      answer_en TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      body_ar TEXT NOT NULL,
      body_en TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS technician_reviews (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      technician_id TEXT NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      punctuality_rating INTEGER NOT NULL CHECK(punctuality_rating BETWEEN 1 AND 5),
      quality_rating INTEGER NOT NULL CHECK(quality_rating BETWEEN 1 AND 5),
      comment TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      request_id TEXT REFERENCES maintenance_requests(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_requests_customer ON maintenance_requests(customer_id);
    CREATE INDEX IF NOT EXISTS idx_requests_tech ON maintenance_requests(assigned_technician_id);
    CREATE INDEX IF NOT EXISTS idx_requests_status ON maintenance_requests(status);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reviews_tech ON technician_reviews(technician_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_chat_channel ON chat_messages(channel_id, created_at ASC);
  `);
}

export function seedCatalogIfEmpty(): void {
  const now = new Date().toISOString();
  const catCount = (db.prepare('SELECT COUNT(*) as c FROM service_categories').get() as { c: number }).c;
  if (catCount > 0) return;

  // Branches (Verified active: Asyut, Sohag, New Valley; Planned expansion: Qena, Minya, Luxor)
  const insertBranch = db.prepare(`
    INSERT INTO branches (id, code, name_ar, name_en, governorate_ar, governorate_en, address_ar, address_en, phone, lat, lng, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertBranch.run('br-asyut', 'ASY-01', 'فرع أسيوط الرئيسي', 'Asyut Headquarters', 'أسيوط', 'Asyut', 'ش الجلاء بجوار مستشفى العقاد، أسيوط', 'Al-Galaa St. next to Al-Akkad Hospital, Asyut', '01505820795', 27.1809, 31.1837, 'active', now);
  insertBranch.run('br-sohag', 'SOH-01', 'فرع سوهاج', 'Sohag Branch', 'سوهاج', 'Sohag', 'مدينة سوهاج، محافظة سوهاج', 'Sohag City, Sohag Governorate', '01505820795', 26.5569, 31.6948, 'active', now);
  insertBranch.run('br-newvalley', 'WGD-01', 'فرع الوادي الجديد', 'New Valley Branch', 'الوادي الجديد', 'New Valley', 'الخارجة، الوادي الجديد', 'Al-Kharga, New Valley Governorate', '01505820795', 25.4390, 30.5586, 'active', now);
  insertBranch.run('br-qena', 'QEN-01', 'فرع قنا (توسع قريب)', 'Qena Branch (Upcoming)', 'قنا', 'Qena', 'قنا — قريباً', 'Qena — Expansion Scheduled', '01505820795', 26.1551, 32.7160, 'planned', now);
  insertBranch.run('br-minya', 'MIN-01', 'فرع المنيا (توسع قريب)', 'Minya Branch (Upcoming)', 'المنيا', 'Minya', 'المنيا — قريباً', 'Minya — Expansion Scheduled', '01505820795', 28.0871, 30.7618, 'planned', now);

  const insertCov = db.prepare(`
    INSERT INTO coverage_areas (id, branch_id, governorate_ar, governorate_en, city_ar, city_en, lat, lng, radius_km, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCov.run('cov-1', 'br-asyut', 'أسيوط', 'Asyut', 'مدينة أسيوط وحي شرق وغرب', 'Asyut City (East & West)', 27.1809, 31.1837, 18, 'active');
  insertCov.run('cov-2', 'br-asyut', 'أسيوط', 'Asyut', 'أسيوط الجديدة ومنفلوط', 'New Asyut & Manfalut', 27.2550, 31.2800, 22, 'active');
  insertCov.run('cov-3', 'br-sohag', 'سوهاج', 'Sohag', 'مدينة سوهاج وحي الكوثر', 'Sohag City & Al-Kawthar', 26.5569, 31.6948, 20, 'active');
  insertCov.run('cov-4', 'br-newvalley', 'الوادي الجديد', 'New Valley', 'الخارجة', 'Al-Kharga', 25.4390, 30.5586, 25, 'active');
  insertCov.run('cov-5', 'br-qena', 'قنا', 'Qena', 'مدينة قنا', 'Qena City', 26.1551, 32.7160, 15, 'planned');
  insertCov.run('cov-6', 'br-minya', 'المنيا', 'Minya', 'مدينة المنيا', 'Minya City', 28.0871, 30.7618, 15, 'planned');

  // 6 Verified Official Service Categories from sal7lyy.net
  const insertCat = db.prepare(`
    INSERT INTO service_categories (id, slug, name_ar, name_en, description_ar, description_en, icon_name, image_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertCat.run('cat-electricity', 'electricity', 'الكهرباء', 'Electrical', 'تأسيس وصيانة الكهرباء، لوحات المفاتيح، الإضاءة، وحل مشاكل الأحمال والماس الكهربائي.', 'Full electrical diagnostics, breaker panels, switchboards, lighting, and load balancing.', 'Zap', '/assets/images/services/serv-4.jpg', 1);
  insertCat.run('cat-plumbing', 'plumbing', 'السباكة', 'Plumbing', 'إصلاح تسربات المياه، تركيب الخلاطات والشطافات، صيانة مواتير المياه والفلاتر.', 'Leak detection, mixer and bidet installations, water booster pumps, and filter servicing.', 'Droplets', '/assets/images/services/serv-2.jpg', 2);
  insertCat.run('cat-ac', 'air-conditioning', 'التكييفات', 'Air Conditioning', 'تنظيف وغسيل التكييفات، شحن الفريون، صيانة الأعطال، والفك والتركيب.', 'AC deep cleaning, refrigerant charging, compressor repair, and unit relocation.', 'Wind', '/assets/images/services/airconditioner.jpeg', 3);
  insertCat.run('cat-carpentry', 'carpentry', 'النجارة', 'Carpentry', 'تصليح الأبواب والشبابيك، تركيب الكوالين والأبواب المصفحة، وصيانة الأثاث.', 'Doors, windows, armored door locks, cabinet hinges, and bespoke furniture repairs.', 'Hammer', '/assets/images/services/serv-1.jpg', 4);
  insertCat.run('cat-alumetal', 'alumetal', 'الألوميتال', 'Alumetal', 'صيانة وتفصيل شبابيك وأبواب الألوميتال، تغيير السكك والعجل والزجاج.', 'Aluminum window and door alignment, rollers, tracks, weather sealing, and glass replacement.', 'Grid', '/assets/images/services/serv-3.jpg', 5);
  insertCat.run('cat-appliances', 'satellite-appliances', 'الدش والأجهزة الكهربائية', 'Satellite & Appliances', 'تركيب وضبط أطباق وعدسات الدش، وصيانة الشاشات والغسالات والثلاجات والسخانات.', 'Satellite dish & LNB alignment plus repair of TVs, washers, refrigerators, and water heaters.', 'Tv', '/assets/images/services/repairtv.jpeg', 6);

  // Catalog Services (Fixed centralized base pricing — marked configurable in admin)
  const insertSvc = db.prepare(`
    INSERT INTO services (id, category_id, slug, name_ar, name_en, description_ar, description_en, base_price_egp, inspection_fee_egp, estimated_minutes, warranty_days, supports_commercial, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 30, 1, 1)
  `);
  insertSvc.run('svc-elec-switches', 'cat-electricity', 'electrical-switches-outlets', 'تغيير وصيانة مفاتيح وبرايز الكهرباء', 'Switches & Outlets Repair', 'فحص الدائرة الكهربائية واستبدال المفاتيح والبرايز التالفة بقطع أصلية.', 'Circuit check and replacement of damaged switches or outlets with original parts.', 180, 0, 45);
  insertSvc.run('svc-elec-panel', 'cat-electricity', 'breaker-panel-diagnostics', 'فحص وصيانة لوحة المفاتيح الأوتوماتيك', 'Breaker Panel Diagnostics', 'كشف أعطال القواطع والأحمال الزائدة وإعادة توزيع الفازات بأمان.', 'Main breaker inspection, load balancing, and short-circuit fault isolation.', 320, 0, 90);
  insertSvc.run('svc-plumb-mixer', 'cat-plumbing', 'faucet-mixer-shattaf', 'تركيب وصيانة الخلاطات والشطافات', 'Faucet Mixer & Bidet Service', 'فك وتركيب أو إصلاح خلاطات الحمام والمطبخ والشطاف مع اختبار ضغط المياه.', 'Install or repair bathroom/kitchen mixers and bidet sprays with pressure testing.', 200, 0, 50);
  insertSvc.run('svc-plumb-motor', 'cat-plumbing', 'water-motor-filter-service', 'صيانة مواتير المياه وفلاتر الشرب', 'Water Pump & Filter Maintenance', 'صيانة مواتير رفع المياه، ضبط الأوتوماتيك، وتغيير شمعات الفلاتر.', 'Booster pump calibration, pressure switch repair, and multi-stage filter replacement.', 260, 0, 75);
  insertSvc.run('svc-ac-clean', 'cat-ac', 'ac-cleaning-recharge', 'غسيل وتنظيف التكييف وشحن الفريون', 'AC Deep Cleaning & Recharge', 'غسيل كامل للوحدة الداخلية والخارجية مع فحص ضغط الفريون وتنظيف الصرف.', 'Indoor/outdoor coil wash, drain line flush, and refrigerant pressure verification.', 350, 0, 90);
  insertSvc.run('svc-ac-install', 'cat-ac', 'ac-installation-relocation', 'فك وتركيب وصيانة التكييفات', 'AC Installation & Fault Repair', 'فك وتركيب أو إصلاح أعطال الكومبريسور والكارته بأعلى معايير الأمان.', 'Full unit relocation, PCB diagnostics, and compressor servicing.', 650, 0, 150);
  insertSvc.run('svc-carp-door', 'cat-carpentry', 'armored-door-locks-carpentry', 'صيانة الأبواب المصفحة والكوالين', 'Armored Door & Lock Repair', 'ضبط المفصلات، تغيير الكوالين والسلندرات، وإصلاح الأبواب الخشبية.', 'Hinge alignment, armored lock cylinder replacement, and wooden door refurbishment.', 240, 0, 60);
  insertSvc.run('svc-alum-track', 'cat-alumetal', 'alumetal-rollers-sealing', 'صيانة شبابيك الألوميتال وتغيير العجل', 'Alumetal Window & Track Service', 'تغيير عجل وسكك الألوميتال وعزل الأتربة والضوضاء.', 'Track cleaning, roller replacement, handle alignment, and acoustic weatherstripping.', 220, 0, 60);
  insertSvc.run('svc-sat-dish', 'cat-appliances', 'satellite-dish-lnb', 'تركيب وضبط طبق وعدسة الدش', 'Satellite Dish & LNB Alignment', 'ضبط إشارة الأقمار الصناعية وتغيير العدسات والأسلاك بدقة.', 'Precision signal alignment, LNB swap, and coaxial cabling.', 170, 0, 45);
  insertSvc.run('svc-app-repair', 'cat-appliances', 'home-appliance-repair', 'صيانة الشاشات والأجهزة الكهربائية', 'Appliances & TV Repair', 'كشف وإصلاح أعطال الشاشات والغسالات والثلاجات والسخانات مع ضمان 30 يوم.', 'Diagnostics and repair for TVs, washing machines, refrigerators, and heaters.', 300, 0, 90);

  // FAQs grounded in verified Sal7lyy policies
  const insertFaq = db.prepare(`
    INSERT INTO faqs (id, question_ar, question_en, answer_ar, answer_en, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `);
  insertFaq.run('faq-1', 'هل المعاينة مجانية أم بمقابل؟', 'Is the inspection free of charge?', 'توفر صلحلي معاينة مجانية لتحديد العطل بدقة وإبلاغك بالسعر المحدد والثابت قبل بدء العمل.', 'Sal7lyy provides a free on-site inspection to diagnose the issue and confirm the fixed centralized price before work begins.', 1);
  insertFaq.run('faq-2', 'كيف يتم تحديد سعر الصيانة؟', 'How is maintenance pricing determined?', 'الأسعار محددة وثابتة من خلال نظام التسعير المركزي في صلحلي وليست خاضعة لتقدير شخصي من الفني، وتظهر في الفاتورة الرسمية.', 'Prices are centrally fixed by Sal7lyy rather than set arbitrarily by individual technicians, and are itemized on your official invoice.', 2);
  insertFaq.run('faq-3', 'ما هي مدة الضمان على أعمال الصيانة؟', 'What warranty covers completed repairs?', 'تقدم صلحلي ضماناً لمدة 30 يوماً (شهر كامل) على أعمال الصيانة المنفذة، ويمكنك رفع طلب ضمان مباشرة من حسابك.', 'Sal7lyy provides a 30-day warranty on completed maintenance work, and you can submit a warranty claim directly from your customer portal.', 3);
  insertFaq.run('faq-4', 'ما المحافظات المتاحة حالياً للخدمة؟', 'Which governorates are currently covered?', 'نغطي حالياً محافظات أسيوط وسوهاج والوادي الجديد، ويجري التوسع إلى محافظات إضافية في صعيد مصر.', 'We actively serve Asyut, Sohag, and New Valley, with planned expansion across additional Upper Egypt governorates.', 4);
  insertFaq.run('faq-5', 'كيف يمكن للكيانات التجارية التعاقد مع صلحلي؟', 'How do commercial clients contract with Sal7lyy?', 'تخدم صلحلي المستشفيات والعيادات والفنادق والمطاعم والشركات والمدارس بعقود صيانة دورية وطلبات فورية.', 'Hospitals, clinics, hotels, restaurants, offices, and schools can request single visits or recurring maintenance plans through our Business portal.', 5);

  // Sal7lyy Academy Courses (grounded in verified academy mission: training beginners & upskilling technicians)
  const insertCourse = db.prepare(`
    INSERT INTO academy_courses (id, slug, title_ar, title_en, category_ar, category_en, level, duration_weeks, branch_name_ar, branch_name_en, summary_ar, summary_en, curriculum_json, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertCourse.run(
    'crs-1', 'electrical-foundations',
    'دبلومة تأسيس وصيانة الكهرباء المنزلية والتجارية', 'Residential & Commercial Electrical Systems Diploma',
    'الكهرباء', 'Electrical', 'beginner', 6, 'أكاديمية صلحلي — أسيوط', 'Sal7lyy Academy — Asyut',
    'تأهيل عملي من الصفر حتى الاحتراف في التأسيس، قراءة المخططات، لوحات التوزيع، ومعايير السلامة المهنية.',
    'Hands-on vocational training from zero to field readiness covering wiring, distribution boards, fault testing, and occupational safety.',
    JSON.stringify([
      { ar: 'أساسيات الدوائر والسلامة المهنية', en: 'Circuit Fundamentals & Electrical Safety' },
      { ar: 'تجميع لوحات القواطع وتوزيع الأحمال', en: 'Breaker Panels & Load Distribution' },
      { ar: 'التشخيص الميداني والتعامل مع العملاء', en: 'Field Diagnostics & Customer Service Standards' }
    ])
  );
  insertCourse.run(
    'crs-2', 'hvac-technician',
    'برنامج احتراف صيانة وتركيب أجهزة التكييف', 'HVAC & Split Air Conditioning Mastery',
    'التكييفات', 'Air Conditioning', 'intermediate', 8, 'أكاديمية صلحلي — أسيوط / سوهاج', 'Sal7lyy Academy — Asyut / Sohag',
    'تدريب عملي على دورات التبريد، قياس الضغوط، شحن الفريون، وصيانة الكارتات الإلكترونية.',
    'Applied training on refrigeration cycles, pressure diagnostics, refrigerant charging, and inverter PCB troubleshooting.',
    JSON.stringify([
      { ar: 'ميكانيكا التبريد وأجهزة القياس', en: 'Refrigeration Mechanics & Manifold Gauges' },
      { ar: 'الفك والتركيب والتفريغ والشحن', en: 'Installation, Vacuuming & Refrigerant Charging' },
      { ar: 'اختبارات الجودة قبل تسليم العميل', en: 'Post-Service Quality Assurance' }
    ])
  );
  insertCourse.run(
    'crs-3', 'modern-plumbing',
    'تأهيل فنيي السباكة الحديثة وأنظمة الفلاتر', 'Modern Plumbing & Water Filtration Systems',
    'السباكة', 'Plumbing', 'beginner', 5, 'أكاديمية صلحلي — أسيوط', 'Sal7lyy Academy — Asyut',
    'تعلم التغذية والصرف، لحام المواسير، صيانة المواتير، وتركيب أنظمة تنقية المياه.',
    'Practical training in supply/drainage networks, PPR welding, booster pumps, and RO water filtration units.',
    JSON.stringify([
      { ar: 'تمديدات التغذية والصرف ولحام PPR', en: 'Supply/Drainage & PPR Pipe Welding' },
      { ar: 'صيانة مواتير رفع المياه والفلاتر', en: 'Booster Pumps & Filtration Servicing' },
      { ar: 'كشف التسربات وتقارير المعاينة', en: 'Leak Detection & Inspection Reporting' }
    ])
  );

  // Configurable System Settings
  const insertSetting = db.prepare(`
    INSERT INTO system_settings (key, value, description, updated_at)
    VALUES (?, ?, ?, ?)
  `);
  insertSetting.run('workflow_mode', 'fixed_dispatch', 'verified default: fixed_dispatch (free inspection + centralized fixed pricing) | optional: quotation_enabled', now);
  insertSetting.run('default_warranty_days', '30', 'Default warranty duration in days (verified 30-day warranty on sal7lyy.net)', now);
  insertSetting.run('default_commission_rate', '0.20', 'Configurable platform commission rate (unverified exact figure, default 20%)', now);
  insertSetting.run('free_inspection_enabled', 'true', 'Whether standard maintenance visits include free initial inspection', now);
  insertSetting.run('payment_provider_mode', process.env.SAL7LYY_PAYMENT_PROVIDER || 'cash_only', 'Payment gateway mode (cash_only | gateway_pending_config)', now);
  insertSetting.run('support_phone', '01505820795', 'Verified official customer support phone number', now);
  insertSetting.run('support_whatsapp', '+201094410342', 'Verified official WhatsApp contact', now);
}

export function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}
