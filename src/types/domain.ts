export type UserRole =
  | 'Customer'
  | 'Technician'
  | 'SuperAdmin'
  | 'OperationsManager'
  | 'Dispatcher'
  | 'CustomerSupport'
  | 'BranchManager';

export type RequestStatus =
  | 'submitted'
  | 'pending_review'
  | 'waiting_quotation'
  | 'quotation_received'
  | 'waiting_approval'
  | 'scheduled'
  | 'technician_assigned'
  | 'on_the_way'
  | 'inspection'
  | 'waiting_parts'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  role: UserRole;
  isVerified: boolean;
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  icon_name: string;
  image_url: string;
  sort_order: number;
}

export interface ServiceItem {
  id: string;
  category_id: string;
  category_slug?: string;
  category_name_ar?: string;
  category_name_en?: string;
  image_url?: string;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  base_price_egp: number;
  inspection_fee_egp: number;
  estimated_minutes: number;
  warranty_days: number;
  supports_commercial: number;
  is_active?: number;
}

export interface Branch {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  governorate_ar: string;
  governorate_en: string;
  address_ar: string;
  address_en: string;
  phone: string;
  lat: number;
  lng: number;
  status: 'active' | 'planned' | 'inactive';
}

export interface CoverageArea {
  id: string;
  branch_id: string;
  governorate_ar: string;
  governorate_en: string;
  city_ar: string;
  city_en: string;
  lat: number;
  lng: number;
  radius_km: number;
  status: 'active' | 'planned' | 'suspended';
}

export interface MaintenanceRequest {
  id: string;
  reference_code: string;
  customer_id: string;
  category_id: string;
  service_id: string | null;
  branch_id: string | null;
  assigned_technician_id: string | null;
  property_type: 'residential' | 'commercial';
  commercial_segment: string | null;
  governorate: string;
  city: string;
  street_address: string;
  lat: number | null;
  lng: number | null;
  issue_description: string;
  preferred_date: string;
  preferred_time_slot: string;
  urgency: 'standard' | 'urgent';
  pricing_mode: 'fixed_dispatch' | 'quotation';
  status: RequestStatus;
  agreed_price_egp: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  category_name_ar?: string;
  category_name_en?: string;
  service_name_ar?: string;
  service_name_en?: string;
  customer_name?: string;
  customer_phone?: string;
  technician_name?: string;
  technician_phone?: string;
  review_id?: string | null;
  review_rating?: number | null;
}

export interface RequestHistoryEntry {
  id: string;
  request_id: string;
  from_status: string | null;
  to_status: RequestStatus;
  actor_role: string;
  reason: string | null;
  created_at: string;
}

export interface QuotationItem {
  id: string;
  request_id: string;
  technician_id: string;
  technician_name: string;
  rating_avg: number;
  completed_jobs_count: number;
  experience_years: number;
  amount_egp: number;
  estimated_hours: number;
  notes: string | null;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  created_at: string;
}

export interface JobReport {
  id: string;
  request_id: string;
  inspection_notes: string;
  diagnosis: string;
  spare_parts_json: string;
  labor_fee_egp: number;
  parts_total_egp: number;
  total_estimate_egp: number;
  completion_notes: string | null;
  customer_signature_name: string | null;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_number: string;
  request_id: string;
  reference_code: string;
  category_name_ar: string;
  category_name_en: string;
  customer_name?: string;
  subtotal_egp: number;
  parts_egp: number;
  tax_egp: number;
  total_egp: number;
  status: 'issued' | 'paid' | 'refunded' | 'void';
  issued_at: string;
  paid_at: string | null;
}

export interface WarrantyItem {
  id: string;
  warranty_code: string;
  request_id: string;
  reference_code: string;
  customer_name?: string;
  service_name_ar: string;
  service_name_en: string;
  duration_days: number;
  starts_at: string;
  ends_at: string;
  status: 'active' | 'claimed' | 'expired' | 'void';
}

export interface WarrantyClaim {
  id: string;
  warranty_id: string;
  warranty_code: string;
  customer_name?: string;
  description: string;
  status: 'submitted' | 'under_review' | 'approved' | 'resolved' | 'rejected';
  resolution_notes: string | null;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  ticket_code: string;
  user_id: string;
  user_name?: string;
  user_phone?: string;
  category: string;
  subject: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'normal' | 'high';
  created_at: string;
  updated_at: string;
}

export interface AcademyCourse {
  id: string;
  slug: string;
  title_ar: string;
  title_en: string;
  category_ar: string;
  category_en: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  duration_weeks: number;
  branch_name_ar: string;
  branch_name_en: string;
  summary_ar: string;
  summary_en: string;
  curriculum_json: string;
}

export interface FaqItem {
  id: string;
  question_ar: string;
  question_en: string;
  answer_ar: string;
  answer_en: string;
}

export interface NotificationItem {
  id: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  link: string | null;
  is_read: number;
  created_at: string;
}

export interface TechnicianRow {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  specialty_ar: string | null;
  specialty_en: string | null;
  branch_ar: string | null;
  branch_en: string | null;
  experience_years: number;
  approval_status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended';
  is_available: number;
  working_hours: string;
  commission_rate: number;
  rating_avg: number;
  completed_jobs_count: number;
  academy_graduate: number;
  bio_ar: string | null;
}

export interface CustomerAddress {
  id: string;
  label: string;
  property_type: 'residential' | 'commercial';
  organization_type: string | null;
  governorate: string;
  city: string;
  street_address: string;
  building_floor: string | null;
  lat: number | null;
  lng: number | null;
  is_default: number;
}

export interface TechnicianReview {
  id: string;
  request_id: string;
  customer_id: string;
  technician_id: string;
  rating: number;
  punctuality_rating: number;
  quality_rating: number;
  comment: string | null;
  photos: string[];
  created_at: string;
  customer_name?: string;
  technician_name?: string;
  reference_code?: string;
  category_name_ar?: string;
  category_name_en?: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  request_id: string | null;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  created_at: string;
}

export interface ChatChannelSummary {
  channelId: string;
  kind: 'dispatch' | 'request';
  titleAr: string;
  titleEn: string;
  subtitle: string;
  requestId: string | null;
  referenceCode: string | null;
  status: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  lastSenderName: string | null;
}

export interface OnlineParticipant {
  id: string;
  fullName: string;
  role: string;
}
