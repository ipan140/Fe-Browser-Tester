/**
 * Logika halaman API & Load Test.
 * Dipisah dari markup agar halaman .astro tetap ringkas dan mudah dibaca.
 */
import Swal from "sweetalert2";
  import {
    clearApiTestHistory,
    getToken,
    importSwagger,
    invalidateApiCache,
    listApiTestHistory,
    runApiTest,
    runLoadTest,
  } from "./api";
  import {
    confirmDelete,
    gotoPage,
    refreshIcons,
    showError,
    showInfoModal,
    showToast,
  } from "./admin-ui";

type SwaggerEndpoint = { method: string; path: string; summary?: string };

let importedSwaggerEndpoints: SwaggerEndpoint[] = [];
let importedSwaggerBaseOrigin = "";

/** Collection Swagger yang sedang dibuka — dipakai untuk memfilter daftar API Scenario. */
let activeCollectionId: string | null = null;
let activeCollectionSource = "";

/** Samakan bentuk origin (`http://host:port`) agar bisa dibandingkan dengan `base_origin`. */
function normalizeOrigin(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "") || null;
  }
}

/**
 * Origin milik collection yang sedang dibuka. Riwayat API test disaring dengan
 * nilai ini supaya request milik API lain tidak ikut tampil ("tembus").
 * Collection lama bisa belum punya `baseOrigin`, jadi diambil dari URL sumbernya.
 */
function getActiveCollectionOrigin(): string | null {
  if (!activeCollectionId) return null;
  const col = getSwaggerCollections().find((c) => c.id === activeCollectionId);
  return (
    normalizeOrigin(col?.baseOrigin) ??
    normalizeOrigin(importedSwaggerBaseOrigin) ??
    normalizeOrigin(col?.source) ??
    normalizeOrigin(activeCollectionSource)
  );
}

const SWAGGER_COLLECTIONS_KEY = "browser_tester_swagger_collections";
type SwaggerCollection = {
  id: string;
  source: string;
  baseOrigin: string;
  endpoints: SwaggerEndpoint[];
};

const swaggerListView = document.getElementById("swagger-list-view");
const apiRunnerView = document.getElementById("api-runner-view");

document.getElementById("back-to-collections-btn")?.addEventListener("click", () => {
  apiRunnerView?.classList.add("hidden");
  swaggerListView?.classList.remove("hidden");
  activeCollectionId = null;
  activeCollectionSource = "";
  // Kembali ke daftar collection = konteks "semua API", jadi riwayat ikut dilepas.
  loadApiHistory();
});

function getSwaggerCollections(): SwaggerCollection[] {
  try {
    return JSON.parse(localStorage.getItem(SWAGGER_COLLECTIONS_KEY) || "[]");
  } catch {
    return [];
  }
}

function renderSwaggerCollections() {
  const el = document.getElementById("swagger-collections-list");
  const exportBtn = document.getElementById("export-swagger-btn");
  if (!el) return;
  const cols = getSwaggerCollections();
  if (cols.length === 0) {
    el.textContent = "Belum ada Swagger/OpenAPI yang diimpor.";
    exportBtn?.classList.add("hidden");
    return;
  }
  exportBtn?.classList.remove("hidden");
  el.innerHTML = `
    <div class="overflow-x-auto rounded-lg border border-line">
      <table class="w-full border-collapse text-left text-sm">
        <thead class="bg-ink/5 text-xs font-semibold uppercase text-ink/70">
          <tr>
            <th class="border-b border-r border-line px-4 py-3">Aksi</th>
            <th class="border-b border-r border-line px-4 py-3">Sumber API (Swagger URL / File)</th>
            <th class="border-b border-line px-4 py-3">Jumlah Endpoint</th>
          </tr>
        </thead>
        <tbody id="swagger-col-tbody" class="divide-y divide-line text-ink/80"></tbody>
      </table>
    </div>
    <div id="swagger-col-pager" class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink/60"></div>`;
  const tbody = document.getElementById("swagger-col-tbody");
  if (!tbody) return;
  const colPageSize = 10;
  const colWin = window as unknown as { __swaggerColPage?: number };
  const colPage = Math.max(1, colWin.__swaggerColPage || 1);
  const colStart = (colPage - 1) * colPageSize;
  const pageCols = cols.slice(colStart, colStart + colPageSize);
  import("./admin-ui").then(({ renderPagination }) => {
    renderPagination(document.getElementById("swagger-col-pager"), {
      page: colPage,
      pageSize: colPageSize,
      total: cols.length,
      label: "collection",
      onPageChange: (next) => {
        colWin.__swaggerColPage = next;
        const fn = (window as unknown as { __reRenderSwaggerCols?: () => void }).__reRenderSwaggerCols;
        if (fn) fn();
      },
    });
  });
  for (const col of pageCols) {
    const tr = document.createElement("tr");
    tr.className = "hover:bg-ink/5 transition";
    tr.innerHTML = `
      <td class="border-r border-line px-4 py-2.5">
        <div class="flex items-center gap-1.5">
          <button type="button" title="Info Swagger" class="btn-info-col rounded p-1.5 text-ink/60 hover:bg-ink/10 hover:text-ink transition"><i data-lucide="info" class="h-4 w-4"></i></button>
          <button type="button" title="Testing API" class="btn-open-col rounded p-1.5 text-brand hover:bg-brand/10 transition"><i data-lucide="play" class="h-4 w-4"></i></button>
          <button type="button" title="Edit Swagger Collection" class="btn-edit-col rounded p-1.5 text-ink/70 hover:bg-ink/10 hover:text-ink transition"><i data-lucide="pencil" class="h-4 w-4"></i></button>
          <button type="button" title="Hapus" class="btn-del-col rounded p-1.5 text-red-600 hover:bg-red-50 transition"><i data-lucide="trash-2" class="h-4 w-4"></i></button>
        </div>
      </td>
      <td class="border-r border-line px-4 py-2.5 font-mono text-xs text-ink">${col.source}</td>
      <td class="px-4 py-2.5 text-xs text-ink/70">${col.endpoints.length} endpoint</td>
    `;
    tr.querySelector(".btn-info-col")?.addEventListener("click", () => {
      showInfoModal(
        "Detail Swagger Collection",
        `<div class="space-y-2 text-xs">
          <p><strong>Sumber:</strong> <span class="font-mono">${col.source}</span></p>
          <p><strong>Base Origin:</strong> <span class="font-mono">${col.baseOrigin}</span></p>
          <p><strong>Total Endpoint:</strong> ${col.endpoints.length}</p>
        </div>`,
      );
    });
    tr.querySelector(".btn-open-col")?.addEventListener("click", async () => {
      const { showPageLoading, hidePageLoading } = await import("./admin-ui");
      showPageLoading("Memuat endpoint...");
      try {
        const titleEl = document.getElementById("swagger-collection-title");
      if (titleEl) titleEl.textContent = col.source;

      // Ganti collection = konteks baru. Filter milik collection sebelumnya
      // (method/path/pencarian) harus dibuang, kalau tidak endpoint collection
      // ini akan tersaring oleh sisa filter lama dan tampak "hilang".
      resetEndpointFilterState();

      activeCollectionId = col.id;
      activeCollectionSource = col.source;
      migrateLegacyScenarios(col.id, col.source, col.baseOrigin);
      renderSwaggerEndpoints(col.endpoints, col.baseOrigin);
      // Daftar API scenario harus mengikuti collection yang baru dibuka.
      renderApiScenarios();
      // Riwayat juga harus mengikuti collection ini, bukan sisa riwayat global
      // yang termuat saat halaman pertama kali dibuka.
      loadApiHistory();
      swaggerListView?.classList.add("hidden");
      apiRunnerView?.classList.remove("hidden");
      } finally {
        requestAnimationFrame(() => hidePageLoading());
      }
    });
    tr.querySelector(".btn-edit-col")?.addEventListener("click", () => {
      openSwaggerEditModal(col.id);
    });
    tr.querySelector(".btn-del-col")?.addEventListener("click", () => {
      const next = getSwaggerCollections().filter((c) => c.id !== col.id);
      localStorage.setItem(SWAGGER_COLLECTIONS_KEY, JSON.stringify(next));
      // Hapus juga scenario milik collection ini supaya tidak jadi yatim.
      const remainingScenarios = getApiScenarios().filter((s) => s.collectionId !== col.id);
      localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(remainingScenarios));
      if (activeCollectionId === col.id) {
        activeCollectionId = null;
        activeCollectionSource = "";
        loadApiHistory();
      }
      // Segarkan daftar collection (baris terhapus) dan daftar scenario.
      renderSwaggerCollections();
      renderApiScenarios();
      showToast("success", "Swagger collection & scenario terkait dihapus");
    });
    tbody.appendChild(tr);
  }
  refreshIcons();
}

