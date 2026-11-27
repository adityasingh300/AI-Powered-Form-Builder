# 🧠 FormCraft AI — AI-Powered Form Builder

<p align="center">
  <img src="https://img.shields.io/badge/Laravel-FF2D20?style=for-the-badge&logo=laravel&logoColor=white"/>
  <img src="https://img.shields.io/badge/PHP_8.3+-777BB4?style=for-the-badge&logo=php&logoColor=white"/>
  <img src="https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white"/>
  <img src="https://img.shields.io/badge/Gemini_AI-4285F4?style=for-the-badge&logo=google&logoColor=white"/>
  <img src="https://img.shields.io/badge/License-MIT-brightgreen?style=for-the-badge"/>
</p>

<p align="center">
  <strong>FormCraft AI</strong> is a full-stack, AI-powered Form Builder built with Laravel, Inertia.js, React, and Tailwind CSS. Create forms in seconds using natural language prompts, import existing Word (<code>.docx</code>) or Excel/CSV (<code>.xlsx</code>/<code>.csv</code>) files, customize fields with drag-and-drop and two-way Monaco JSON editing, enforce conditional logic and dynamic server validation, and inspect real-time response analytics.
</p>

---

## ✨ Key Features

- **AI Form Architect (`Create & Modify`):** Describe any workflow in plain English to generate complete multi-field forms or refine existing schemas (`"Make phone required"`). Integrates Google Gemini with a built-in deterministic smart-architect fallback when no API key is configured.
- **Hybrid Document Import (`.docx`, `.xlsx`, `.xls`, `.csv`):** Parses Word paragraphs, lists, and form tables (`phpoffice/phpword`) as well as spreadsheet headers and sample rows (`phpoffice/phpspreadsheet`) to infer types, options, and required flags with optional Gemini refinement.
- **Two-Way Visual Builder & Monaco JSON Schema:** Drag-and-drop canvas (`@dnd-kit`) supporting 12 field types (`text`, `textarea`, `number`, `email`, `phone`, `date`, `dropdown`, `radio`, `checkbox`, `rating`, `file`, `heading`) synchronized two-way with an embedded Monaco JSON editor.
- **Interactive Live Preview & Conditional Logic (`show_if`):** Configure field-level `equals`, `not_equals`, `contains`, and `not_empty` visibility rules. Both the client renderer (`FormView` & `Live Preview`) and Laravel submission validator evaluate visibility identically so hidden required fields never block submission.
- **Dynamic Server-Side Validation & File Uploads:** Automatically compiles Laravel validation rules per field (`email`, `numeric`, `min`/`max`, `regex`, `Rule::in` for choice options, 1–5 star `rating`, and `file` extension/size enforcement).
- **Schema Versioning & One-Click Rollback:** Automatically records versioned JSON snapshots (`form_versions`) on saves, AI edits, and rollbacks, allowing instant restoration to any prior version.
- **Full-Dataset Analytics, Search & CSV Export:** Tracks views, conversion rates, 14-day submission trends, star-rating averages, and option distributions across all responses—plus server-backed search, full-submission inspection modals, and formula-injection-safe CSV exports.
- **Outbound Webhooks & Security Hardening:** Dispatches queued `form.submitted` JSON webhook events (`SendFormWebhook`) with SSRF validation, Sanctum-protected API routes, rate-limited public endpoints, and shareable `/f/{token}` public links.

---

## 🏗️ Project Structure

