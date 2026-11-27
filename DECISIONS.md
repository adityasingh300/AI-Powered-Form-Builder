# Architectural Decisions — FormCraft AI

This document outlines the architecture, trade-offs, security hardening, and enhancements implemented in **FormCraft AI**.

## 1. Core Architectural Choices

- **Single Normalized Field Pipeline:** `FormField::normalizeAttributes()` normalizes field payloads uniformly whether they originate from the Visual Canvas, Monaco JSON Schema editor, AI generation, Document Import, or Version Rollback. Keys (`snake_case` deduplicated per form), field types, choice options, validation rules, and `conditional_logic` (`show_if`) remain consistent between `form_fields` rows and the JSON schema snapshot.
- **Synchronous AI Generation with Full Telemetry:** Running AI requests synchronously inside `FormController::generate` avoids polling deadlocks in serverless/single-process environments while still persisting complete execution logs (`model`, `latency_ms`, token counts, errors) to `ai_generation_logs`. When no `AI_API_KEY` is configured, `AiService` switches to a deterministic **Smart Local Architect** so local demos and tests work out of the box.
- **Hybrid Document Import:** `DocumentImportService` parses Word documents recursively (`PhpWord` paragraphs, lists, and form tables) and spreadsheets (`PhpSpreadsheet` headers plus sample data rows) deterministically first, then optionally refines types/options with Gemini AI before letting the user review and open the form in the visual studio.

## 2. Advanced Capabilities

1. **Form Versioning & Instant Rollback:** Every creation, schema mutation, AI modification, and rollback snapshots the full schema into `form_versions`. Users can browse the version timeline inside the **Versions** tab of Form Studio and restore any snapshot in one click.
2. **Conditional Logic (`show_if`) Across Client & Server:** Fields can define `equals`, `not_equals`, `contains`, or `not_empty` rules referencing another field. Both `FormRenderer` (React) and `FormSubmissionController::store` (Laravel) evaluate the exact same visibility logic so hidden required fields never trigger spurious server validation failures.
3. **Full-Dataset Analytics & CSV Safety:** `Form::analyticsSummary()` aggregates metrics across the entire `form_submissions` dataset (rather than only the paginated slice), powering 14-day submission trends, star-rating averages, and choice breakdowns. CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, tab, CR).
4. **Queued Webhooks & Security Hardening:** Submissions dispatch `SendFormWebhook` asynchronously with production SSRF protection (blocking loopback/private IP ranges), public endpoints enforce rate limiting (`throttle:30,1`), and private forms block unauthorized public views/submissions.

## 3. Production Notes

- **File Storage:** Uploaded files currently use Laravel's `public` disk; switching `FILESYSTEM_DISK=s3` in `.env` enables persistent cloud object storage for horizontal or serverless deployments.
- **Queue Workers:** With `QUEUE_CONNECTION=database` or `redis`, run `php artisan queue:work` so outbound webhook retries execute outside the HTTP request cycle.
