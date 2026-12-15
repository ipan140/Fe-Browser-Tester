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
  invalidateApiCache();
}

/* --------------------------------------------------------------------------
 * Deduplikasi request
 * --------------------------------------------------------------------------
 * Beberapa komponen membutuhkan data yang sama pada saat halaman dimuat
 * (mis. navbar memuat projects/scenarios/reports untuk notifikasi, sementara
 * halaman Dashboard memuatnya untuk statistik). Tanpa lapisan ini, endpoint
 * yang sama dipanggil dua kali (terlihat sebagai "dobel fetch" di Network tab).
 *
 * Dua mekanisme:
 *  1. in-flight  — permintaan yang identik dan masih berjalan dipakai bersama,
 *                  sehingga tidak ada request kedua selama yang pertama belum
 *                  selesai. Berlaku untuk semua GET.
 *  2. cache singkat — hasil GET yang ditandai cacheable disimpan beberapa saat
 *                  agar pemanggilan berurutan (bukan bersamaan) juga tidak
 *                  menghasilkan request baru. Dibatalkan setiap ada mutasi.
 */

type CacheEntry = {
  at: number;
  data: unknown;
};

const inflightRequests = new Map<string, Promise<unknown>>();
const responseCache = new Map<string, CacheEntry>();

/** Kunci memperhitungkan token agar data antar-user tidak tercampur. */
function cacheKey(path: string): string {
  return `${getToken() ?? "anon"}|${path}`;
}

/** Buang seluruh cache GET. Dipanggil otomatis setiap ada POST/PUT/PATCH/DELETE. */
export function invalidateApiCache(): void {
  responseCache.clear();
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  cacheTtlMs = 0,
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const isReadOnly = method === "GET" && !options.body;
  const key = cacheKey(path);

  if (isReadOnly) {
    if (cacheTtlMs > 0) {
      const hit = responseCache.get(key);
      if (hit && Date.now() - hit.at < cacheTtlMs) {
        return hit.data as T;
      }
    }
    const pending = inflightRequests.get(key);
    if (pending) {
      return pending as Promise<T>;
    }
  } else {
    // Mutasi bisa mengubah daftar mana pun → cache tidak lagi valid.
    invalidateApiCache();
  }

  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const execute = async (): Promise<T> => {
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

    const data = (await res.json()) as T;
    if (isReadOnly && cacheTtlMs > 0) {
      responseCache.set(key, { at: Date.now(), data });
    }
    return data;
  };

  const promise = execute();

  if (isReadOnly) {
    inflightRequests.set(key, promise as Promise<unknown>);
    // Bersihkan entri in-flight apa pun hasilnya (sukses maupun gagal)
    // tanpa membuat promise baru yang tidak ditangani.
    promise.then(
      () => inflightRequests.delete(key),
      () => inflightRequests.delete(key),
    );
  }

  return promise;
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

/** TTL cache untuk daftar: cukup untuk menggabungkan pemanggilan saat page load. */
const LIST_CACHE_TTL_MS = 3000;

export function listProjects(): Promise<Project[]> {
  return request("/api/v1/projects", {}, LIST_CACHE_TTL_MS);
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
  return request("/api/v1/scenarios", {}, LIST_CACHE_TTL_MS);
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

export function listReports(params?: { status?: string; project_id?: string; page?: number; limit?: number }): Promise<unknown[]> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.project_id) qs.set("project_id", params.project_id);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return request(`/api/v1/reports${query ? `?${query}` : ""}`, {}, LIST_CACHE_TTL_MS);
}

export function getReport(runId: string): Promise<unknown> {
  return request(`/api/v1/reports/${runId}`);
}

export interface ApiTestRun {
  id: string;
  method: string;
  url: string;
  /** Origin API pemilik request (mis. `http://localhost:7011`). */
  base_origin: string | null;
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

export function listApiTestHistory(limit = 50, origin?: string | null): Promise<ApiTestRun[]> {
  // `origin` membatasi riwayat ke satu API, agar collection yang dibuka tidak
  // menampilkan request milik API lain.
  const params = new URLSearchParams({ limit: String(limit) });
  if (origin) params.set("origin", origin);
  return request(`/api/v1/api-test/history?${params.toString()}`);
}

export function clearApiTestHistory(origin?: string | null): Promise<{ deleted: number }> {
  // `origin` membatasi penghapusan ke satu API, agar "Hapus Riwayat" di dalam
  // sebuah collection tidak ikut menghapus riwayat API lain.
  const params = new URLSearchParams();
  if (origin) params.set("origin", origin);
  const qs = params.toString();
  return request(`/api/v1/api-test/history${qs ? `?${qs}` : ""}`, { method: "DELETE" });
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

export interface WebhookItem {
  id: string;
  name: string;
  platform: string;
  url: string;
  is_default: boolean;
}

export function listWebhooks(): Promise<WebhookItem[]> {
  return request("/api/v1/webhooks");
}

export function createWebhook(payload: { name: string; platform: string; url: string }): Promise<WebhookItem> {
  return request("/api/v1/webhooks", { method: "POST", body: JSON.stringify(payload) });
}

export function setDefaultWebhook(id: string): Promise<void> {
  return request(`/api/v1/webhooks/${id}/default`, { method: "PATCH" });
}

export function deleteWebhook(id: string): Promise<void> {
  return request(`/api/v1/webhooks/${id}`, { method: "DELETE" });
}

export function updateWebhook(
  id: string,
  payload: { name: string; platform: string; url: string },
): Promise<WebhookItem> {
  return request(`/api/v1/webhooks/${id}`, { method: "PUT", body: JSON.stringify(payload) });
}
