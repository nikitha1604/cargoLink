export type UserRole = "TRADER" | "PROVIDER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: User;
}

export interface Port {
  id: string;
  code: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  created_at: string;
}

export type ContainerType =
  | "20FT_STANDARD"
  | "40FT_STANDARD"
  | "40FT_HC"
  | "20FT_REEFER"
  | "40FT_REEFER";

export type ContainerStatus = "AVAILABLE" | "LOCKED" | "DEPARTED" | "COMPLETED" | "CANCELLED";

export type CargoCategory =
  | "GENERAL"
  | "HAZARDOUS"
  | "FOOD_GRADE"
  | "REFRIGERATED"
  | "FRAGILE"
  | "LIQUIDS";

export interface Container {
  id: string;
  provider_id: string;
  container_number: string;
  container_type: ContainerType;
  origin_port_id: string;
  destination_port_id: string;
  departure_date: string;
  cutoff_date: string;
  total_volume_cbm: number;
  total_weight_kg: number;
  available_volume_cbm: number;
  available_weight_kg: number;
  base_price_per_cbm: number;
  current_effective_price_per_cbm?: number;
  min_booking_cbm: number;
  is_dynamic_pricing_enabled: boolean;
  allowed_cargo_types: CargoCategory[];
  status: ContainerStatus;
  version: number;
  created_at: string;
  updated_at: string;
  origin_port?: Port;
  destination_port?: Port;
  provider_company_name?: string;
  provider_trust_score?: number;
}

export type BookingStatus =
  | "HOLD_PENDING"
  | "HOLD_EXPIRED"
  | "CONFIRMED"
  | "CARGO_RECEIVED"
  | "LOADED"
  | "IN_TRANSIT"
  | "ARRIVED"
  | "DELIVERED"
  | "CANCELLED";

export interface BookingStatusHistory {
  id: string;
  booking_id: string;
  from_status?: string | null;
  to_status: BookingStatus;
  changed_by_user_id: string;
  notes?: string | null;
  created_at: string;
}

export interface Booking {
  id: string;
  booking_reference: string;
  container_id: string;
  trader_id: string;
  allocated_volume_cbm: number;
  allocated_weight_kg: number;
  cargo_type: CargoCategory;
  cargo_description?: string | null;
  unit_price_per_cbm: number;
  total_amount: number;
  currency: string;
  status: BookingStatus;
  hold_expires_at?: string | null;
  confirmed_at?: string | null;
  created_at: string;
  updated_at: string;
  container?: Container;
  status_history: BookingStatusHistory[];
}

export interface ScoreBreakdown {
  utilisation_gain: number;
  price_score: number;
  time_fit: number;
  proximity: number;
  provider_trust: number;
  total_weighted_score: number;
  weights_applied: Record<string, number>;
}

export interface MatchCandidate {
  container: Container;
  match_score: number;
  score_breakdown: ScoreBreakdown;
  unit_price_per_cbm: number;
  estimated_total_cost: number;
  days_until_cutoff: number;
}

export interface MatchResponse {
  algorithm_used: string;
  execution_time_ms: number;
  candidates: MatchCandidate[];
  total_options_found: number;
}

export interface ShipmentRequest {
  origin_port_id: string;
  destination_port_id: string;
  volume_cbm: number;
  weight_kg: number;
  cargo_type: CargoCategory;
  ready_date: string;
  allow_split: boolean;
}

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type DocumentType = "BUSINESS_REGISTRATION" | "FREIGHT_LICENSE" | "INSURANCE" | "ID_PROOF";

export interface ProviderDocument {
  id: string;
  provider_id: string;
  document_type: DocumentType;
  file_name: string;
  file_path: string;
  file_size_bytes: number;
  mime_type: string;
  uploaded_at: string;
}

export interface ProviderProfile {
  id: string;
  user_id: string;
  company_name: string;
  registration_number: string;
  tax_id?: string | null;
  verification_status: VerificationStatus;
  verification_notes?: string | null;
  total_bookings_completed: number;
  total_cancellations: number;
  trust_score: number;
  documents: ProviderDocument[];
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_name?: string;
  sender_role?: string;
  message_text: string;
  attachment_url?: string | null;
  is_read: boolean;
  created_at: string;
}
