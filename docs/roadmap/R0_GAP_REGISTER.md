# R0 — Gap Register and Proposed Backlog

> **Status:** Draft for the product owner's agreement, 2026-12-09. R0 exit criterion: "An agreed gap register and prioritised backlog" ([FLAME_1_0_MILESTONES.md](FLAME_1_0_MILESTONES.md) §3). Requirement IDs (TR-, IR-, FV-, LD-, MP-) refer to [R0_REQUIREMENTS_REGISTER.md](R0_REQUIREMENTS_REGISTER.md); impact IDs (S, A, T, G) to [IMPLEMENTATION_IMPACT.md](IMPLEMENTATION_IMPACT.md).
>
> **Classification:** **Implemented** (code and tests found) · **Partial** · **Missing** · **N/A** (outside Flame) · **Awaiting** (needs a document or decision first).

## 1. Verification of the current release

Run on `main` at `c840ef7` (code identical to production release v10, `f13490c`; the later commits are documentation only), 2026-12-09.

| Check            | Command                                              | Result                                                                                                               |
| ---------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Type check       | `npm run typecheck`                                  | Pass                                                                                                                 |
| Lint             | `npm run lint`                                       | Pass                                                                                                                 |
| Format           | `npx prettier --check . '!deliverables/**'`          | Pass (the untracked `deliverables/` folder fails formatting; it is not part of the repository)                       |
| Web tests        | `npm run test -w @flame/web`                         | 20 files, **185/185 pass**                                                                                           |
| API tests        | `npm run test -w @flame/api`                         | **Not clean locally**: 425/426 passed; failures are timeouts only (§1.1)                                             |
| Production build | `npm run build`                                      | Pass                                                                                                                 |
| Live smoke test  | health, editions, OpenAPI, SPA, cross-origin sign-in | Health `ok` with database `ok`; methodology edition 1 published; OpenAPI 3.1 served; cross-origin POST refused (403) |

### 1.1 API test result

**Not clean on the development laptop; no code fault found.** Investigated on 2026-12-09:

- **Database:** the tests use only the local Docker database `flame_test` (`localhost:5434`, or `TEST_DATABASE_URL`, unset here) and refuse any database whose name does not end in `_test`. They never touch the production Neon database.
- **Early runs did not hang:** the default reporter prints nothing until the end. The first run, stopped after 10 minutes, had covered 3 files, with 25 worker-start crashes (Windows 0xC0000142) caused by memory exhaustion on the 8 GB laptop.
- **After memory fixes:** the Copilot app was closed and the Docker VM capped at 2 GB via `.wslconfig`. Full runs then gave 424/426 and 425/426 (about 31–34 min). Every failure was a timeout, with no assertion failures, and a different test failed each run.
- **Why tests time out:** many reporting tests take 12–21 s even on an idle machine, against a 20 s limit. Single queries take about 1 ms, and resets 33–102 ms.

No release claim rests on the local suite until backlog item 0 is done.

## 2. Gap register by milestone

### R1 — Activity data and measurement