function saveSwaggerCollection(
  source: string,
  baseOrigin: string,
  endpoints: Array<{ method: string; path: string; summary?: string }>,
) {
  importedSwaggerEndpoints = endpoints;
  const existing = getSwaggerCollections();
  // Pertahankan id lama untuk sumber yang sama supaya scenario tidak kehilangan induknya.
  const prev = existing.find((c) => c.source === source);
  const cols = existing.filter((c) => c.source !== source);
  cols.unshift({ id: prev?.id ?? crypto.randomUUID(), source, baseOrigin, endpoints });
  localStorage.setItem(SWAGGER_COLLECTIONS_KEY, JSON.stringify(cols));
  renderSwaggerCollections();
}

/**
 * Filter "Pilih Endpoint": membedakan endpoint berdasarkan method
 * (GET / POST / PUT / PATCH / DELETE / ...), grup path, dan pencarian teks.
 */
const SWAGGER_METHOD_ORDER = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"] as const;

type EndpointFilterState = {
  method: string | null;
  path: string;
  search: string;
};

const endpointFilter: EndpointFilterState = { method: null, path: "", search: "" };

/** Swagger sering menulis path ganda: "/a/{pk}" dan "/a/" — samakan untuk keperluan filter grup. */
function normalizeEndpointPath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

