import { screenshotUrl } from "./api";

/**
 * Template Report PDF (A4) untuk satu Test Run.
 *
 * Alur: window dibuka lebih dulu secara sinkron (agar tidak diblokir popup
 * blocker), lalu dokumen diisi setelah data report selesai diambil.
 */

export interface ReportPdfMeta {
  projectName: string;
  scenarioName: string;
  scenarioId?: string;
  projectBaseUrl?: string;
}

type AnyRecord = Record<string, any>;

const esc = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function formatDuration(ms: unknown): string {
  const n = Number(ms ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "0 ms";
  if (n >= 60000) return `${(n / 60000).toFixed(2)} mnt`;
  if (n >= 1000) return `${(n / 1000).toFixed(2)} dtk`;
  return `${Math.round(n)} ms`;
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "medium",
  });
}

/** Backend mengirim `{ run, steps }`; data lama bisa flat. Normalkan keduanya. */
function normalizeReport(raw: AnyRecord) {
  const run: AnyRecord = raw?.run && typeof raw.run === "object" ? raw.run : raw ?? {};
  const steps: AnyRecord[] = Array.isArray(raw?.steps)
    ? raw.steps
    : Array.isArray(run?.steps)
      ? run.steps
      : [];
  return { run, steps };
}

function statusMeta(status: string) {
  const s = (status || "unknown").toLowerCase();
  if (s === "passed" || s === "completed" || s === "success") {
    return { label: "PASSED", cls: "ok" };
  }
  if (s === "failed" || s === "error") return { label: "FAILED", cls: "bad" };
  if (s === "running" || s === "queued") return { label: s.toUpperCase(), cls: "warn" };
  return { label: s.toUpperCase() || "UNKNOWN", cls: "warn" };
}

/** Buka window kosong secara sinkron, supaya lolos dari popup blocker. */
export function openReportPdfWindow(): Window | null {
  const win = window.open("", "_blank");
  if (!win) return null;
  win.document.open();
  win.document.write(
    `<!doctype html><meta charset="utf-8"><title>Menyiapkan report…</title>` +
      `<body style="font-family:ui-sans-serif,system-ui,sans-serif;padding:40px;color:#111">` +
      `<p style="font-size:14px">Menyiapkan report PDF…</p></body>`,
  );
  win.document.close();
  return win;
}

