/**
 * CaseTwin 2.0 — Typed Frontend API Client for /api/v2/*
 */

export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "casetwin_v2_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || err.message || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "doctor" | "researcher" | "hospital";
  specialty?: string;
  license_id?: string;
  hospital_id?: string;
}

export interface QualityReport {
  status: "pass" | "warning" | "reject";
  suitable_for_retrieval: boolean;
  quality_score: number;
  metrics: Record<string, any>;
  issues: Array<{ code: string; severity: string; message: string }>;
  recommendations: string[];
  disclaimer: string;
}

export interface HybridMatch {
  case_id: string;
  patient_name?: string;
  score: number;
  hybrid_score: number;
  image_score: number;
  clinical_score: number;
  metadata_score: number;
  feedback_adjustment: number;
  feedback_summary?: { up: number; down: number; total: number; active: boolean; min_required: number; adjustment: number };
  supporting_evidence: string[];
  conflicting_evidence: string[];
  diagnosis: string;
  summary: string;
  facility: string;
  outcome: string;
  outcomeVariant: string;
  age?: number;
  gender?: string;
  pmc_id?: string;
  journal?: string;
  year?: number;
  radiology_view?: string;
  case_text?: string;
  retrieval_mode?: string;
}

export interface DifferentialCandidate {
  finding: string;
  supporting_case_count: number;
  avg_hybrid_score: number;
  max_hybrid_score: number;
  uncertainty_level: string;
  supporting_evidence: string[];
  conflicting_evidence: string[];
}

export interface IndiaHospital {
  id: string;
  name: string;
  hospital_type: string;
  state: string;
  district: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  distance_km?: number | null;
  phone: string;
  website: string;
  specialties: string[];
  schemes: string[];
  emergency_24x7: boolean;
  source_name: string;
  source_url: string;
  last_updated: string;
  verification_note: string;
}

export interface SchemeInfo {
  id: string;
  name: string;
  scope: string;
  official_url: string;
  helpline: string;
  description: string;
}