function getFilteredEndpoints(endpoints: SwaggerEndpoint[]): SwaggerEndpoint[] {
  const term = endpointFilter.search.trim().toLowerCase();
  return endpoints.filter((ep) => {
    if (endpointFilter.method && ep.method.toUpperCase() !== endpointFilter.method) return false;
    if (endpointFilter.path && normalizeEndpointPath(ep.path) !== endpointFilter.path) return false;
    if (term) {
      const haystack = `${ep.method} ${ep.path} ${ep.summary ?? ""}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

/** Bangkitkan group path unik dari endpoints, urut abjad. */
function buildEndpointPathGroups(endpoints: SwaggerEndpoint[]): string[] {
  const groups = new Set<string>();
  for (const ep of endpoints) groups.add(normalizeEndpointPath(ep.path));
  return [...groups].sort((a, b) => a.localeCompare(b));
}

function renderEndpointMethodFilters(endpoints: SwaggerEndpoint[]) {
  const group = document.getElementById("endpoint-method-filters");
  if (!group) return;

  const counts = new Map<string, number>();
  for (const ep of endpoints) {
    const m = ep.method.toUpperCase();
    counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  const methods = SWAGGER_METHOD_ORDER.filter((m) => counts.has(m));
  // metode di luar daftar standar tetap ditampilkan di belakang
  for (const m of counts.keys()) {
    if (!(SWAGGER_METHOD_ORDER as readonly string[]).includes(m)) methods.push(m as any);
  }

  const chipBase =
    "endpoint-method-chip inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition";

  const buttons: Array<{ value: string | null; label: string; count: number }> = [
    { value: null, label: "Semua", count: endpoints.length },
    ...methods.map((m) => ({ value: m, label: m, count: counts.get(m) ?? 0 })),
  ];

  group.innerHTML = "";
  for (const item of buttons) {
    const btn = document.createElement("button");
    btn.type = "button";
    const isActive = item.value === endpointFilter.method;
    btn.dataset.method = item.value ?? "";
    btn.setAttribute("aria-pressed", String(isActive));
    btn.className = `${chipBase} ${
      isActive ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink/70 hover:bg-ink/5"
    }`;
    btn.innerHTML = `${item.label} <span class="rounded-full px-1.5 text-[10px] font-bold ${
      isActive ? "bg-white/20" : "bg-ink/10"
    }">${item.count}</span>`;
    btn.addEventListener("click", () => {
      endpointFilter.method = item.value;
      renderSwaggerEndpoints(importedSwaggerEndpoints, importedSwaggerBaseOrigin);
    });
    group.appendChild(btn);
  }
}

function renderEndpointPathOptions(endpoints: SwaggerEndpoint[]) {
  const select = document.getElementById("endpoint-path-filter") as HTMLSelectElement | null;
  if (!select) return;
  const groups = buildEndpointPathGroups(endpoints);
  if (endpointFilter.path && !groups.includes(endpointFilter.path)) endpointFilter.path = "";
  select.innerHTML =
    `<option value="">Semua Path (${groups.length})</option>` +
    groups
      .map((p) => `<option value="${p.replace(/"/g, "&quot;")}">${p}</option>`)
      .join("");
  select.value = endpointFilter.path;
  select.disabled = groups.length === 0;
}

function updateEndpointResetButton() {
  const resetBtn = document.getElementById("endpoint-reset-filter");
  if (!resetBtn) return;
  const isFiltered = Boolean(endpointFilter.method || endpointFilter.path || endpointFilter.search.trim());
  resetBtn.classList.toggle("hidden", !isFiltered);
}

/** Kosongkan state filter tanpa menyentuh DOM (dipakai saat ganti collection). */
function resetEndpointFilterState() {
  endpointFilter.method = null;
  endpointFilter.path = "";
  endpointFilter.search = "";
  const searchInput = document.getElementById("endpoint-search") as HTMLInputElement | null;
  if (searchInput) searchInput.value = "";
  const pathSelect = document.getElementById("endpoint-path-filter") as HTMLSelectElement | null;
  if (pathSelect) pathSelect.value = "";
}

function resetEndpointFilters() {
  resetEndpointFilterState();
  renderSwaggerEndpoints(importedSwaggerEndpoints, importedSwaggerBaseOrigin);
}

function renderSwaggerEndpoints(endpoints: SwaggerEndpoint[], baseOrigin: string) {
  importedSwaggerEndpoints = endpoints;
  importedSwaggerBaseOrigin = baseOrigin;
  const container = document.getElementById("swagger-endpoints");
  if (!container) return;
  const emptyEl = document.getElementById("swagger-endpoints-empty");
  const countEl = document.getElementById("swagger-endpoint-count");

  renderEndpointMethodFilters(endpoints);
  renderEndpointPathOptions(endpoints);
  updateEndpointResetButton();

  if (endpoints.length === 0) {
    container.textContent = "Tidak ada endpoint ditemukan.";
    emptyEl?.classList.add("hidden");
    if (countEl) countEl.textContent = "0 endpoint";
    return;
  }

  const filtered = getFilteredEndpoints(endpoints);
  if (countEl) {
    countEl.textContent =
      filtered.length === endpoints.length
        ? `${endpoints.length} endpoint`
        : `${filtered.length} dari ${endpoints.length} endpoint ditampilkan`;
  }

  container.innerHTML = "";
  container.classList.toggle("hidden", filtered.length === 0);
  emptyEl?.classList.toggle("hidden", filtered.length !== 0);
  for (const ep of filtered) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "rounded-md border border-line bg-ink/5 px-2.5 py-1 text-xs font-mono text-ink hover:border-brand hover:text-brand transition";
    btn.textContent = `${ep.method} ${ep.path}`;
    btn.title = ep.summary ? `${ep.method} ${ep.path} — ${ep.summary}` : `${ep.method} ${ep.path}`;
    btn.addEventListener("click", () => {
      const fullUrl = `${baseOrigin}${ep.path}`;
      (document.getElementById("api-method") as HTMLSelectElement).value = ep.method;
      (document.getElementById("api-url") as HTMLInputElement).value = fullUrl;
      (document.getElementById("load-url") as HTMLInputElement).value = fullUrl;
    });
    container.appendChild(btn);
  }
}

document.getElementById("endpoint-search")?.addEventListener("input", (e) => {
  endpointFilter.search = (e.target as HTMLInputElement).value;
  renderSwaggerEndpoints(importedSwaggerEndpoints, importedSwaggerBaseOrigin);
});

document.getElementById("endpoint-path-filter")?.addEventListener("change", (e) => {
  endpointFilter.path = (e.target as HTMLSelectElement).value;
  renderSwaggerEndpoints(importedSwaggerEndpoints, importedSwaggerBaseOrigin);
});

document.getElementById("endpoint-reset-filter")?.addEventListener("click", resetEndpointFilters);

document.getElementById("swagger-import-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = (document.getElementById("swagger-url") as HTMLInputElement).value;
  try {
    const baseOrigin = new URL(url).origin;
    const endpoints = await importSwagger(url);
    saveSwaggerCollection(url, baseOrigin, endpoints);
    showToast("success", `Berhasil mengimpor ${endpoints.length} endpoint`);
  } catch (err) {
    showToast("error", err instanceof Error ? err.message : "Gagal mengimpor Swagger");
  }
});

