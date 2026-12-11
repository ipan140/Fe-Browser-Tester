/**
 * Visual Step Editor
 * ------------------
 * Menggantikan textarea JSON mentah untuk menyusun steps scenario.
 *
 * Prinsip:
 * - JSON tetap menjadi format penyimpanan (backend tidak berubah).
 * - Editor ini hanya lapisan UI: baca JSON → form per step → tulis JSON lagi.
 * - Mode "JSON" tetap tersedia untuk pengguna teknis / copy-paste.
 */

export type StepValue = Record<string, unknown>;
export type Step = { action: string; [key: string]: unknown };

interface FieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "select" | "checkbox";
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  optional?: boolean;
  help?: string;
  /** Lebar kolom: penuh atau setengah. */
  width?: "full" | "half";
}

interface ActionDef {
  action: string;
  label: string;
  group: string;
  /** Warna chip method-like untuk membedakan kategori. */
  tone: "nav" | "action" | "assert" | "check";
  fields: FieldDef[];
}

export const ACTIONS: ActionDef[] = [
  {
    action: "goto",
    label: "Buka Halaman",
    group: "Navigasi",
    tone: "nav",
    fields: [{ key: "path", label: "Path / URL", type: "text", placeholder: "/login" }],
  },
  {
    action: "click",
    label: "Klik",
    group: "Interaksi",
    tone: "action",
    fields: [{ key: "selector", label: "Selector CSS", type: "text", placeholder: "#submit" }],
  },
  {
    action: "fill",
    label: "Isi Input",
    group: "Interaksi",
    tone: "action",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: "input[name='email']" },
      {
        key: "value",
        label: "Nilai",
        type: "text",
        placeholder: "user@example.com atau {{USER_LOGIN}}",
        help: "Gunakan {{NAMA_VAR}} untuk mengambil nilai dari Environment Variables project.",
      },
    ],
  },
  {
    action: "select_option",
    label: "Pilih Dropdown",
    group: "Interaksi",
    tone: "action",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: "select#role" },
      { key: "value", label: "Value / Label opsi", type: "text", placeholder: "admin" },
    ],
  },
  {
    action: "hover",
    label: "Arahkan Kursor",
    group: "Interaksi",
    tone: "action",
    fields: [{ key: "selector", label: "Selector CSS", type: "text", placeholder: ".menu-item" }],
  },
  {
    action: "press_key",
    label: "Tekan Tombol",
    group: "Interaksi",
    tone: "action",
    fields: [
      {
        key: "selector",
        label: "Selector (opsional)",
        type: "text",
        placeholder: "kosongkan untuk kirim ke halaman",
        optional: true,
      },
      { key: "key", label: "Tombol", type: "text", placeholder: "Enter" },
    ],
  },
  {
    action: "scroll",
    label: "Scroll",
    group: "Interaksi",
    tone: "action",
    fields: [
      {
        key: "y",
        label: "Piksel (negatif = ke atas)",
        type: "number",
        placeholder: "600",
      },
    ],
  },
  {
    action: "wait",
    label: "Tunggu",
    group: "Waktu",
    tone: "nav",
    fields: [{ key: "ms", label: "Durasi (ms)", type: "number", placeholder: "1000" }],
  },
  {
    action: "wait_for_selector",
    label: "Tunggu Elemen",
    group: "Waktu",
    tone: "nav",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: ".dashboard" },
      {
        key: "timeout_ms",
        label: "Timeout (ms, opsional)",
        type: "number",
        placeholder: "10000",
        optional: true,
      },
    ],
  },
  {
    action: "assert_text",
    label: "Pastikan Teks",
    group: "Assertion",
    tone: "assert",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: "h1" },
      { key: "expected", label: "Teks yang diharapkan", type: "text", placeholder: "Dashboard" },
    ],
  },
  {
    action: "assert_url",
    label: "Pastikan URL",
    group: "Assertion",
    tone: "assert",
    fields: [{ key: "contains", label: "URL mengandung", type: "text", placeholder: "/dashboard" }],
  },
  {
    action: "assert_visible",
    label: "Pastikan Terlihat",
    group: "Assertion",
    tone: "assert",
    fields: [{ key: "selector", label: "Selector CSS", type: "text", placeholder: "#welcome" }],
  },
  {
    action: "assert_not_present",
    label: "Pastikan Tidak Ada",
    group: "Assertion",
    tone: "assert",
    fields: [{ key: "selector", label: "Selector CSS", type: "text", placeholder: ".error-banner" }],
  },
  {
    action: "assert_count",
    label: "Pastikan Jumlah",
    group: "Assertion",
    tone: "assert",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: ".row" },
      { key: "expected", label: "Jumlah diharapkan", type: "number", placeholder: "5" },
    ],
  },
  {
    action: "assert_attribute",
    label: "Pastikan Atribut",
    group: "Assertion",
    tone: "assert",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: "input#email" },
      { key: "attribute", label: "Nama atribut", type: "text", placeholder: "placeholder" },
      { key: "value", label: "Nilai diharapkan", type: "text", placeholder: "Email" },
    ],
  },
  {
    action: "assert_value",
    label: "Pastikan Nilai Input",
    group: "Assertion",
    tone: "assert",
    fields: [
      { key: "selector", label: "Selector CSS", type: "text", placeholder: "input#email" },
      { key: "value", label: "Nilai diharapkan", type: "text", placeholder: "user@example.com" },
    ],
  },
  {
    action: "check_errors",
    label: "Cek Error Console",
    group: "Pemeriksaan",
    tone: "check",
    fields: [],
  },
  {
    action: "screenshot",
    label: "Ambil Screenshot",
    group: "Pemeriksaan",
    tone: "check",
    fields: [{ key: "name", label: "Nama file", type: "text", placeholder: "setelah-login" }],
  },
  {
    action: "set_viewport",
    label: "Atur Ukuran Layar",
    group: "Pemeriksaan",
    tone: "check",
    fields: [
      { key: "width", label: "Lebar", type: "number", placeholder: "1280", width: "half" },
      { key: "height", label: "Tinggi", type: "number", placeholder: "800", width: "half" },
    ],
  },
  {
    action: "execute_js",
    label: "Jalankan JavaScript",
    group: "Pemeriksaan",
    tone: "check",
    fields: [
      {
        key: "script",
        label: "Script",
        type: "textarea",
        placeholder: "return document.title;",
      },
    ],
  },
  {
    action: "api_request",
    label: "Panggil API",
    group: "API",
    tone: "check",
    fields: [
      {
        key: "method",
        label: "Method",
        type: "select",
        options: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map((m) => ({
          value: m,
          label: m,
        })),
        width: "half",
      },
      { key: "url", label: "URL", type: "text", placeholder: "https://api.example.com/health" },
      {
        key: "expected_status",
        label: "Status diharapkan (opsional)",
        type: "number",
        placeholder: "200",
        optional: true,
      },
    ],
  },
];

