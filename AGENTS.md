# AGENTS.md — Engineering, UI & Team Data Standards

> Authoritative rules for all AI agents and contributors working in this repository (React + TypeScript + Vite + Tailwind CSS + Framer Motion + Firestore + Supabase + Vercel API).
> กติกากลางสำหรับ AI Agent และทีมพัฒนา เพื่อคุมคุณภาพ UI, ความเร็วระบบ และความปลอดภัยของข้อมูลที่ทำงานร่วมกันเป็นทีม

---

## Core Principles (8 Non-Negotiable Rules)

### 1. Zero Duplicate Copy & Single-Action-Per-Screen
*(ห้ามข้อความซ้ำ และห้ามวางปุ่มที่ทำหน้าที่เดียวกันหลายจุดในหน้าจอเดียว)*

- **DO:** Assign **one canonical button/control per action** in any view, toolbar, or modal. Audit existing controls before adding new ones; consolidate or relocate rather than duplicating.
- **DO:** Say something once in the right place (title, label, or inline state).
- **DON'T:** Repeat identical actions across header, inline banner, and footer, or echo the same instruction in modal subtitles, helper paragraphs, placeholders, and tooltips.

---

### 2. Respect User Intelligence (Icon-Driven, Zero Hand-Holding)
*(ให้เกียรติผู้ใช้ ไม่ต้องอธิบายทุกอย่างเหมือนผู้ใช้ไม่รู้เรื่อง — ใช้ไอคอนและเครื่องมือมาตรฐานที่คุ้นเคย)*

- **DO:** Communicate standard actions (`Copy`, `Refresh`, `Open Link`, `Filter`, `Settings`, `Close`, `Retry`) with crisp Lucide icons + `aria-label` + concise desktop `title` tooltip.
- **DO:** Rely on familiar UI affordances, visual hierarchy, and live state transitions instead of verbose explanatory captions.
- **DON'T:** Fill screens with tutorial paragraphs, obvious helper text ("Click here to search..."), or redundant onboarding callouts. Reserve prose strictly for non-obvious business rules, destructive confirmations, or actionable error recovery.

---

### 3. Anti-AI-Slop & Clear Visual Reading Flow
*(คุมลำดับสายตาให้ชัด ไม่ให้ข้อมูลล้นจนไม่รู้จะอ่านจากไหนไปไหน และไม่ดูเป็น AI Slop)*

- **DO:** Enforce one clear reading hierarchy per viewport (`Header → Primary CTA → Filter → Content`) with a single dominant focal anchor.
- **DO:** Use flat, single-elevation surfaces with crisp `1px` borders, quiet unboxed metadata separated by `·`, `min-w-0` + `truncate`/`line-clamp-*` for dynamic strings, and `font-mono tabular-nums` for all numbers, counters, and timestamps.
- **DO:** Pair every semantic status color with an explicit icon and/or text label (never color alone).
- **DON'T:** Nest bordered cards inside bordered cards, use thick left accent bars (`border-l-4`), wrap static metadata in pill badge clusters, add decorative pulsing dots, or dump walls of unprioritized context onto one screen.

---

### 4. Multi-User Team-First & Strict `localStorage` Boundaries
*(คิดเสมอว่าระบบนี้มีทีมงานใช้พร้อมกันหลายคนจากหลายเครื่อง — ห้ามเก็บข้อมูลธุรกิจหรือสถานะร่วมใน `localStorage` ผิดวัตถุประสงค์)*

> **Incident Guardrail (บทเรียนสำคัญ):** Storing authoritative state in `localStorage` and syncing it back to Cloud previously caused stale browser caches on one teammate's machine to overwrite newer cloud data permanently. This pattern is strictly forbidden.

- **DO:** Persist all shared business entities, statuses, quotas, drafts needed by teammates, and operational telemetry in Cloud storage (**Firestore** or **Supabase**) as the single source of truth.
- **DO:** Restrict `localStorage` strictly to:
  1. Harmless **per-device UI preferences** (e.g., collapsed sidebar, active filter, UI theme).
  2. **Read-through warm display caches** used solely for instant first-paint rendering—which must **always** hydrate from Cloud and **never** overwrite newer Cloud records.
- **DON'T:** Use `localStorage` as the primary store for any multi-user state, never auto-push hydrated `localStorage` blobs back to Cloud on page/modal load, and never store OAuth access tokens or API secrets in `localStorage`.

---

### 5. Peak System Performance & Zero-Lag Execution
*(ออกแบบให้ใช้ Performance ของระบบอย่างคุ้มค่าและลื่นที่สุด)*

- **Render Isolation (แยกรอบ Render):** Isolate high-frequency state (1-second elapsed timers, active-row shimmer, hover states) inside leaf components so ticking clocks or single-item progress never re-render entire lists (20–1,000+ rows) or parent modals.
- **Bounded I/O & Smart Caching (จำกัดโหลดและแคชให้ถูกจุด):**
  - Never perform unbounded full-table fetches—always enforce explicit limits or server-side pagination.
  - Cache invariant lookups in memory during a session (e.g., Google Drive folder hierarchy IDs) and run heavy media or rate-limited API batches sequentially/throttled rather than firing 20+ simultaneous uploads.
  - Fire non-critical background telemetry asynchronously (non-blocking) so primary user workflows stay fast.
- **60fps GPU Motion & Modularity:**
  - Animate only GPU-compositor properties (`transform`, `opacity`) via Framer Motion (`motion/react`), honoring `useReducedMotion()`.
  - **Never** mix CSS `transition-*` or CSS `transform` classes on `<motion.*>` elements.
  - Keep every source file modular, strictly typed (zero `any`), and **under 800 lines** (soft target: 200–450 lines).