document.getElementById("import-swagger-file")?.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const spec = JSON.parse(String(reader.result || "{}"));
      const endpoints: Array<{ method: string; path: string; summary?: string }> = [];
      if (spec.paths && typeof spec.paths === "object") {
        for (const [path, methods] of Object.entries<any>(spec.paths)) {
          for (const [method, op] of Object.entries<any>(methods || {})) {
            const m = method.toUpperCase();
            if (["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS", "TRACE"].includes(m)) {
              endpoints.push({ method: m, path, summary: op?.summary });
            }
          }
        }
      } else if (Array.isArray(spec)) {
        for (const item of spec) {
          if (item.method && item.path) endpoints.push(item);
        }
      }
      const urlVal = (document.getElementById("swagger-url") as HTMLInputElement).value;
      let baseOrigin = "http://localhost:3000";
      try {
        if (urlVal) baseOrigin = new URL(urlVal).origin;
      } catch {}
      saveSwaggerCollection(file.name, baseOrigin, endpoints);
      showToast("success", `Berhasil mengimpor ${endpoints.length} endpoint dari file`);
    } catch (err) {
      showToast("error", "File JSON tidak valid");
    }
    input.value = "";
  };
  reader.readAsText(file);
});

document.getElementById("export-swagger-btn")?.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(importedSwaggerEndpoints, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "swagger-endpoints.json";
  a.click();
});


const API_SCENARIOS_KEY = "browser_tester_api_scenarios";

type ApiScenario = {
  id: string;
  name: string;
  method: string;
  url: string;
  /** Headers mentah dari form (JSON atau token mentah). Disimpan apa adanya. */
  headers?: string;
  /** Request body mentah dari form (JSON). */
  body?: string;
  /** Apakah token login ikut dikirim saat scenario dijalankan. */
  useToken?: boolean;
  /** Collection Swagger asal scenario ini. Kosong untuk data lama sebelum ada pemisahan. */
  collectionId?: string;
  collectionSource?: string;
};

function getApiScenarios(): ApiScenario[] {
  try {
    return JSON.parse(localStorage.getItem(API_SCENARIOS_KEY) || "[]");
  } catch {
    return [];
  }
}

function isValidJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** Escape teks agar aman dimasukkan ke innerHTML (dipakai untuk headers/body). */
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Isi form API test (headers/body/token) dari sebuah scenario tersimpan. */
function applyScenarioToForm(item: ApiScenario) {
  (document.getElementById("api-method") as HTMLSelectElement).value = item.method;
  (document.getElementById("api-url") as HTMLInputElement).value = item.url;

  const headersEl = document.getElementById("api-headers") as HTMLTextAreaElement | null;
  const bodyEl = document.getElementById("api-body") as HTMLTextAreaElement | null;
  const tokenEl = document.getElementById("api-use-token") as HTMLInputElement | null;

  if (headersEl) headersEl.value = item.headers ?? "";
  if (bodyEl) bodyEl.value = item.body ?? "";
  if (tokenEl) tokenEl.checked = item.useToken ?? true;
}

/**
 * Scenario yang ditampilkan harus mengikuti Swagger collection yang sedang dibuka.
 * - Tidak ada collection aktif → tampilkan semua (mode daftar Swagger).
 * - Ada collection aktif → hanya scenario milik collection tersebut.
 */
function getVisibleApiScenarios(): ApiScenario[] {
  const all = getApiScenarios();
  if (!activeCollectionId) return all;
  return all.filter((s) => s.collectionId === activeCollectionId);
}

function updateApiScenariosScope(visibleCount: number) {
  const scopeEl = document.getElementById("api-scenarios-scope");
  const countEl = document.getElementById("api-scenarios-count");
  if (countEl) countEl.textContent = `${visibleCount} scenario`;
  if (!scopeEl) return;
  if (activeCollectionId) {
    scopeEl.innerHTML = `Menampilkan scenario untuk collection <span class="font-mono text-ink">${activeCollectionSource || activeCollectionId}</span>.`;
  } else {
    scopeEl.textContent =
      "Buka salah satu Swagger collection untuk melihat scenario khusus API tersebut.";
  }
}

/**
 * Scenario lama (sebelum ada pemisahan per-collection) tidak punya collectionId.
 * Saat sebuah collection dibuka, tempelkan scenario yang origin URL-nya cocok
 * supaya datanya tidak hilang dan tidak nyasar ke API lain.
 */
function migrateLegacyScenarios(collectionId: string, collectionSource: string, baseOrigin: string) {
  const all = getApiScenarios();
  let changed = false;
  for (const s of all) {
    if (s.collectionId) continue;
    try {
      if (new URL(s.url).origin === baseOrigin) {
        s.collectionId = collectionId;
        s.collectionSource = collectionSource;
        changed = true;
      }
    } catch {
      // URL relatif / tidak valid: biarkan sebagai data lama
    }
  }
  if (changed) localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(all));
}

