export interface UserProfile {
  _id: string;
  full_name: string;
  email: string;
  phone_number: string;
  role: string;
  account_status: string;
  created_at: string;
}

export interface InventoryItem {
  _id: string;
  blood_group: string;
  available_units: number;
  reserved_units: number;
  expiry_date: string;
  last_updated: string;
}

export interface BloodRequest {
  _id: string;
  patient_name: string;
  blood_group_needed: string;
  units_required: number;
  hospital_name: string;
  emergency_level: string;
  status: string;
  request_date: string;
}

export interface DonorProfile {
  _id: string;
  user_id: string;
  blood_group: string;
  city: string;
  availability_status: string;
  total_donations: number;
  next_eligible_donation_date?: string;
  last_donation_date?: string;
}