| Plan item                                                                                                 | Status                 | Evidence / gap                                                                                                                      | Req.              |
| --------------------------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Original value, unit, source kept with the standardised value                                             | **Implemented**        | `activity_records` `*Input` text columns, units, reference condition, `conversionDetails`; `standardise.ts` + `standardise.test.ts` | —                 |
| Measurement/estimation basis on every input                                                               | **Implemented**        | `measurementBasis` (+ required explanation), `measurementMethod`                                                                    | IR-8              |
| Data-source types (meter, laboratory, external system, calculated, engineering estimate, factor estimate) | **Partial**            | 4 methods; `dataSource` = `MANUAL` only (A1)                                                                                        | TR-11             |
| Measurement time, period, time zone, equipment, submitter                                                 | **Partial**            | Dates, `startTime`, `timeZone`, creator; no equipment/instrument identifier                                                         | FV-2              |
| Instrument ID, calibration, accuracy, calibration evidence                                                | **Missing**            | A2; evidence storage missing (S2)                                                                                                   | TR-11, §7 crit. 7 |
| Flow, volume, composition, temperature, pressure                                                          | **Implemented**        | Rate/volume, gas analyses (12 components), reference T and P with Z                                                                 | TR-7              |
| Missing, estimated, substituted, corrected data explicit                                                  | **Partial**            | Estimated explicit; corrections via revisions; no "substituted" status                                                              | IR-9              |
| Unit, range, timestamp, relationship validation                                                           | **Partial**            | Units, dates, ownership chains enforced; T/P/Z ranges deliberately unenforced until sourced (A5)                                    | —                 |
| Duplicates, overlaps, impossible values, outliers                                                         | **Partial**            | Overlap detection; impossible values rejected; no outlier checks                                                                    | IR-13             |
| History and reason for every correction                                                                   | **Partial**            | Append-only history; `revise` takes no reason (A4)                                                                                  | —                 |
| CSV batch upload (§4.2)                                                                                   | **Missing**            | No import code (A6, A7, S3)                                                                                                         | —                 |
| Tier 3 conditional compulsory fields (§4.3)                                                               | **Missing / Awaiting** | No tier evaluation; criteria proposed in the requirements register §7 for confirmation                                              | TR-3, TR-6        |

### R2 — Flare and vent completeness

| Plan item                                                                      | Status          | Evidence / gap                                                                            | Req.      |
| ------------------------------------------------------------------------------ | --------------- | ----------------------------------------------------------------------------------------- | --------- |
| Flare source registration and identifiers                                      | **Implemented** | `flare_sources` with code unique per organisation                                         | —         |
| Volume/rate handling, durations, periods                                       | **Implemented** | §4.1 of the architecture doc; tests in `activity.test.ts`                                 | —         |
| Composition inputs and fallback                                                | **Implemented** | Gas analyses; IPCC reference-case route only with a recorded reason                       | —         |
| Routine / non-routine / emergency classification                               | **Implemented** | `ActivityType`                                                                            | IR-5      |
| Unlit flare vs deliberate venting; flare state (4 states); 48-hour re-ignition | **Missing**     | Unlit gas recorded as venting (A3)                                                        | FV-5–FV-8 |
| Separate CO₂, CH₄, N₂O and tCO₂e                                               | **Implemented** | `calculations` columns; `engine.test.ts`                                                  | IR-10     |
| DRE requirements and evidence                                                  | **Partial**     | Flare efficiency records (tested / vendor / design); no evidence files                    | FV-4      |
| Contributing equipment per flare and vent stack                                | **Missing**     | Not modelled                                                                              | FV-2      |
| Reconciliation against metering records                                        | **Missing**     | No meter data                                                                             | —         |
| Daily log completeness, monthly report                                         | **Partial**     | Day coverage in reports; monthly Reg. 20 log built; 2023 Regulations text not re-verified | —         |
| Missing-day alerts                                                             | **Missing**     | No notifications (S3)                                                                     | —         |
| Deadlines and record retention verified                                        | **Awaiting**    | 2023 Regulations not obtained                                                             | —         |

### R3 — Tiers

| Plan item                                          | Status          | Evidence / gap                                                         | Req.      |
| -------------------------------------------------- | --------------- | ---------------------------------------------------------------------- | --------- |
| Documented Tier 1/2/3 pathways                     | **Partial**     | Routes documented in edition 1; no tier labels (`reportingTier` unset) | TR-1–TR-8 |
| Site/equipment-specific factors                    | **Missing**     | Factors only in platform editions (T4)                                 | TR-7      |
| Methodology, factor, engine versions per result    | **Implemented** | `editionId`, `engineVersion`, inputs snapshot                          | —         |
| Assumptions, substitutions, missing-data treatment | **Partial**     | Quality reasons and fallback reason; no substitution model             | —         |
| Not Tier 3 merely because one input is measured    | **Awaiting**    | Requirements register §7                                               | TR-6      |
| Venting/flaring proration recorded                 | **Missing**     | Minimum Tier 3 data per IPCC Table 4.2.6                               | TR-13     |
| Tier 3 procedure documented with stated accuracy   | **Missing**     | IPCC defines no standard Tier 3 for oil and gas                        | TR-14     |
| Completeness check (blowdowns, purging, emergency) | **Partial**     | Event types exist; no completeness check                               | TR-16     |
| Reproducible trails; issued reports preserved      | **Implemented** | Step trace; immutable calculations and issued snapshots (triggers)     | IR-17     |