function renderApiScenarios() {
  const el = document.getElementById("api-scenarios-list");
  if (!el) return;
  const items = getVisibleApiScenarios();
  updateApiScenariosScope(items.length);

  if (items.length === 0) {
    el.textContent = activeCollectionId
      ? "Belum ada scenario untuk API ini. Klik '+ Simpan ke Scenario' di atas untuk menambahkan."
      : "Belum ada API scenario. Klik '+ Simpan ke Scenario' di atas untuk menambahkan.";
    return;
  }
  el.innerHTML = `
    <div class="overflow-x-auto rounded-lg border border-line">
      <table class="w-full border-collapse text-left text-sm">
        <thead class="bg-ink/5 text-xs font-semibold uppercase text-ink/70">
          <tr>
            <th class="border-b border-r border-line px-4 py-3">Aksi</th>
            <th class="border-b border-r border-line px-4 py-3">Nama</th>
            <th class="border-b border-r border-line px-4 py-3">Method</th>
            <th class="border-b border-r border-line px-4 py-3">URL</th>
            <th class="border-b border-r border-line px-4 py-3">Payload</th>
            <th class="border-b border-line px-4 py-3">Collection</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line text-ink/80">
          ${items
            .map(
              (s) => `
            <tr class="hover:bg-ink/5 transition">
              <td class="border-r border-line px-4 py-3">
                <div class="flex items-center gap-1.5">
                  <button type="button" data-info-api="${s.id}" title="Detail API Scenario" class="btn-info-api rounded p-1.5 text-ink/60 hover:bg-ink/10 hover:text-ink transition">
                    <i data-lucide="info" class="h-4 w-4"></i>
                  </button>
                  <button type="button" data-run-api="${s.id}" title="Jalankan" class="btn-run-api rounded p-1.5 text-brand hover:bg-brand/10 transition">
                    <i data-lucide="play" class="h-4 w-4"></i>
                  </button>
                  <button type="button" data-edit-api="${s.id}" title="Edit API Scenario" class="btn-edit-api rounded p-1.5 text-ink/70 hover:bg-ink/10 hover:text-ink transition">
                    <i data-lucide="pencil" class="h-4 w-4"></i>
                  </button>
                  <button type="button" data-del-api="${s.id}" title="Hapus" class="btn-del-api rounded p-1.5 text-red-600 hover:bg-red-50 transition">
                    <i data-lucide="trash-2" class="h-4 w-4"></i>
                  </button>
                </div>
              </td>
              <td class="border-r border-line px-4 py-3 font-medium text-ink">${s.name}</td>
              <td class="border-r border-line px-4 py-3 font-mono text-xs">${s.method}</td>
              <td class="border-r border-line px-4 py-3 font-mono text-xs text-ink/70">${s.url}</td>
              <td class="border-r border-line px-4 py-3">
                <div class="flex flex-wrap gap-1">
                  ${
                    s.headers
                      ? `<span class="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700" title="${escapeHtml(s.headers)}">Headers</span>`
                      : ""
                  }
                  ${
                    s.body
                      ? `<span class="rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700" title="${escapeHtml(s.body)}">Body</span>`
                      : ""
                  }
                  ${
                    !s.headers && !s.body
                      ? `<span class="text-[10px] text-ink/40">—</span>`
                      : ""
                  }
                </div>
              </td>
              <td class="px-4 py-3 font-mono text-[11px] text-ink/60">${s.collectionSource ?? "—"}</td>
            </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>`;
  refreshIcons();

  el.querySelectorAll(".btn-info-api").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = (btn as HTMLElement).dataset.infoApi;
      const item = getApiScenarios().find((x) => x.id === id);
      if (!item) return;
      showInfoModal(
        `Detail API Scenario: ${item.name}`,
        `<div class="space-y-2 text-xs">
          <p><strong>Nama:</strong> ${item.name}</p>
          <p><strong>Method:</strong> <span class="font-mono">${item.method}</span></p>
          <p><strong>URL:</strong> <span class="font-mono break-all">${item.url}</span></p>
          <p><strong>Collection:</strong> <span class="font-mono">${item.collectionSource ?? "—"}</span></p>
          <p><strong>Kirim Token Login:</strong> ${item.useToken === false ? "Tidak" : "Ya"}</p>
          <p><strong>Headers:</strong></p>
          <pre class="max-h-32 overflow-auto rounded border border-line bg-ink/5 p-2 font-mono text-[11px]">${
            item.headers ? escapeHtml(item.headers) : "—"
          }</pre>
          <p><strong>Request Body:</strong></p>
          <pre class="max-h-32 overflow-auto rounded border border-line bg-ink/5 p-2 font-mono text-[11px]">${
            item.body ? escapeHtml(item.body) : "—"
          }</pre>
        </div>`,
      );
    });
  });

  el.querySelectorAll(".btn-run-api").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = (btn as HTMLElement).dataset.runApi;
      const item = getApiScenarios().find((x) => x.id === id);
      if (!item) return;
      // Pulihkan headers, body, dan opsi token sebelum dijalankan.
      applyScenarioToForm(item);
      document.getElementById("api-test-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("api-test-form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    });
  });

  el.querySelectorAll(".btn-edit-api").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = (btn as HTMLElement).dataset.editApi;
      if (id) openApiEditModal(id);
    });
  });

  el.querySelectorAll(".btn-del-api").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = (btn as HTMLElement).dataset.delApi;
      const next = getApiScenarios().filter((x) => x.id !== id);
      localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(next));

      showToast("success", "API Scenario dihapus");
    });
  });
}

document.getElementById("api-save-scenario-btn")?.addEventListener("click", () => {
  const method = (document.getElementById("api-method") as HTMLSelectElement).value;
  const url = (document.getElementById("api-url") as HTMLInputElement).value.trim();
  // Headers & body ikut disimpan supaya tidak hilang saat scenario dijalankan lagi.
  const headersRaw =
    (document.getElementById("api-headers") as HTMLTextAreaElement | null)?.value.trim() || "";
  const bodyRaw =
    (document.getElementById("api-body") as HTMLTextAreaElement | null)?.value.trim() || "";
  const useToken = (document.getElementById("api-use-token") as HTMLInputElement | null)?.checked ?? true;

  if (!url) {
    showToast("error", "Isi URL endpoint terlebih dahulu");
    return;
  }
  if (headersRaw && headersRaw.startsWith("{") && !isValidJson(headersRaw)) {
    showToast("error", "Headers bukan JSON yang valid");
    return;
  }
  if (bodyRaw && !isValidJson(bodyRaw)) {
    showToast("error", "Request Body bukan JSON yang valid");
    return;
  }

  let pathName = url;
  try {
    pathName = new URL(url).pathname;
  } catch {}

  const items = getApiScenarios();
  // Scenario dengan method+URL+collection sama diperbarui, bukan diduplikasi.
  const existing = items.find(
    (s) =>
      s.method === method &&
      s.url === url &&
      (s.collectionId ?? null) === (activeCollectionId ?? null),
  );

  if (existing) {
    existing.headers = headersRaw || undefined;
    existing.body = bodyRaw || undefined;
    existing.useToken = useToken;
    existing.name = `API ${method} ${pathName}`;
    localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(items));

    showToast("success", "API Scenario diperbarui (headers & body tersimpan)");
    return;
  }

  items.unshift({
    id: crypto.randomUUID(),
    name: `API ${method} ${pathName}`,
    method,
    url,
    headers: headersRaw || undefined,
    body: bodyRaw || undefined,
    useToken,
    collectionId: activeCollectionId ?? undefined,
    collectionSource: activeCollectionSource || undefined,
  });
  localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(items));

  showToast(
    "success",
    activeCollectionId ? "API Scenario disimpan ke collection ini" : "API Scenario disimpan",
  );
});

/* ------------------------------------------------------------------
 * Edit API Scenario
 * ---------------------------------------------------------------- */
let editingApiScenarioId: string | null = null;

function openApiEditModal(id: string) {
  const item = getApiScenarios().find((s) => s.id === id);
  if (!item) {
    showToast("error", "Scenario tidak ditemukan");
    return;
  }
  editingApiScenarioId = id;
  (document.getElementById("api-edit-name") as HTMLInputElement).value = item.name ?? "";
  (document.getElementById("api-edit-method") as HTMLSelectElement).value = item.method ?? "GET";
  (document.getElementById("api-edit-url") as HTMLInputElement).value = item.url ?? "";
  (document.getElementById("api-edit-headers") as HTMLTextAreaElement).value = item.headers ?? "";
  (document.getElementById("api-edit-body") as HTMLTextAreaElement).value = item.body ?? "";
  (document.getElementById("api-edit-use-token") as HTMLInputElement).checked = item.useToken ?? true;

  const modal = document.getElementById("api-edit-modal");
  modal?.classList.remove("hidden");
  modal?.classList.add("flex");
}

function closeApiEditModal() {
  const modal = document.getElementById("api-edit-modal");
  modal?.classList.add("hidden");
  modal?.classList.remove("flex");
  editingApiScenarioId = null;
}

document.getElementById("close-api-edit-modal")?.addEventListener("click", closeApiEditModal);
document.getElementById("api-edit-cancel")?.addEventListener("click", closeApiEditModal);
document.getElementById("api-edit-modal")?.addEventListener("click", (e) => {
  if (e.target === document.getElementById("api-edit-modal")) closeApiEditModal();
});

document.getElementById("api-edit-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!editingApiScenarioId) return;

  const name = (document.getElementById("api-edit-name") as HTMLInputElement).value.trim();
  const method = (document.getElementById("api-edit-method") as HTMLSelectElement).value;
  const url = (document.getElementById("api-edit-url") as HTMLInputElement).value.trim();
  const headersRaw = (document.getElementById("api-edit-headers") as HTMLTextAreaElement).value.trim();
  const bodyRaw = (document.getElementById("api-edit-body") as HTMLTextAreaElement).value.trim();
  const useToken = (document.getElementById("api-edit-use-token") as HTMLInputElement).checked;

  if (!name) {
    showToast("error", "Nama scenario wajib diisi");
    return;
  }
  if (!url) {
    showToast("error", "URL wajib diisi");
    return;
  }
  if (headersRaw && headersRaw.startsWith("{") && !isValidJson(headersRaw)) {
    showToast("error", "Headers bukan JSON yang valid");
    return;
  }
  if (bodyRaw && !isValidJson(bodyRaw)) {
    showToast("error", "Request Body bukan JSON yang valid");
    return;
  }

  const items = getApiScenarios();
  const item = items.find((s) => s.id === editingApiScenarioId);
  if (!item) {
    showToast("error", "Scenario tidak ditemukan");
    closeApiEditModal();
    return;
  }
  item.name = name;
  item.method = method;
  item.url = url;
  item.headers = headersRaw || undefined;
  item.body = bodyRaw || undefined;
  item.useToken = useToken;

  localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(items));
  closeApiEditModal();

  showToast("success", "API Scenario diperbarui");
});

/* ------------------------------------------------------------------
 * Edit Swagger Collection
 * ---------------------------------------------------------------- */

let editingCollectionId: string | null = null;

function openSwaggerEditModal(colId: string) {
  const col = getSwaggerCollections().find((c) => c.id === colId);
  if (!col) {
    showToast("error", "Collection tidak ditemukan");
    return;
  }
  editingCollectionId = colId;
  (document.getElementById("swagger-edit-source") as HTMLInputElement).value = col.source ?? "";
  const originEl = document.getElementById("swagger-edit-origin");
  const countEl = document.getElementById("swagger-edit-count");
  if (originEl) originEl.textContent = col.baseOrigin || "—";
  if (countEl) countEl.textContent = `${col.endpoints?.length ?? 0} endpoint`;
  (document.getElementById("swagger-edit-reimport") as HTMLInputElement).checked = false;

  const modal = document.getElementById("swagger-edit-modal");
  modal?.classList.remove("hidden");
  modal?.classList.add("flex");
}

function closeSwaggerEditModal() {
  const modal = document.getElementById("swagger-edit-modal");
  modal?.classList.add("hidden");
  modal?.classList.remove("flex");
  editingCollectionId = null;
}

document.getElementById("close-swagger-edit-modal")?.addEventListener("click", closeSwaggerEditModal);
document.getElementById("swagger-edit-cancel")?.addEventListener("click", closeSwaggerEditModal);
document.getElementById("swagger-edit-modal")?.addEventListener("click", (e) => {
  if (e.target === document.getElementById("swagger-edit-modal")) closeSwaggerEditModal();
});

document.getElementById("swagger-edit-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!editingCollectionId) return;

  const source = (document.getElementById("swagger-edit-source") as HTMLInputElement).value.trim();
  const reimport = (document.getElementById("swagger-edit-reimport") as HTMLInputElement).checked;
  if (!source) {
    showToast("error", "Sumber API wajib diisi");
    return;
  }

  const cols = getSwaggerCollections();
  const col = cols.find((c) => c.id === editingCollectionId);
  if (!col) {
    showToast("error", "Collection tidak ditemukan");
    closeSwaggerEditModal();
    return;
  }

  let nextBaseOrigin = col.baseOrigin;
  let nextEndpoints = col.endpoints;

  if (reimport) {
    let parsed: URL;
    try {
      parsed = new URL(source);
    } catch {
      showToast("error", "Sumber API bukan URL yang valid untuk di-import");
      return;
    }
    const submitBtn = document.getElementById("swagger-edit-submit") as HTMLButtonElement | null;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Mengimpor…";
    }
    try {
      nextEndpoints = await importSwagger(source);
      nextBaseOrigin = parsed.origin;
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengimpor Swagger");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Simpan Perubahan";
      }
      return;
    }
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Simpan Perubahan";
    }
  }

  col.source = source;
  col.baseOrigin = nextBaseOrigin;
  col.endpoints = nextEndpoints;
  localStorage.setItem(SWAGGER_COLLECTIONS_KEY, JSON.stringify(cols));

  // Samakan label collection pada scenario yang sudah ada.
  const scenarios = getApiScenarios();
  let touched = false;
  for (const s of scenarios) {
    if (s.collectionId === col.id && s.collectionSource !== col.source) {
      s.collectionSource = col.source;
      touched = true;
    }
  }
  if (touched) localStorage.setItem(API_SCENARIOS_KEY, JSON.stringify(scenarios));

  // Kalau collection ini sedang dibuka, segarkan tampilan runner-nya.
  if (activeCollectionId === col.id) {
    activeCollectionSource = col.source;
    const titleEl = document.getElementById("swagger-collection-title");
    if (titleEl) titleEl.textContent = col.source;
    renderSwaggerEndpoints(col.endpoints, col.baseOrigin);
    // Base origin bisa berubah lewat edit — filter riwayat harus ikut menyesuaikan.
    loadApiHistory();
  }

  closeSwaggerEditModal();

  showToast(
    "success",
    reimport
      ? `Collection diperbarui & ${col.endpoints.length} endpoint diimpor ulang`
      : "Collection diperbarui",
  );
});

document.getElementById("api-test-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const method = (document.getElementById("api-method") as HTMLSelectElement).value;
  const url = (document.getElementById("api-url") as HTMLInputElement).value;
  const headersRaw = (document.getElementById("api-headers") as HTMLTextAreaElement | null)?.value.trim() || "";
  const bodyRaw = (document.getElementById("api-body") as HTMLTextAreaElement | null)?.value.trim() || "";
  const useToken = (document.getElementById("api-use-token") as HTMLInputElement | null)?.checked ?? true;
  const out = document.getElementById("api-test-result");
  if (!out) return;
  out.classList.remove("hidden");
  out.textContent = "Menjalankan API test...";
  try {
    let headers: Record<string, string> = {};
    if (headersRaw) {
      if (headersRaw.startsWith("{")) {
        headers = JSON.parse(headersRaw);
      } else {
        headers["Authorization"] = headersRaw.startsWith("Bearer ")
          ? headersRaw
          : `Bearer ${headersRaw}`;
      }
    }
    if (useToken && getToken() && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${getToken()}`;
    }
    const body = bodyRaw ? JSON.parse(bodyRaw) : undefined;
    const res = await runApiTest({ method, url, headers, body, persist: true });
    let formattedBody = res.body_preview || "";
    if (formattedBody) {
      try {
        formattedBody = JSON.stringify(JSON.parse(formattedBody), null, 2);
      } catch {
        // keep raw text if not valid JSON
      }
      formattedBody = formattedBody
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
    out.innerHTML = `
      <p><strong>Status:</strong> ${res.status} (${res.passed ? "PASSED" : "FAILED"}) • <strong>Latency:</strong> ${res.latency_ms} ms</p>
      <p><strong>Security Headers:</strong> HSTS: ${res.security.hsts ? "✓" : "✕"} | X-Frame-Options: ${res.security.x_frame_options ? "✓" : "✕"} | X-Content-Type: ${res.security.x_content_type_options ? "✓" : "✕"} | Stack Leak: ${res.security.stack_trace_leak ? "⚠️ YA" : "Aman"}</p>
      ${
        formattedBody
          ? `<div class="mt-3">
              <div class="mb-1 flex items-center justify-between">
                <span class="text-[11px] font-semibold uppercase tracking-wide text-ink/60">Response Body</span>
                <button type="button" id="copy-api-body-btn" class="rounded border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink hover:bg-ink/5">Copy</button>
              </div>
              <pre class="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-emerald-300">${formattedBody}</pre>
            </div>`
          : ""
      }
    `;
    document.getElementById("copy-api-body-btn")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(res.body_preview || "");
        showToast("success", "Response body disalin");
      } catch {
        showToast("error", "Gagal menyalin");
      }
    });
    showToast(res.passed ? "success" : "error", `API Test: ${res.status} (${res.latency_ms}ms)`);
    // Beri tahu bila URL yang diuji bukan milik collection yang sedang dibuka,
    // supaya hasilnya tidak terlihat "hilang" dari tabel riwayat.
    const testedOrigin = normalizeOrigin(url);
    const scopeOrigin = getActiveCollectionOrigin();
    if (scopeOrigin && testedOrigin && testedOrigin !== scopeOrigin) {
      out.insertAdjacentHTML(
        "beforeend",
        `<p class="mt-2 text-xs text-amber-600">Riwayat request ini tercatat pada ${testedOrigin}, di luar collection ${scopeOrigin}, jadi tidak ikut tampil di tabel riwayat di bawah.</p>`,
      );
    }
    // Segarkan riwayat karena hasil ini baru tersimpan.
    loadApiHistory();
  } catch (err) {
    out.textContent = err instanceof Error ? err.message : "Gagal menjalankan API test";
  }
});

