<p align="center">
  <img src="src/assets/Testorn.jpeg" alt="Testron Studio" width="220" />
</p>

# Testron Studio – Automated Browser & API Testing

**Testron Studio** adalah antarmuka web (Astro + Tailwind CSS) untuk platform pengujian otomatis **Browser Tester** berbasis Rust, Axum, SQLx, Redis, dan headless WebDriver.

---

## Fitur Utama

- **Landing Pages**: Home, About, How it works, Contact Us, Privacy Policy, dan Terms & Conditions.
- **Dashboard & Projects**: Kelola daftar project, base URL, `env_vars`, serta eksekusi paralel (*multitasking*) semua scenario dalam 1 klik.
- **Scenarios**: Builder & editor skenario JSON/YAML, import/export, jadwal otomatis (Cron), Smart Wait (`wait_for`, `wait_until_missing`, `assert_see`, `assert_path`), `dblclick`, serta *Console & Network Error Assertion* (`check_errors`) & Accessibility (`check_a11y`).
- **Test Runs**: Pantau progres eksekusi secara live (baik single run maupun multi-progress paralel).
- **Reports**: Ringkasan Pass/Fail, grafik statistik, filter server-side, pagination, export PDF, Bug Evidence Bundle (JSON), dan kirim ke Webhook / Issue Tracker.
- **API & Load Test**: Import OpenAPI/Swagger (`openapi.json`), uji endpoint langsung dengan pretty-print JSON response, Security Header Check, dan Load/Stress Testing.
- **Settings**: Manajemen daftar Webhook & Issue Tracker (CRUD + set *Default*) yang tersimpan di database PostgreSQL.

---

## Struktur Folder

```text
FE-Browser-Tester/
├── public/
│   ├── favicon.svg              # Ikon tab browser
│   └── images/patterns/         # Pola grid SVG (grid.svg, mark-grid.svg)
├── src/
│   ├── assets/
│   │   ├── Testorn.jpeg         # Logo utama Testron Studio
│   │   └── images/
│   │       ├── contact/         # Peta lokasi halaman Contact
│   │       └── patterns/        # Background pattern (bg-orange.jpeg)
│   ├── components/
│   │   ├── admin/               # Komponen dashboard (AdminNavbar, AdminSidebar)
│   │   ├── contact/             # Form kontak (ContactForm.astro)
│   │   ├── icons/               # Ikon SVG & Lucide wrapper (Icon, LineIcon)
│   │   ├── layout/              # Header, Footer, MobileMenu, NavLinks, NewsletterForm
│   │   ├── mdx/                 # Komponen custom untuk konten MDX legal
│   │   ├── motion/              # Helper animasi (ScaleToFit.astro)
│   │   ├── sections/            # Section halaman publik (HomeHero, Hero, HeroMockup, PageHero, Principles, CtaBanner, dll.)
│   │   ├── ui/                  # Komponen UI dasar (Button, Container, Eyebrow, Logo, SectionHeading)
│   │   └── JsonLd.astro         # Schema JSON-LD SEO
│   ├── config/
│   │   ├── site.ts              # Konfigurasi global (nama, nav, footer, sosial media)
│   │   └── pages/               # Teks & data halaman publik (home, about, how-it-works, contact)
│   ├── content/
│   │   └── legal/               # Halaman legal MDX (privacy.mdx, terms.mdx)
│   ├── layouts/
│   │   ├── BaseLayout.astro     # Layout halaman publik + SEO + Header/Footer
│   │   └── AdminLayout.astro    # Layout dashboard + Auth guard + Global Loading
│   ├── lib/
│   │   ├── admin-ui.ts          # Helper UI dashboard (toast, modal, pagination, global loading)
│   │   ├── api.ts               # Client API ke backend browser_tester
│   │   ├── api-test-page.ts     # Logika halaman API & Load Test + Swagger Importer
│   │   ├── images.ts            # Loader gambar dari src/assets/images/
│   │   ├── report-pdf.ts        # Generator laporan PDF
│   │   └── utils.ts             # Utilitas umum
│   ├── pages/
│   │   ├── index.astro          # Halaman Home
│   │   ├── about.astro          # Halaman About
│   │   ├── how-it-works.astro   # Halaman How it works
│   │   ├── contact.astro        # Halaman Contact Us
│   │   ├── profile.astro        # Halaman Profil User
│   │   ├── privacy.astro        # Halaman Privacy Policy
│   │   ├── terms.astro          # Halaman Terms & Conditions
│   │   └── dashboard/
│   │       ├── index.astro      # Overview Dashboard & statistik
│   │       ├── projects.astro   # Manajemen Projects
│   │       ├── scenarios.astro  # Manajemen Scenarios & Visual Builder
│   │       ├── runs.astro       # Live Test Runs (single & paralel)
│   │       ├── reports.astro    # Riwayat Reports, Filter, Bug Bundle & Webhook
│   │       ├── api-test.astro   # API & Load Test + Swagger
│   │       └── settings.astro   # Pengaturan Webhook & Issue Tracker
│   ├── scripts/
│   │   ├── loop.ts              # Helper animasi loop mockup
│   │   └── motion.ts            # Helper scroll reveal & reduced motion
│   ├── styles/
│   │   └── global.css           # Design tokens Tailwind CSS 4
│   └── content.config.ts        # Skema Astro Content Collections
├── astro.config.mjs             # Konfigurasi Astro
├── package.json                 # Dependencies & scripts
└── tsconfig.json                # Konfigurasi TypeScript
```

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