### R4 — Factors and reference data

| Plan item                                                                         | Status          | Evidence / gap                                                                                        |
| --------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| Factor register with source, citation, units, dates; versioned, never overwritten | **Implemented** | `methodology_editions`/`parameters`, trigger-frozen once approved, public                             |
| GWP source and AR version                                                         | **Implemented** | AR5 100-year in edition 1. **Gap:** AR6 GWP20 82.5 needed for the guidelines' intensity metric (MP-2) |
| STP assumptions and conversions verified                                          | **Implemented** | ISO 13443 exact constants, tests                                                                      |
| Approval and change control                                                       | **Implemented** | Two Platform Administrators, CHECK constraint                                                         |
| Impact assessment before recalculation                                            | **Missing**     | —                                                                                                     |
| Precision and rounding tests                                                      | **Implemented** | 40-significant-digit arithmetic, tests                                                                |

### R5 — Uncertainty and QA/QC

| Plan item                                                 | Status          | Evidence / gap                                                                 | Req.       |
| --------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------ | ---------- |
| Uncertainty quantification and propagation                | **Missing**     | Appendix A says "Not quantified in Flame" (T5). **Now a template requirement** | IR-8, IR-9 |
| Data-quality indicators; measured vs estimated in reports | **Implemented** | Quality label and reasons; reports split Measured basis / Estimated            | —          |
| Confidence ratings                                        | **Missing**     | —                                                                              | IR-9       |
| Review comments, rejection reasons, corrective actions    | **Partial**     | Comments and reasons exist; no corrective-action tracking                      | —          |
| Reconciliation of activity, calculations and totals       | **Partial**     | Coverage counts; no formal reconciliation report                               | —          |
| Data-quality summaries by source, asset, facility         | **Partial**     | Coverage in reports                                                            | —          |

### R6 — Wider inventory

| Status      | Evidence / gap                                                                                                           | Req.       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ | ---------- |
| **Missing** | Only flaring and venting. The template lists 10+ categories (IR-5) and Appendix A has 12 rows (§6). S1 decision pending. | IR-4, IR-5 |

### R7 — LDAR and incidents

| Status      | Evidence / gap                                                                                                                          | Req.              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Missing** | No LDAR or incident code. The template now requires an incidents section (IR-7); the guidelines set detailed LDAR duties (LD-1 to LD-6) | IR-7, IR-15, LD-* |

### R8 — GHGEMP

| Status       | Evidence / gap                                                      | Req. |
| ------------ | ------------------------------------------------------------------- | ---- |
| **Awaiting** | Template not obtained; plan content partly defined by G §2.2 (MP-1) | MP-1 |

### R9 — Regulatory reporting