```text
AI-Powered-Form-Builder/
├── app/
│   ├── Http/Controllers/Api/
│   │   ├── FormController.php            # Form CRUD, AI generation, import, duplicate, versioning
│   │   └── FormSubmissionController.php  # Dynamic validation, conditional logic, search & CSV export
│   ├── Jobs/
│   │   └── SendFormWebhook.php           # Queued outbound webhook dispatcher with SSRF guard
│   ├── Models/
│   │   ├── AiGenerationLog.php           # Prompt, model, token & latency telemetry
│   │   ├── Form.php                      # Schema sync, versioning & full-dataset analytics
│   │   ├── FormField.php                 # Field type constants & schema attribute normalizer
│   │   ├── FormSubmission.php            # JSON submission payload & request metadata
│   │   └── FormVersion.php               # Historical schema snapshots
│   └── Services/
│       ├── AiService.php                 # Gemini API client + local smart-architect fallback
│       └── DocumentImportService.php     # Hybrid Word/Excel/CSV parser & type inference
├── database/
│   ├── migrations/                       # Relational + JSON schema, versions, submissions & logs
│   └── seeders/DatabaseSeeder.php        # Seeds demo account, sample forms & analytics responses
├── resources/js/
│   ├── Components/
│   │   ├── FormBuilder/
│   │   │   ├── FieldConfigSidebar.jsx    # 12 field blocks, validation rules & show_if editor
│   │   │   ├── FormBuilderCanvas.jsx     # Drag-and-drop field canvas (@dnd-kit)
│   │   │   └── JsonSchemaEditor.jsx      # Two-way Monaco JSON schema editor
│   │   ├── ApplicationLogo.jsx           # FormCraft AI vector brand mark
│   │   └── FormRenderer.jsx              # Shared interactive renderer (ratings, files, show_if)
│   ├── Pages/
│   │   ├── Dashboard.jsx                 # KPIs, AI prompt bar, document importer & form manager
│   │   ├── FormBuilderPage.jsx           # Studio (Visual, Live Preview, JSON, Versions, Settings)
│   │   ├── FormView.jsx                  # Public form view & validation handler
│   │   ├── SubmissionsView.jsx           # Analytics charts, searchable table & inspection modal
│   │   └── Welcome.jsx                   # Product landing page
│   └── utils/formHelpers.js              # Shared field normalizers & conditional logic evaluator
├── routes/
│   ├── api.php                           # Sanctum-authenticated builder & throttled submission APIs
│   └── web.php                           # Inertia pages, `/forms/{form}` & `/f/{token}` public routes
├── tests/Feature/
│   ├── AiGenerationAndImportTest.php     # Gemini mock, local fallback, CSV/XLSX/DOCX import tests
│   ├── FormManagementTest.php            # CRUD, ownership 403 checks, duplicate & public tokens
│   ├── FormSubmissionValidationTest.php  # Dynamic rules, file upload & conditional logic tests
│   ├── FormVersioningTest.php            # Snapshot creation & rollback verification
│   └── WebhookExportAndSearchTest.php    # Webhook queuing, search & CSV injection protection
├── DECISIONS.md                          # Architectural notes & engineering trade-offs
├── LICENSE                               # MIT License
├── composer.json
└── package.json
```

---

## 💻 Getting Started (Developers)

### Prerequisites

- **PHP** `>= 8.3` (with `curl`, `fileinfo`, `gd`, `mbstring`, `openssl`, `pdo_sqlite` / `pdo_mysql`, `zip`)
- **Composer**
- **Node.js** `>= 18` & **npm**

### Step 1 — Clone the Repository

```bash
git clone https://github.com/adityasingh300/AI-Powered-Form-Builder.git
cd AI-Powered-Form-Builder
```

### Step 2 — Install Dependencies

```bash
composer install
npm install
```

### Step 3 — Configure Environment & Database

```bash
cp .env.example .env
php artisan key:generate
```

SQLite works out of the box for local development, or configure MySQL 8+ credentials inside `.env`.

### Step 4 — Migrate, Seed & Build Assets

```bash
php artisan migrate --seed
npm run build
```

> **Demo Account (from Seeder):**  
> Email: `test@example.com` · Password: `password`  
> Includes pre-seeded sample forms and submission analytics so you can explore the full studio immediately.

### Step 5 — Run Tests & Local Server

```bash
# Run the full PHPUnit test suite
php artisan test

# Start Laravel + Queue + Vite dev servers
composer run dev
```

---

## 🔑 Optional Gemini AI Configuration

To enable live Google Gemini schema generation and document refinement, add your API key in `.env`:

```env
AI_API_KEY=your_gemini_api_key
AI_MODEL=gemini-2.5-flash
```

> If `AI_API_KEY` is left empty, **FormCraft AI** automatically uses its built-in **Smart Local Architect** and deterministic document inference so all generation, modification, and import workflows still function locally.

---

## 🗄️ Database Schema Overview

- `users`: Authenticated workspace owners.
- `forms`: Form metadata (`name`, `description`, `schema`, `is_public`, `public_token`, `webhook_url`, `views_count`, `version`).
- `form_fields`: Ordered normalized field definitions (`type`, `label`, `key`, `is_required`, `options`, `validation_rules`, `conditional_logic`).
- `form_versions`: Versioned schema snapshots with `version_number` and `change_summary`.
- `form_submissions`: Submitted response payloads (`data`, `ip_address`, `user_agent`).
- `ai_generation_logs`: Prompt history, model used, token usage, latency, and status.

---

## 👨‍💻 Author

**Aditya Kumar**  
🐙 GitHub: [@adityasingh300](https://github.com/adityasingh300)

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

<p align="center">Made with ❤️ by Aditya Kumar</p>