export function getActionDef(action: string): ActionDef | undefined {
  return ACTIONS.find((a) => a.action === action);
}

/** Kelompokkan aksi untuk dropdown, mempertahankan urutan. */
export function groupedActions(): Array<{ group: string; items: ActionDef[] }> {
  const order: string[] = [];
  const map = new Map<string, ActionDef[]>();
  for (const a of ACTIONS) {
    if (!map.has(a.group)) {
      map.set(a.group, []);
      order.push(a.group);
    }
    map.get(a.group)!.push(a);
  }
  return order.map((g) => ({ group: g, items: map.get(g)! }));
}

const TONE_CLASS: Record<string, string> = {
  nav: "border-emerald-200 bg-emerald-50 text-emerald-700",
  action: "border-blue-200 bg-blue-50 text-blue-700",
  assert: "border-amber-200 bg-amber-50 text-amber-700",
  check: "border-line bg-ink/5 text-ink/70",
};

export function toneClass(action: string): string {
  const def = getActionDef(action);
  return TONE_CLASS[def?.tone ?? "check"] ?? TONE_CLASS.check;
}

/** Buat step baru dengan nilai default sesuai definisi aksi. */
export function makeStep(action: string): Step {
  const def = getActionDef(action);
  const step: Step = { action };
  if (!def) return step;
  for (const f of def.fields) {
    if (f.type === "number") {
      if (!f.optional) step[f.key] = f.key === "ms" ? 1000 : 0;
    } else if (f.type === "select") {
      step[f.key] = f.options?.[0]?.value ?? "";
    } else {
      step[f.key] = "";
    }
  }
  return step;
}

/** Ringkas satu step menjadi teks pendek untuk daftar. */
export function summarize(step: Step): string {
  const a = String(step.action ?? "");
  switch (a) {
    case "goto":
      return String(step.path ?? "");
    case "click":
    case "hover":
    case "assert_visible":
    case "assert_not_present":
      return String(step.selector ?? "");
    case "fill":
    case "select_option":
      return `${step.selector ?? ""} → ${step.value ?? ""}`;
    case "press_key":
      return step.selector ? `${step.selector} → ${step.key}` : String(step.key ?? "");
    case "scroll":
      return `y: ${step.y ?? 0}`;
    case "wait":
      return `${step.ms ?? 0} ms`;
    case "wait_for_selector":
      return String(step.selector ?? "");
    case "assert_text":
      return `${step.selector ?? ""} ≈ "${step.expected ?? ""}"`;
    case "assert_url":
      return String(step.contains ?? "");
    case "assert_count":
      return `${step.selector ?? ""} = ${step.expected ?? 0}`;
    case "assert_attribute":
      return `${step.selector ?? ""}[${step.attribute ?? ""}] = ${step.value ?? ""}`;
    case "assert_value":
      return `${step.selector ?? ""} = ${step.value ?? ""}`;
    case "screenshot":
      return String(step.name ?? "");
    case "set_viewport":
      return `${step.width ?? 0} × ${step.height ?? 0}`;
    case "execute_js":
      return String(step.script ?? "").slice(0, 60);
    case "api_request":
      return `${step.method ?? "GET"} ${step.url ?? ""}`;
    case "check_errors":
      return "console + JS errors";
    default:
      return "";
  }
}

export function parseSteps(json: string): Step[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s) => s && typeof s === "object" && "action" in s) as Step[];
  } catch {
    return [];
  }
}

export function serializeSteps(steps: Step[]): string {
  return JSON.stringify(steps, null, 2);
}