| Plan item                                                                    | Status          | Evidence / gap                                                                                                                         | Req.              |
| ---------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Appendix C against the current template                                      | **Implemented** | Column list matches T p. 8 exactly                                                                                                     | IR-18             |
| Official Excel template                                                      | **Awaiting**    | .xlsx not obtained; T requires MS Excel format                                                                                         | IR-18             |
| Monthly flare/vent log                                                       | **Partial**     | Content verified against gazetted S.I. 47 reg. 15 (2026-12-09); **cites the pre-gazette numbering (reg. 20/21) instead of reg. 15/18** | RG-2–RG-6         |
| Facility/asset/source/organisation summaries; by-gas breakdown               | **Implemented** | `nuprc.service.ts`, `reporting` module                                                                                                 | IR-10             |
| Scope 1/2/3                                                                  | **Missing**     | —                                                                                                                                      | IR-3              |
| Intensity metrics                                                            | **Missing**     | No production data                                                                                                                     | IR-11, MP-2       |
| Baselines and multi-year trends                                              | **Missing**     | 12-month trend only                                                                                                                    | IR-1, IR-9, IR-12 |
| Methodology, factor, uncertainty, data-quality appendices                    | **Partial**     | Editions and GWP listed; no uncertainty; no Appendix B                                                                                 | IR-8, IR-17       |
| LDAR and mitigation sections                                                 | **Missing**     | —                                                                                                                                      | IR-15             |
| Templates versioned independently of the engine                              | **Missing**     | Report layout lives in code                                                                                                            | —                 |
| Frozen issued reports and revisions                                          | **Implemented** | `issued_reports`, trigger, versions                                                                                                    | —                 |
| Preparer, reviewer, approver, issue date, submission reference               | **Partial**     | Issuer + approver; no separate reviewer (G3)                                                                                           | —                 |
| Deadline tracking                                                            | **Missing**     | Decision of 2026-11-20 reversed by the plan (G1)                                                                                       | IR-16             |
| Annual compliance/LDAR/flare reports with responsible-official certification | **Missing**     | —                                                                                                                                      | FV-3, FV-6, LD-6  |

### R10 — Audit and verification

| Plan item                                 | Status          | Evidence / gap                                                           |
| ----------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| Isolation and role permissions            | **Implemented** | RLS on 13 tables, `db-scope.test.ts`, permission matrix                  |
| Actor, time, action, before/after, reason | **Partial**     | Audit log and history; reasons not on every change (A4)                  |
| Evidence preserved                        | **Missing**     | S2                                                                       |
| Verifier access and findings              | **Missing**     | No verifier role (G4); third-party verification statement needed (IR-14) |
| Audit/evidence packages; retention policy | **Missing**     | —                                                                        |

### R11 — Security

| Plan item                                  | Status          | Evidence / gap                                                                    |
| ------------------------------------------ | --------------- | --------------------------------------------------------------------------------- |
| RLS adversarial tests                      | **Implemented** | RLS and tenancy tests in the API suite                                            |
| MFA                                        | **Missing**     | G5                                                                                |
| Session expiry, revocation, password reset | **Implemented** | `auth` tests                                                                      |
| CSRF, XSS, injection, rate limits          | **Partial**     | CSRF, helmet CSP, Zod, Prisma parameterisation, login limits; no independent test |
| Upload validation and malware scanning     | **Missing**     | No uploads yet                                                                    |
| Encryption in transit/at rest              | **Partial**     | HTTPS/HSTS and Neon TLS; at-rest encryption is the provider's, not yet documented |
| Backups and restore test                   | **Missing**     | Neon defaults; never tested                                                       |
| Penetration test                           | **Missing**     | External                                                                          |

### R12 — Reliability and deployment

| Plan item                                  | Status          | Evidence / gap                                          |
| ------------------------------------------ | --------------- | ------------------------------------------------------- |
| Checks on the release candidate            | **Implemented** | §1                                                      |
| Production smoke test                      | **Partial**     | Manual (§1); not automated                              |
| Migrations and rollback                    | **Partial**     | Release-phase migrations; no rollback runbook           |
| Monitoring (errors, database, jobs, email) | **Missing**     | Logs only                                               |
| Load, concurrency, large imports           | **Partial**     | Concurrency tests on workflow locks; no load test       |
| Staging environment                        | **Missing**     | G6                                                      |
| Compression and caching                    | **Partial**     | Hashed assets cached; **no compression** (SEO audit T5) |

### R13 — UX

| Status      | Evidence / gap                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Partial** | Role-aware actions and review queues exist. Missing: onboarding, CSV upload UI, notifications and reminders, verifier workspace, user documentation. Mobile review pending (SEO and UI QA). |

### R14 and R15