document.getElementById("load-test-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = (document.getElementById("load-url") as HTMLInputElement).value;
  const requests = Number((document.getElementById("load-count") as HTMLInputElement).value || 50);
  const method = (document.getElementById("load-method") as HTMLSelectElement | null)?.value || "GET";
  const concurrency = Number(
    (document.getElementById("load-concurrency") as HTMLInputElement | null)?.value || 10,
  );
  const headersRaw = (document.getElementById("load-headers") as HTMLTextAreaElement | null)?.value.trim() || "";
  const bodyRaw = (document.getElementById("load-body") as HTMLTextAreaElement | null)?.value.trim() || "";

  const out = document.getElementById("load-test-result");
  if (!out) return;

  let headers: Record<string, string> | undefined;
  let body: unknown;
  try {
    if (headersRaw) headers = JSON.parse(headersRaw);
    if (bodyRaw) body = JSON.parse(bodyRaw);
  } catch {
    showError("Headers atau Body bukan JSON yang valid");
    return;
  }

  out.classList.remove("hidden");
  out.textContent = `Mengirim ${requests} request (${concurrency} paralel)...`;
  try {
    const res = await runLoadTest({ url, requests, method, concurrency, headers, body });
    out.innerHTML = `
      <p><strong>Total:</strong> ${res.total} | <strong class="text-emerald-600">Sukses:</strong> ${res.success_count} | <strong class="text-red-600">Gagal:</strong> ${res.failed_count}</p>
      <p><strong>Latency:</strong> p50 ${res.p50_latency_ms} ms • p95 ${res.p95_latency_ms} ms • p99 ${res.p99_latency_ms} ms</p>
      <p class="text-ink/60">Avg ${res.avg_latency_ms} ms • Min ${res.min_latency_ms} ms • Max ${res.max_latency_ms} ms • ${res.requests_per_sec} req/s • total ${res.duration_ms} ms</p>
    `;
    showToast("success", `Load test selesai (${res.success_count}/${res.total} sukses)`);
  } catch (err) {
    out.textContent = err instanceof Error ? err.message : "Gagal menjalankan load test";
  }
});

