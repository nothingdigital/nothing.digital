# Current state

Goal: hybrid lead-gen activation (Approach C) + admin ops leverage pack.
Status: inbound cleanup + admin visibility pack + ops-leverage pack shipped uncommitted. Owner boxes open (Instantly / Listmonk / Places).
Current step: owner applies migrations + env keys; starts Instantly warmup + Listmonk drip.
Next action: owner preflight; optional commit of agent changes.
Updated: 2026-08-09

## Plan

- [x] audit agents (map, outbound, inbound, growth)
- [x] design approved (hybrid C) → spec + plan written
- [x] Calendly on confirm email + success UI
- [x] Honest nurture Day-0 + email footer cleanup
- [x] Always team Resend (+ n8n fan-out)
- [x] Umami events (contact_submit, newsletter_subscribe, calendly_click)
- [x] Delete AvailabilityWidget mock + dead import
- [x] Docs: conversion-boost + this board
- [ ] Owner: Instantly DNS/warmup ≥14d
- [ ] Owner: Listmonk 0/3/7 drip + E2E
- [ ] Owner: GOOGLE_PLACES_API_KEY on Vercel + live lead-finder / map
- [ ] Owner: confirm mig 005 + **009** (map lat/lng); review CSV → Instantly (admin export only)
- [ ] Owner: founding-client slot 1
- [ ] Keep AI outbound personalization OFF for first send

## Decisions

- Approach C hybrid.
- Cold ≠ warm ≠ transactional.
- Contact nurture = Resend Day-0 only if score > 60; no Listmonk auto-subscribe.
- Admin Instantly export only — ignore CLI `instantly-import-*.csv` until after review.
- Spec: `docs/superpowers/specs/2026-08-07-lead-gen-design.md`
- Plan: `docs/superpowers/plans/2026-08-07-lead-gen.md`

## Dead ends

- Full ML scoring; Instantly API; Calendly→CRM; self-serve scheduler; fake availability slots.

## Progress log

- Ponytail cleanup applied (6 agents): components, site/brand, admin app, lib/admin+kb, lib core, scripts/e2e. Skipped: `database.ts` gen types, editing applied migrations, `body_text` drop, cookie-consent→`<dialog>`.
- Ponytail full-code review (278/278): findings-only report `docs/runbooks/archive/ponytail-full-review-2026-08-08.md` (~−1090 lines upper bound). Re-run: `docs/runbooks/ponytail-full-review.md`.
- Admin outbound map: `/admin/outbound/map` (MapLibre + Places → lead pins; Berry AL). Spec `2026-08-08-admin-outbound-map-design.md`. Needs Places key on Vercel + mig 009.
- Implemented inbound cleanup: templates, contact route dual-notify, success Calendly CTA, Umami helper, deleted AvailabilityWidget.
- Audits: activation gap not tooling gap; dual DNC remains manual for pilot.
- Admin visibility pack (2026-08-09): pipeline funnel strip + stale-leads panel on `/admin` home (`src/lib/admin/pipeline.ts`); invoice aging buckets + per-row days-overdue on `/admin/billing` (`daysOverdue`/`summarizeInvoiceAging` in `client-ops.ts`). Pure reads, no migrations. 233/233 tests, type-check + build clean. Uncommitted.
- Env note: vitest needed arm64 rolldown binding dropped into `node_modules/@rolldown/binding-darwin-arm64` (install fetched x64 only); reinstalls may need it again.
- Implemented KB-to-newsletter repurposing in admin docs module (`src/lib/ai.ts`, `src/lib/listmonk-campaigns.ts`, `src/app/admin/docs/[pageId]/page.tsx`). AI HITL draft → Listmonk draft campaign; button shown only for approved pages.
- Admin ops-leverage pack (2026-08-09): DNC/suppression manager (`/admin/outbound/suppression`) + DNC auto-filter on Instantly CSV export; outbound campaign tracker (`exported_at`/`sent_at`/`replied_at`) with manual mark-sent/replied; Umami stats panel on `/admin`; daily ops digest cron email (`/api/cron/daily-ops-digest` + `vercel.json`); quote/proposal generator (`/admin/quotes`, `quotes` table + PDF reuse); client portal polish (assets + active work); founding-client tracker on `/admin/clients`; KB-to-newsletter repurposing. 249/249 tests, type-check + build clean. Migrations to apply: `010_outbound_campaign_tracking.sql`, `011_quotes.sql`. Env keys to set: `UMAMI_API_KEY`, `CRON_SECRET`, `LISTMONK_API_KEY`.
