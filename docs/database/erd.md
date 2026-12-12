# Sal7lyy — Relational Database ERD

## Core Tables & Relationships
- **Identity**: `users (id, phone, email, role, password_hash, is_verified)` -> `refresh_tokens (user_id)`, `verification_codes (target)`
- **Geography**: `branches (id, code, governorate_ar/en, status)` -> `coverage_areas (branch_id, city_ar/en, lat, lng, status)`
- **Catalog**: `service_categories (id, slug, name_ar/en, image_url)` -> `services (category_id, base_price_egp, warranty_days)`
- **Technicians**: `technicians (id, user_id, branch_id, specialty_category_id, approval_status, commission_rate, is_available)`
- **Requests & Execution**: `maintenance_requests (id, reference_code, customer_id, category_id, service_id, branch_id, assigned_technician_id, status)` -> `request_status_history (request_id)`, `quotations (request_id, technician_id)`, `job_reports (request_id, spare_parts_json, labor_fee_egp, parts_total_egp)`
- **Finance & Warranty**: `invoices (request_id, customer_id, total_egp, status)` -> `payments (invoice_id, idempotency_key, method, status)` | `warranties (request_id, duration_days, starts_at, ends_at, status)` -> `warranty_claims (warranty_id)`
- **Support & Academy**: `support_tickets (user_id, request_id)` -> `support_messages (ticket_id)` | `academy_courses (id, slug)` -> `academy_enrollments (course_id)`
- **Governance**: `system_settings (key, value)`, `audit_logs (actor_id, action, entity_type, entity_id)`, `notifications (user_id, is_read)`
