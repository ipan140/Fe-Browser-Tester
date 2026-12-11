export const API_BASE_URL =
  import.meta.env.PUBLIC_API_URL || "http://localhost:3000";

const TOKEN_KEY = "browser_tester_token";
const USER_KEY = "browser_tester_user";

export interface AuthResponse {
  token: string;
  user_id: string;
  email: string;
  name: string;
}

export interface Project {
  id: string;
  name: string;
  base_url: string;
  env_vars: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): Omit<AuthResponse, "token"> | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuth(auth: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, auth.token);
  localStorage.setItem(
    USER_KEY,
    JSON.stringify({
      user_id: auth.user_id,
      email: auth.email,
      name: auth.name,
    }),
  );
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const text = await res.text();
    let message = `HTTP ${res.status}`;
    try {
      const json = JSON.parse(text);
      message = json.error || json.message || message;
    } catch {
      if (text) message = text;
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export function healthCheck(): Promise<{ status: string; service: string }> {
  return request("/health");
}

export async function register(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const data = await request<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
  setAuth(data);
  return data;
}

export async function login(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const data = await request<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setAuth(data);
  return data;
}

export async function updateProfile(payload: {
  name: string;
  email: string;
  password?: string;
}): Promise<{ id: string; email: string; name: string }> {
  return request("/api/v1/auth/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function listProjects(): Promise<Project[]> {
  return request("/api/v1/projects");
}

export function createProject(payload: {
  name: string;
  base_url: string;
  env_vars?: Record<string, unknown>;
}): Promise<Project> {
  return request("/api/v1/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProject(
  id: string,
  payload: {
    name?: string;
    base_url?: string;
    env_vars?: Record<string, unknown>;
  },
): Promise<Project> {
  return request(`/api/v1/projects/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteProject(id: string): Promise<void> {
  return request(`/api/v1/projects/${id}`, {
    method: "DELETE",
  });
}

export interface Scenario {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  steps: unknown[];
  schedule_interval_ms: number | null;
  schedule_enabled: boolean;
  next_run_at: string | null;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export function listScenarios(): Promise<unknown[]> {
  return request("/api/v1/scenarios");
}

export function createScenario(payload: {
  project_id: string;
  name: string;
  description?: string | null;
  steps: unknown[];
  schedule_interval_ms?: number | null;
  schedule_enabled?: boolean;
}): Promise<unknown> {
  return request("/api/v1/scenarios", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateScenario(
  id: string,
  payload: {
    project_id?: string;
    name?: string;
    description?: string | null;
    steps?: unknown[];
    schedule_interval_ms?: number | null;
    schedule_enabled?: boolean;
  },
): Promise<unknown> {
  return request(`/api/v1/scenarios/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteScenario(id: string): Promise<void> {
  return request(`/api/v1/scenarios/${id}`, {
    method: "DELETE",
  });
}

export function triggerRun(payload: {
  scenario_id: string;
}): Promise<{ run_id?: string; id?: string; status?: string }> {
  return request("/api/v1/runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Jalankan ulang scenario dari sebuah run yang gagal. */
export function retryRun(runId: string): Promise<{ run_id?: string; id?: string; status?: string }> {
  return request(`/api/v1/runs/${runId}/retry`, { method: "POST" });
}

export interface BulkRunResult {
  triggered: Array<{ run_id: string; scenario_id: string; status: string }>;
  skipped: Array<{ scenario_id: string; reason: string }>;
}

/** Jalankan banyak scenario: seluruh project, daftar terpilih, atau hanya yang gagal. */
export function triggerBulkRun(payload: {
  project_id?: string;
  scenario_ids?: string[];
  only_failed?: boolean;
}): Promise<BulkRunResult> {
  return request("/api/v1/runs/bulk", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getRunStatus(runId: string): Promise<unknown> {
  return request(`/api/v1/runs/${runId}/status`);
}

export function listReports(): Promise<unknown[]> {
  return request("/api/v1/reports");
}

export function getReport(runId: string): Promise<unknown> {
  return request(`/api/v1/reports/${runId}`);
}

export interface ApiTestRun {
  id: string;
  method: string;
  url: string;
  status_code: number | null;
  passed: boolean;
  latency_ms: number;
  request_headers: Record<string, string> | null;
  request_body: unknown;
  response_preview: string | null;
  hsts: boolean;
  x_frame_options: boolean;
  x_content_type_options: boolean;
  stack_trace_leak: boolean;
  error_message: string | null;
  created_at: string;
}

export function runApiTest(payload: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
  expected_status?: number;
  persist?: boolean;
}): Promise<{
  id: string | null;
  status: number;
  passed: boolean;
  latency_ms: number;
  security: {
    hsts: boolean;
    x_frame_options: boolean;
    x_content_type_options: boolean;
    stack_trace_leak: boolean;
  };
  body_preview: string;
}> {
  return request("/api/v1/api-test/run", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listApiTestHistory(limit = 50): Promise<ApiTestRun[]> {
  return request(`/api/v1/api-test/history?limit=${limit}`);
}

export function clearApiTestHistory(): Promise<{ deleted: number }> {
  return request("/api/v1/api-test/history", { method: "DELETE" });
}

export function runLoadTest(payload: {
  url: string;
  requests: number;
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  concurrency?: number;
}): Promise<{
  total: number;
  success_count: number;
  failed_count: number;
  avg_latency_ms: number;
  min_latency_ms: number;
  max_latency_ms: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  requests_per_sec: number;
  duration_ms: number;
}> {
  return request("/api/v1/api-test/load", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function importSwagger(url: string): Promise<
  Array<{ method: string; path: string; summary?: string }>
> {
  return request("/api/v1/api-test/import-swagger", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
}

export async function fetchReportMarkdown(runId: string): Promise<string> {
  const token = getToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE_URL}/api/v1/reports/${runId}/markdown`, {
    headers,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

/**
 * Backend menyimpan `screenshot_path` sebagai path filesystem
 * (contoh: `./artifacts/screenshots/{run}_step_3_failed.png` atau path absolut Windows),
 * sedangkan file di-serve lewat `ServeDir` pada prefix `/artifacts`.
 * Helper ini mengambil nama file relatifnya lalu menyusun URL yang benar.
 */
export function screenshotUrl(path?: string | null): string | null {
  if (!path) return null;
  const normalized = String(path).replace(/\\/g, "/").trim();
  if (!normalized) return null;

  const marker = "screenshots/";
  const at = normalized.lastIndexOf(marker);
  const rel =
    at >= 0
      ? normalized.slice(at + marker.length)
      : normalized.replace(/^.*\/artifacts\//, "").replace(/^\.?\//, "");

  const clean = rel.replace(/^\/+/, "");
  if (!clean) return null;
  return `${API_BASE_URL}/artifacts/screenshots/${clean}`;
}
