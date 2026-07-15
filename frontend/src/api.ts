import type { BloodRequest, InventoryItem, UserProfile } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('bloodlink_token');
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Request failed');
  }
  return data as T;
}

export function saveToken(token: string) {
  localStorage.setItem('bloodlink_token', token);
}

export function clearToken() {
  localStorage.removeItem('bloodlink_token');
}

export async function login(email: string, password: string) {
  return request<{ access_token: string; role: string; full_name: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export async function register(payload: Record<string, unknown>) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getCurrentUser() {
  return request<UserProfile>('/api/auth/me');
}

export async function getInventory() {
  return request<InventoryItem[]>('/api/inventory');
}

export async function getInventoryReport() {
  return request<any>('/api/inventory/report');
}

export async function getDemandPrediction(group: string) {
  return request<any>(`/api/ai/predict/${group}`);
}

export async function chatWithAssistant(message: string) {
  return request<{ reply: string }>('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message })
  });
}

export async function submitContact(payload: Record<string, string>) {
  return request<{ success: boolean; message: string }>('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getRequests() {
  return request<BloodRequest[]>('/api/requests');
}

export async function createRequest(payload: Record<string, unknown>) {
  return request('/api/requests', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getDonationHistory() {
  return request<any[]>('/api/donor/history');
}

export async function checkEligibility() {
  return request<{ eligible: boolean; next_eligible_date: string }>('/api/donor/eligibility');
}

export async function getAdminStats() {
  return request<any>('/api/admin/statistics');
}

export async function getDonors() {
  return request<any[]>('/api/admin/donors');
}
