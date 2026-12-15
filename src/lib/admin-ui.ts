/**
 * Helper UI bersama untuk semua halaman admin.
 *
 * Dulu semuanya menumpuk di satu `dashboard.astro`; sekarang dipisah agar
 * setiap halaman hanya memuat kode yang benar-benar dipakainya.
 */
import Swal from "sweetalert2";
import { getStoredUser, getToken } from "./api";

export type ToastIcon = "success" | "error" | "info" | "warning";

/** Notifikasi kecil di pojok kanan atas. */
export function showToast(icon: ToastIcon, title: string): void {
  Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
  });
}

/** Dialog konfirmasi untuk aksi merusak. */
export async function confirmDelete(title: string, text = "Data yang dihapus tidak dapat dikembalikan."): Promise<boolean> {
  const res = await Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    confirmButtonText: "Ya, Hapus",
    cancelButtonText: "Batal",
  });
  return Boolean(res.isConfirmed);
}

/** Tampilkan error: toast + banner di atas konten. */
export function showError(msg: string): void {
  showToast("error", msg);
  const banner = document.getElementById("dash-error");
  if (!banner) return;
  banner.textContent = msg;
  banner.classList.remove("hidden");
}

export function clearError(): void {
  const banner = document.getElementById("dash-error");
  if (banner) banner.classList.add("hidden");
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Modal informasi serbaguna (markup-nya ada di AdminLayout). */
export function showInfoModal(title: string, html: string): void {
  const titleEl = document.getElementById("info-modal-title");
  const bodyEl = document.getElementById("info-modal-body");
  const modal = document.getElementById("info-modal");
  if (titleEl) titleEl.textContent = title;
  if (bodyEl) bodyEl.innerHTML = html;
  modal?.classList.remove("hidden");
  modal?.classList.add("flex");
}

export function closeInfoModal(): void {
  const modal = document.getElementById("info-modal");
  modal?.classList.add("hidden");
  modal?.classList.remove("flex");
}

/** Rute setiap menu admin, satu tempat agar konsisten. */
export const ADMIN_ROUTES = {
  overview: "/dashboard",
  projects: "/dashboard/projects",
  scenarios: "/dashboard/scenarios",
  runs: "/dashboard/runs",
  reports: "/dashboard/reports",
  "api-test": "/dashboard/api-test",
  settings: "/dashboard/settings",
} as const;

export type AdminPage = keyof typeof ADMIN_ROUTES;

/** Pindah halaman admin (pengganti switchTab versi lama). */
export function gotoPage(page: AdminPage, params?: Record<string, string>): void {
  showPageLoading("Memuat halaman...");
  const base = ADMIN_ROUTES[page] ?? ADMIN_ROUTES.overview;
  if (!params || Object.keys(params).length === 0) {
    window.location.href = base;
    return;
  }
  const qs = new URLSearchParams(params).toString();
  window.location.href = `${base}?${qs}`;
}

/** Render bar pagination standar (Menampilkan 1-10 dari N | Prev | Hal X/Y | Next). */
export function renderPagination(
  container: HTMLElement | null,
  opts: {
    page: number;
    pageSize: number;
    total: number;
    label: string;
    onPageChange: (nextPage: number) => void;
  },
): void {
  if (!container) return;
  const totalPages = Math.max(1, Math.ceil(opts.total / opts.pageSize));
  const page = Math.min(Math.max(1, opts.page), totalPages);
  const start = opts.total === 0 ? 0 : (page - 1) * opts.pageSize + 1;
  const end = Math.min(page * opts.pageSize, opts.total);

  container.innerHTML = `
    <span>Menampilkan ${start}–${end} dari ${opts.total} ${opts.label}</span>
    <div class="flex items-center gap-2">
      <button type="button" data-pg="prev" class="rounded border border-line px-2.5 py-1 text-xs ${page <= 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-ink/5"}" ${page <= 1 ? "disabled" : ""}>Prev</button>
      <span class="text-xs font-medium text-ink">Hal ${page} / ${totalPages}</span>
      <button type="button" data-pg="next" class="rounded border border-line px-2.5 py-1 text-xs ${page >= totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-ink/5"}" ${page >= totalPages ? "disabled" : ""}>Next</button>
    </div>
  `;

  container.querySelector('[data-pg="prev"]')?.addEventListener("click", () => {
    if (page > 1) opts.onPageChange(page - 1);
  });
  container.querySelector('[data-pg="next"]')?.addEventListener("click", () => {
    if (page < totalPages) opts.onPageChange(page + 1);
  });
}

/** Tampilkan global loading overlay yang bisa dipanggil dari halaman mana saja. */
export function showPageLoading(message = "Memproses..."): void {
  let el = document.getElementById("global-page-loading");
  if (!el) {
    el = document.createElement("div");
    el.id = "global-page-loading";
    el.className =
      "fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-[1px]";
    el.innerHTML = `
      <div class="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-3.5 shadow-xl">
        <div class="h-5 w-5 animate-spin rounded-full border-2 border-brand/20 border-t-brand"></div>
        <span id="global-page-loading-text" class="text-sm font-medium text-ink"></span>
      </div>
    `;
    document.body.appendChild(el);
  }
  const textEl = document.getElementById("global-page-loading-text");
  if (textEl) textEl.textContent = message;
  el.classList.remove("hidden");
  el.classList.add("flex");
}

/** Sembunyikan global loading overlay. */
export function hidePageLoading(): void {
  const el = document.getElementById("global-page-loading");
  if (!el) return;
  el.classList.add("hidden");
  el.classList.remove("flex");
}

/** Ambil parameter dari query string. */
export function queryParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * Pastikan user sudah login. Mengembalikan `true` bila boleh lanjut.
 * Bila belum, tampilkan notice dan kembalikan `false`.
 */
export function requireAuth(): boolean {
  const user = getStoredUser();
  const token = getToken();
  const content = document.getElementById("dash-content");
  const unauth = document.getElementById("dash-unauth");

  if (token && user) {
    content?.classList.remove("hidden");
    const nameEl = document.getElementById("user-name");
    const avatarEl = document.getElementById("user-avatar");
    if (nameEl) nameEl.textContent = user.name;
    if (avatarEl && !localStorage.getItem("browser_tester_avatar")) {
      avatarEl.textContent = user.name.slice(0, 2).toUpperCase();
    }
    return true;
  }

  unauth?.classList.remove("hidden");
  return false;
}

/** Render ulang ikon Lucide setelah DOM berubah. */
export function refreshIcons(): void {
  (window as unknown as { lucide?: { createIcons: () => void } }).lucide?.createIcons();
}