/* ------------------------------------------------------------------
 * Riwayat API Test
 * ---------------------------------------------------------------- */

/** Penanda urutan permintaan riwayat; respons lama tidak boleh menimpa yang baru. */
let apiHistoryRequestId = 0;

async function loadApiHistory() {
  const el = document.getElementById("api-history-list");
  if (!el) return;
  el.textContent = "Memuat riwayat...";
  // Riwayat mengikuti API yang sedang dibuka. Tanpa collection aktif,
  // tampilkan semua riwayat.
  const origin = getActiveCollectionOrigin();
  const requestId = ++apiHistoryRequestId;
  const scopeEl = document.getElementById("api-history-scope");
  if (scopeEl) {
    scopeEl.textContent = origin
      ? `Hanya menampilkan riwayat untuk ${origin} (API yang sedang dibuka).`
      : "Menampilkan seluruh riwayat API test dari semua API.";
  }
  try {
    const rows = await listApiTestHistory(50, origin) as any[];
    // Collection bisa berganti selagi request berjalan — abaikan hasil yang basi.
    if (requestId !== apiHistoryRequestId) return;
    if (rows.length === 0) {
      el.textContent = origin
        ? `Belum ada riwayat untuk ${origin}. Jalankan API test pada API ini.`
        : "Belum ada riwayat. Jalankan API test untuk mulai mencatat.";
      return;
    }
    el.innerHTML = `
      <div class="overflow-x-auto rounded-lg border border-line">
        <table class="w-full border-collapse text-left text-sm">
          <thead class="bg-ink/5 text-xs font-semibold uppercase text-ink/70">
            <tr>
              <th class="border-b border-r border-line px-3 py-2.5">Waktu</th>
              <th class="border-b border-r border-line px-3 py-2.5">Method</th>
              <th class="border-b border-r border-line px-3 py-2.5">URL</th>
              <th class="border-b border-r border-line px-3 py-2.5">Status</th>
              <th class="border-b border-r border-line px-3 py-2.5">Latency</th>
              <th class="border-b border-line px-3 py-2.5">Security</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line text-ink/80">
            ${rows
              .map((r) => {
                const ok = r.passed;
                const cls = ok ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700";
                const sec = [
                  r.hsts ? "HSTS" : null,
                  r.x_frame_options ? "XFO" : null,
                  r.x_content_type_options ? "XCTO" : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—";
                const when = r.created_at ? new Date(r.created_at).toLocaleString("id-ID") : "-";
                return `<tr class="hover:bg-ink/5 transition">
                  <td class="border-r border-line px-3 py-2 text-xs text-ink/60">${when}</td>
                  <td class="border-r border-line px-3 py-2 font-mono text-xs">${r.method}</td>
                  <td class="border-r border-line px-3 py-2 font-mono text-xs text-ink/70 break-all">${r.url}</td>
                  <td class="border-r border-line px-3 py-2">
                    <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}">${r.status_code ?? "ERR"} ${ok ? "PASS" : "FAIL"}</span>
                  </td>
                  <td class="border-r border-line px-3 py-2 text-xs">${r.latency_ms} ms</td>
                  <td class="px-3 py-2 text-[11px] text-ink/60">${sec}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    if (requestId !== apiHistoryRequestId) return;
    el.textContent = err instanceof Error ? err.message : "Gagal memuat riwayat API test";
  }
}

// Refresh manual melewati cache singkat agar riwayat selalu terbaru.
document.getElementById("refresh-api-history")?.addEventListener("click", () => {
  invalidateApiCache();
  loadApiHistory();
});
document.getElementById("clear-api-history")?.addEventListener("click", async () => {
  const origin = getActiveCollectionOrigin();
  const question = origin
    ? `Hapus semua riwayat API test untuk ${origin}? Riwayat API lain tidak terhapus.`
    : "Hapus semua riwayat API test dari semua API?";
  if (!(await confirmDelete(question))) return;
  try {
    await clearApiTestHistory(origin);
    showToast("success", origin ? `Riwayat ${origin} dihapus` : "Riwayat API test dihapus");
    loadApiHistory();
  } catch (err) {
    showError(err instanceof Error ? err.message : "Gagal menghapus riwayat");
  }
});

  // Render awal
  renderApiScenarios();
  renderSwaggerCollections();
  loadApiHistory();