---

### 6. Conflict Guard, Atomic Updates & Recoverability
*(กันข้อมูลทีมทับกันเมื่อแก้ไขพร้อมกัน และต้องกู้คืนข้อมูลได้เสมอ)*

- **DO:** Use **field-level partial patches** (updating only changed keys) or **atomic database operations / RPCs** (e.g., PostgreSQL `FOR UPDATE` row locking, atomic counter increments) whenever multiple teammates can touch the same record.
- **DO:** Guard shared updates with **optimistic concurrency checks (`version`)** or **monotonic timestamp guards (`incoming.updated_at >= existing.updated_at`)** so an older delayed response or stale tab can never overwrite fresher data.
- **DO:** Enforce **Soft Delete (`deleted_at TIMESTAMPTZ NULL`)** and audit columns (`created_at`, `updated_at`, `created_by`, `updated_by`) on business-critical tables instead of irreversible hard deletes.
- **DO:** Surface non-destructive sync/conflict states with explicit retry actions so teammates never lose work silently.
- **DON'T:** Overwrite entire cloud documents with stale full-object client snapshots, silently swallow write failures, or hard-delete production business records without recovery paths.

---

### 7. Unified Release Versioning & What's New Discipline
*(คุมเลขเวอร์ชันและหน้าต่าง "มีอะไรใหม่" จากแหล่งเดียว — แยกรอบฟีเจอร์ใหญ่ออกจากแก้บั๊กย่อยเสมอ)*

- **Single Source of Truth:** `src/constants/releaseNotes.json` is the sole authority for both the What's New modal (`WhatsNewModal`) and the Vercel build manifest (`vite.config.ts` → `/version.json`). Never hardcode version numbers elsewhere.
- **DO (Major Feature / User-Visible Release):** When shipping new user-facing features or notable UX upgrades intended for team announcement, prepend a new release entry at the top of `src/constants/releaseNotes.json` with a bumped minor version (e.g., `v3.7` → `v3.8`), a new unique `id`, and concise Thai `headline`, `summary`, and categorized `items` (`feature` / `improvement` / `fix`).
- **DON'T (Minor Bugfix / Copy / Styling Tweak):** Do **not** create a new release entry or change the latest `id` for minor bugfixes, copy tweaks, or small styling refinements—let Vercel's automatic build timestamp notify the update banner without triggering a What's New popup for teammates.

---

### 8. Channel-Agnostic Branding & Script Templates (Multi-Channel Single-Repo)
*(โค้ดชุดเดียวแยกเปิดได้หลายช่อง — ห้ามเขียนตายชื่อช่อง โลโก้ หรือรูปแบบสคริปต์และปี พ.ศ. ลงในโค้ดใหม่)*

- **DO (Dynamic Brand & Logo):** Read channel name, subtitle, logo, browser tab title, favicon, and fallback filename slug exclusively from the centralized channel brand store hydrated from Supabase (`cms_system_settings` → `brandProfile`). Store uploaded logos in Supabase Storage (`studio-avatars/brand-logo/`) and validate HTTPS URLs before rendering.
- **DO (Centralized Script & Date Templates):** Route all editor scripts, voiceover TTS scripts, series/EP headers, default intro/outro lines, export credit lines, and date era formatting (`BE` พ.ศ. / `AD` ค.ศ.) through the centralized `scriptTemplate` helpers (`channelBrandUtils` / `episodeScriptGenerator`) so Thai and international channels operate cleanly from the same codebase.
- **DO (Admin-Only & Read-Through Warm Cache):** Enforce **Admin-only** writes for `brandProfile`, `scriptTemplate`, and `channelName` in both UI and update actions. Permit a minimal read-through warm display cache in `localStorage` strictly for instant pre-login brand rendering (`channelName`, `channelSubtitle`, `channelLogoUrl`) alongside the optional `get_public_channel_brand` RPC—never writing that cache back to Cloud.
- **DON'T:** Hardcode `"เรียงเรื่องลั่น"`, static `logo.png` imports, Thai-only script prefixes, or fixed `+ 543` BE offsets directly inside feature components, exporters, or utilities. Never grant Editors permission to alter channel branding, and never persist large Base64 logo blobs inside `cms_system_settings`.

---

## Pre-Output 8-Point Self-Audit Checklist

Before completing any feature, UI edit, or database change, verify all 8 items:

1. **Deduplication:** Are there any duplicate buttons, repeated labels, or redundant instructions on the same screen?
2. **Respect the User:** Can any verbose helper text be replaced by a clear icon (`aria-label` + tooltip) or standard UI pattern?
3. **Visual Hierarchy:** Is the reading flow effortless, free of nested card clutter, static pill overload, and overflowing text?
4. **Team-First Storage:** Will this still behave accurately if 5 teammates open and edit it on 5 machines simultaneously—without misusing `localStorage`?
5. **Performance:** Are renders isolated, queries bounded, animations GPU-only (zero Framer Motion vs. CSS conflicts), and all files `< 800` lines?
6. **Anti-Overwrite Safety:** Are writes atomic/partial, guarded against stale overwrites, and recoverable via Soft Delete / audit timestamps?
7. **Release Versioning:** If shipping a major user-facing feature, is `src/constants/releaseNotes.json` updated cleanly—and left untouched for minor bugfixes?
8. **Multi-Channel Safety:** Are channel names, logos, filenames, script wording, and date era (`BE`/`AD`) pulled from the centralized Supabase-backed brand/template store with Admin-only write guards and no hardcoded channel strings?