export function renderReportPdf(win: Window, raw: AnyRecord, meta: ReportPdfMeta): void {
  const { run, steps } = normalizeReport(raw);

  const runId = String(run.id ?? run.run_id ?? "—");
  const scenarioId = String(run.scenario_id ?? meta.scenarioId ?? "—");
  const status = statusMeta(String(run.status ?? "unknown"));

  const passed = steps.filter((s) => String(s.status).toLowerCase() === "passed").length;
  const failed = steps.filter((s) => String(s.status).toLowerCase() === "failed").length;
  const failedSteps = steps.filter((s) => String(s.status).toLowerCase() === "failed");

  const withShot = steps
    .map((s) => ({ step: s, url: screenshotUrl(s.screenshot_path) }))
    .filter((x) => Boolean(x.url)) as Array<{ step: AnyRecord; url: string }>;

  const generatedAt = new Date().toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "medium",
  });

  const stepRows = steps.length
    ? steps
        .map((s, i) => {
          const st = statusMeta(String(s.status ?? ""));
          const shot = screenshotUrl(s.screenshot_path);
          const detail = s.error_message
            ? `<span class="err-text">${esc(s.error_message)}</span>`
            : shot
              ? `<span class="shot-tag">📷 screenshot</span>`
              : "—";
          return `<tr>
            <td class="num">${esc(s.step_index ?? i)}</td>
            <td class="mono">${esc(s.action ?? "—")}</td>
            <td><span class="pill ${st.cls}">${esc(st.label)}</span></td>
            <td class="num">${esc(formatDuration(s.duration_ms))}</td>
            <td>${detail}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="5" class="empty">Tidak ada detail step pada run ini.</td></tr>`;

  const failureBlocks = failedSteps.length
    ? failedSteps
        .map((s) => {
          const shot = screenshotUrl(s.screenshot_path);
          return `<article class="failure">
            <h3>Step #${esc(s.step_index ?? "?")} — <span class="mono">${esc(s.action ?? "")}</span></h3>
            <p class="failure-meta">Durasi ${esc(formatDuration(s.duration_ms))}</p>
            ${
              s.error_message
                ? `<pre class="errbox">${esc(s.error_message)}</pre>`
                : `<p class="muted">Tidak ada pesan error yang tersimpan.</p>`
            }
            ${
              shot
                ? `<figure>
                     <img src="${esc(shot)}" alt="Screenshot kegagalan step ${esc(s.step_index ?? "")}" />
                     <figcaption>Bukti screenshot — step #${esc(s.step_index ?? "")} (${esc(s.action ?? "")})</figcaption>
                   </figure>`
                : `<p class="muted no-shot">Screenshot tidak tersedia untuk step ini.</p>`
            }
          </article>`;
        })
        .join("")
    : "";

  const gallery = withShot.length
    ? `<section class="block">
         <h2>Lampiran Bukti Screenshot</h2>
         <div class="gallery">
           ${withShot
             .map(
               ({ step, url }) => `<figure class="gallery-item">
                 <img src="${esc(url)}" alt="Screenshot step ${esc(step.step_index ?? "")}" />
                 <figcaption>
                   <strong>#${esc(step.step_index ?? "")}</strong> ${esc(step.action ?? "")}
                   <span class="pill ${statusMeta(String(step.status ?? "")).cls}">${esc(
                     statusMeta(String(step.status ?? "")).label,
                   )}</span>
                 </figcaption>
               </figure>`,
             )
             .join("")}
         </div>
       </section>`
    : "";

  const runError = run.error_message
    ? `<div class="runerror"><strong>Error:</strong> ${esc(run.error_message)}</div>`
    : "";

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Test Report — ${esc(runId)}</title>
<style>
  @page { size: A4; margin: 14mm 12mm; }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: #f5f5f5;
    color: #111;
    font-family: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 11px;
    line-height: 1.5;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .toolbar {
    position: sticky; top: 0; z-index: 10;
    display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
    padding: 12px 20px;
    background: #ffffff;
    border-bottom: 1px solid #e3e3e3;
  }
  .toolbar button {
    font: inherit; font-size: 12px; font-weight: 600;
    padding: 8px 16px; border-radius: 6px;
    border: 1px solid #ff4820; background: #ff4820; color: #fff;
    cursor: pointer;
  }
  .toolbar button.ghost { background: #fff; color: #111; border-color: #d4d4d4; }
  .toolbar span { font-size: 11px; color: #737373; }

  .page {
    background: #fff;
    max-width: 210mm;
    margin: 20px auto;
    padding: 16mm 14mm;
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.08);
  }

  /* ---------- Header ---------- */
  .doc-head {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
    padding-bottom: 12px;
    border-bottom: 2px solid #111;
  }
  .eyebrow {
    margin: 0 0 2px; font-size: 9px; font-weight: 700;
    letter-spacing: 0.14em; text-transform: uppercase; color: #ff4820;
  }
  .doc-head h1 { margin: 0; font-size: 21px; line-height: 1.15; letter-spacing: -0.02em; }
  .doc-head .sub { margin: 4px 0 0; font-size: 11px; color: #5e5e5e; }
  .badge {
    flex: 0 0 auto;
    padding: 6px 14px; border-radius: 999px;
    font-size: 11px; font-weight: 700; letter-spacing: 0.06em;
  }
  .badge.ok  { background: #edf9f4; color: #047857; border: 1px solid #a7e3c8; }
  .badge.bad { background: #fef2f2; color: #b91c1c; border: 1px solid #f5b5b5; }
  .badge.warn{ background: #fffbeb; color: #b45309; border: 1px solid #f3d9a4; }

  /* ---------- Meta grid ---------- */
  .meta {
    display: grid; grid-template-columns: repeat(3, 1fr);
    gap: 8px 18px;
    margin: 14px 0 0;
    padding: 12px 14px;
    background: #fafafa; border: 1px solid #e3e3e3; border-radius: 6px;
  }
  .meta div { min-width: 0; }
  .meta dt { font-size: 8.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373; margin: 0; }
  .meta dd { margin: 1px 0 0; font-size: 10.5px; word-break: break-all; }

  /* ---------- Summary ---------- */
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0 0; }
  .card { padding: 10px 12px; border: 1px solid #e3e3e3; border-radius: 6px; }
  .card p { margin: 0; font-size: 8.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373; }
  .card strong { display: block; margin-top: 2px; font-size: 18px; line-height: 1.2; }
  .card.ok strong { color: #047857; }
  .card.bad strong { color: #b91c1c; }

  /* ---------- Sections ---------- */
  .block { margin-top: 18px; }
  .block h2 {
    margin: 0 0 8px; font-size: 12px; letter-spacing: 0.02em;
    padding-bottom: 5px; border-bottom: 1px solid #e3e3e3;
  }

  table { width: 100%; border-collapse: collapse; font-size: 10px; }
  thead th {
    text-align: left; font-size: 8.5px; letter-spacing: 0.07em; text-transform: uppercase;
    color: #5e5e5e; background: #f5f5f5;
    padding: 6px 8px; border: 1px solid #e3e3e3;
  }
  tbody td { padding: 5px 8px; border: 1px solid #ededed; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #fcfcfc; }
  td.num { text-align: right; white-space: nowrap; }
  td.empty { text-align: center; color: #737373; padding: 14px; }
  .mono { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 9.5px; }

  .pill {
    display: inline-block; padding: 1px 7px; border-radius: 999px;
    font-size: 8.5px; font-weight: 700; letter-spacing: 0.04em; white-space: nowrap;
  }
  .pill.ok  { background: #edf9f4; color: #047857; }
  .pill.bad { background: #fef2f2; color: #b91c1c; }
  .pill.warn{ background: #fffbeb; color: #b45309; }

  .err-text { color: #b91c1c; }
  .shot-tag { color: #5e5e5e; }

  .runerror {
    margin-top: 12px; padding: 9px 12px;
    background: #fef2f2; border: 1px solid #f5b5b5; border-left: 3px solid #b91c1c;
    border-radius: 4px; color: #7f1d1d; font-size: 10px;
  }

  /* ---------- Failures ---------- */
  .failure {
    margin-top: 10px; padding: 12px;
    border: 1px solid #e3e3e3; border-left: 3px solid #b91c1c; border-radius: 4px;
    break-inside: avoid; page-break-inside: avoid;
  }
  .failure h3 { margin: 0; font-size: 11px; }
  .failure-meta { margin: 2px 0 0; font-size: 9.5px; color: #737373; }
  .errbox {
    margin: 8px 0 0; padding: 8px 10px;
    background: #111; color: #fca5a5;
    border-radius: 4px; font-family: ui-monospace, Consolas, monospace;
    font-size: 9px; line-height: 1.45;
    white-space: pre-wrap; word-break: break-word;
  }
  .muted { color: #737373; font-size: 10px; margin: 6px 0 0; }
  .no-shot { font-style: italic; }

  figure { margin: 10px 0 0; }
  figure img {
    display: block; width: 100%; max-height: 105mm; object-fit: contain;
    border: 1px solid #d4d4d4; border-radius: 4px; background: #fafafa;
  }
  figcaption { margin-top: 4px; font-size: 8.5px; color: #737373; }

  /* ---------- Gallery ---------- */
  .gallery { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .gallery-item { break-inside: avoid; page-break-inside: avoid; }
  .gallery-item img { max-height: 62mm; }

  footer {
    margin-top: 22px; padding-top: 8px;
    border-top: 1px solid #e3e3e3;
    font-size: 8.5px; color: #737373;
    display: flex; justify-content: space-between; gap: 12px;
  }

  @media print {
    html, body { background: #fff; }
    .no-print { display: none !important; }
    .page { margin: 0; padding: 0; max-width: none; box-shadow: none; }
    thead { display: table-header-group; }
    tr, .card, .meta { break-inside: avoid; page-break-inside: avoid; }
    .block h2 { break-after: avoid; page-break-after: avoid; }
  }
</style>
</head>
<body>

<div class="toolbar no-print">
  <button type="button" onclick="window.print()">Simpan sebagai PDF</button>
  <button type="button" class="ghost" onclick="window.close()">Tutup</button>
  <span>Dialog cetak terbuka otomatis — pilih &ldquo;Save as PDF&rdquo;.</span>
</div>

<main class="page">

  <header class="doc-head">
    <div>
      <p class="eyebrow">Browser Tester</p>
      <h1>Test Run Report</h1>
      <p class="sub">${esc(meta.projectName)} — ${esc(meta.scenarioName)}</p>
    </div>
    <div class="badge ${status.cls}">${esc(status.label)}</div>
  </header>

  <dl class="meta">
    <div><dt>Run ID</dt><dd class="mono">${esc(runId)}</dd></div>
    <div><dt>Scenario ID</dt><dd class="mono">${esc(scenarioId)}</dd></div>
    <div><dt>Status</dt><dd>${esc(status.label)}</dd></div>
    <div><dt>Durasi</dt><dd>${esc(formatDuration(run.duration_ms))}</dd></div>
    <div><dt>Mulai</dt><dd>${esc(formatDate(run.started_at))}</dd></div>
    <div><dt>Selesai</dt><dd>${esc(formatDate(run.finished_at))}</dd></div>
    <div><dt>Project</dt><dd>${esc(meta.projectName)}</dd></div>
    <div><dt>Scenario</dt><dd>${esc(meta.scenarioName)}</dd></div>
    <div><dt>Base URL</dt><dd class="mono">${esc(meta.projectBaseUrl || "—")}</dd></div>
  </dl>

  <div class="summary">
    <div class="card"><p>Total Step</p><strong>${steps.length}</strong></div>
    <div class="card ok"><p>Passed</p><strong>${passed}</strong></div>
    <div class="card bad"><p>Failed</p><strong>${failed}</strong></div>
    <div class="card"><p>Durasi</p><strong>${esc(formatDuration(run.duration_ms))}</strong></div>
  </div>

  ${runError}

  <section class="block">
    <h2>Langkah Pengujian</h2>
    <table>
      <thead>
        <tr>
          <th style="width:38px">#</th>
          <th style="width:110px">Aksi</th>
          <th style="width:74px">Status</th>
          <th style="width:74px">Durasi</th>
          <th>Keterangan</th>
        </tr>
      </thead>
      <tbody>${stepRows}</tbody>
    </table>
  </section>

  ${
    failedSteps.length
      ? `<section class="block">
           <h2>Kegagalan &amp; Bukti Screenshot</h2>
           ${failureBlocks}
         </section>`
      : ""
  }

  ${gallery}

  <footer>
    <span>Dibuat otomatis oleh Browser Tester — ${esc(generatedAt)}</span>
    <span>Run ${esc(runId.slice(0, 8))}</span>
  </footer>

</main>

<script>
  (function () {
    var imgs = Array.prototype.slice.call(document.images);
    var pending = imgs.filter(function (i) { return !i.complete; }).length;
    var printed = false;

    function fail(img) {
      img.style.display = "none";
      var note = document.createElement("p");
      note.className = "muted no-shot";
      note.textContent = "Screenshot tersimpan tetapi gagal dimuat dari server artifacts.";
      if (img.parentNode) img.parentNode.appendChild(note);
    }

    function maybePrint() {
      if (printed) return;
      printed = true;
      try { window.focus(); window.print(); } catch (e) {}
    }

    imgs.forEach(function (img) {
      img.addEventListener("error", function () { fail(img); });
      img.addEventListener("load", function () {
        pending--;
        if (pending <= 0) setTimeout(maybePrint, 250);
      });
    });

    if (!imgs.length) setTimeout(maybePrint, 350);
    else setTimeout(maybePrint, 4000);
  })();
</script>

</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
