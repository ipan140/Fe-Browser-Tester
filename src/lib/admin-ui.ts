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
} as const;

export type AdminPage = keyof typeof ADMIN_ROUTES;

/** Pindah halaman admin (pengganti switchTab versi lama). */
export function gotoPage(page: AdminPage, params?: Record<string, string>): void {
  const base = ADMIN_ROUTES[page] ?? ADMIN_ROUTES.overview;
  if (!params || Object.keys(params).length === 0) {
    window.location.href = base;
    return;
  }
  const qs = new URLSearchParams(params).toString();
  window.location.href = `${base}?${qs}`;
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