| Status       | Evidence / gap                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| **Awaiting** | External specialists, an operator pilot and NUPRC engagement. The dossier can start once R0–R9 P0 items close. |

## 3. Findings that change priorities

1. **Tier 3 deadline.** The directive requires Tier 3 measurement-based MRV by January 2027 (TR-3). Flame cannot honestly label any calculation Tier 3 until flare state and unlit periods (FV-5–FV-8), uncertainty (IR-8, IR-9), and evidence storage (TR-11) exist.
2. **Uncertainty is now required, not optional.** The template asks for quantified uncertainty, confidence ratings and an Uncertainty column (IR-8, IR-9, Appendix A). R5 moves into P0.
3. **Incidents are a required section** (IR-7). Part of R7 moves to P0.
4. **Intensity needs production data and a second GWP** (IR-11, MP-2). This is new scope: production volumes per field or asset, and AR6 GWP20 for methane in the energy-intensity metric only.
5. **Multi-year baseline and trends** (IR-1, IR-9, IR-12): at least 3 years of baseline and 5 years of trend charts. Historical data must be loadable, which makes CSV import (R1) more important.
6. **Flare records the guidelines require** (FV-2, FV-5–FV-8, LD-5): flare state, unlit observations, re-ignition time, igniter/pilot tests, contributing equipment.

## 4. Prioritised backlog (agreed 2026-12-09)

The product owner agreed this order on 2026-12-09. Each item is a separate milestone branch and PR, with its decisions confirmed before coding.

| Order | Work                                                                                                                                                                                            | Why now                                                                       | Depends on               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------ |
| 0     | **Reliable API test signal** (§1.1): (a) GitHub Actions CI running the API suite against its own PostgreSQL on every PR (the repo has no CI); (b) profile why reporting tests take 12–21 s each | No release claim without a passing suite                                      | —                        |
| 0b    | **Correct regulation citations** (reg. 20 → 15, reg. 21 → 18): **done in PR #29** (stacked on PR #28)                                                                                           | Regulatory text must cite the law as gazetted                                 | —                        |
| 1     | **SEO implementation** (already agreed as next)                                                                                                                                                 | Agreed 2026-12-09                                                             | Domain host confirmation |
| 2     | **Evidence storage** (S2)                                                                                                                                                                       | Gates Tier 3 (crit. 7), calibration, incidents, imports                       | R2 choice confirmed      |
| 3     | **Flare state and unlit flares** (A3, FV-5–FV-8, FV-2), plus a **safety flaring** category (RG-10)                                                                                              | Gates Tier 3 (crit. 5); explicit guideline records                            | —                        |
| 4     | **Instruments and data-source types** (A1, A2)                                                                                                                                                  | Gates Tier 3 (crit. 2, 7; TR-17 measurement standards)                        | 2                        |
| 5     | **Uncertainty** (T5)                                                                                                                                                                            | Template requirement; gates Tier 3 (crit. 6); IPCC defaults available (TR-15) | Specialist review        |
| 6     | **Tier evaluation** (T1, T2; methodology edition 2, incl. proration and documented procedure, crit. 9–10)                                                                                       | TR-3; criteria confirmed                                                      | 2–5                      |
| 7     | **CSV import** (A6, A7, S3)                                                                                                                                                                     | Volume and multi-year baseline loading                                        | 2                        |
| 8     | **Incidents** (IR-7)                                                                                                                                                                            | Required template section                                                     | 2                        |
| 9     | **Baseline, multi-year trends, production data and intensity** (IR-1, IR-9, IR-11, MP-2)                                                                                                        | Template requirements                                                         | 7                        |
| 10    | Deadlines and issued-report reviewer (G1, G3). Excel export (G2) set aside: template not available (PR #28)                                                                                     | Reverses 2026-11-20 decisions                                                 | —                        |
| Later | Wider inventory (S1), LDAR, GHGEMP, verifier, MFA, staging, monitoring, backups                                                                                                                 | P1 or awaiting documents                                                      | —                        |
