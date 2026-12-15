<p align="center">
  <img src="src/assets/Testorn.jpeg" alt="Testron Studio" width="220" />
</p>

# Testron Studio – Automated Browser & API Testing

**Testron Studio** adalah antarmuka web (Astro + Tailwind CSS) untuk platform pengujian otomatis **Browser Tester** berbasis Rust, Axum, SQLx, Redis, dan headless WebDriver.

---

## Fitur Utama

- **Landing Pages**: Home, About, How it works, Contact Us, Privacy Policy, dan Terms & Conditions.
- **Dashboard & Projects**: Kelola daftar project, base URL, `env_vars`, serta eksekusi paralel (*multitasking*) semua scenario dalam 1 klik.
- **Scenarios**: Builder & editor skenario JSON/YAML, import/export, jadwal otomatis (Cron), dan *Console & Network Error Assertion* (`check_errors`).
- **Test Runs**: Pantau progres eksekusi secara live (baik single run maupun multi-progress paralel).
- **Reports**: Ringkasan Pass/Fail, grafik statistik, detail langkah, screenshot error, dan export JSON/Markdown.
- **API & Load Test**: Import OpenAPI/Swagger (`openapi.json`), uji endpoint langsung dengan pretty-print JSON response, Security Header Check, dan Load/Stress Testing.

---

## Quick Start

Persyaratan: **Node.js 22.23.4 atau lebih baru** (lihat `.nvmrc`).

```bash
npm install
npm run dev
```

Buka `http://localhost:4321`.

| Command | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan development server |
| `npm run build` | Build static site ke folder `dist/` |
| `npm run preview` | Preview hasil build secara lokal |
| `npm run check` | Type-check Astro (`astro check`) |
