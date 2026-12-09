# Flame 1.0 --- Product Finalisation and Regulatory-Readiness Milestones

**Document purpose:** Define the work required to finalise Flame for
technical presentation and assessment by the Nigerian Upstream Petroleum
Regulatory Commission (NUPRC), and prepare it for adoption by upstream
operators.

**Product:** Flame --- industrial flaring and venting emissions
accounting, governance and regulatory reporting platform\
**Status:** Proposed implementation and verification plan\
**Priority:** Regulatory readiness before feature expansion

---

## 1. Objective

Bring Flame to a stable, secure, independently reviewable release that
can support operators in managing emissions activity data, calculating
and tracing emissions, preparing applicable regulatory reports, and
maintaining evidence for review and verification.

This is a product-readiness plan, not a claim that Flame has already
received NUPRC approval or that every listed capability is a regulatory
requirement. Regulatory mappings and report formats must be checked
against the current official NUPRC instruments and templates before
release.

## 2. Current documented baseline

The existing working-solution document records the following
capabilities:

- Server-side sessions, sign-in, organisation switching, invitations,
  membership management, password reset and profile management.
- Facility → Asset → Flare Source hierarchy per organisation.
- Daily and period-based gas activity data entry, ISO 13443
  standardisation and preservation of original values.
- Review and approval workflow with a three-person rule, revisions and
  record history.
- Public, versioned methodology registry.
- Emissions calculations for CO₂, CH₄ and N₂O, converted to tCO₂e,
  with traceability and separate approval.
- Monthly, quarterly, annual and 12-month trend reports, CSV export
  and print view.
- NUPRC quarterly GHG inventory (Appendix C CSV), monthly flare/vent
  log and frozen issued reports.
- PostgreSQL Row-Level Security on organisation tables and OpenAPI 3.1
  documentation.

These are **documented baseline capabilities**, not automatically
verified release-ready capabilities. Re-test them against the current
codebase and production environment. The last recorded test results in
the baseline document were dated 20 November 2026 and pre-dated
subsequent merges; rerun the complete verification suite before release.

### Status labels used in this plan

- **Existing --- verify:** Documented as implemented; confirm
  behaviour, edge cases and tests.
- **Verify:** The available baseline does not establish whether the
  capability exists or is complete.
- **Build:** Implement or extend the capability.
- **Release gate:** Must be satisfied before making the associated
  product or regulatory claim.

---

## 3. Milestone 0 --- Repository and requirements audit

**Outcome:** An evidence-based picture of what exists, what is
incomplete and what must be built.

### Tasks

- [ ] Audit the current source code, database schema, migrations, API
      routes and user interface.
- [ ] Map every requirement in this plan to a code location, test,
      screen or documented procedure.
- [ ] Classify each item as implemented, partially implemented,
      missing, not applicable or awaiting regulatory clarification.
- [ ] Identify duplicated functionality before proposing new
      development.
- [ ] Review the current official NUPRC directives, guidelines,
      inventory templates, GHG Emissions Management Plan (GHGEMP) template
      and LDAR reporting guidance.
- [ ] Maintain a regulatory requirements register containing the
      source document, version/date, requirement, applicable
      operator/source, Flame capability, evidence and open questions.
- [ ] Record product limitations and claims that cannot yet be
      substantiated.

**Exit criteria:** An agreed gap register and prioritised backlog. No
feature should be marked complete solely because it appears in a product
description.

---

## 4. Milestone 1 --- Activity data, measurement and CSV batch submission

**Outcome:** Operators can enter frequent activity data efficiently
while preserving validation, provenance and data quality.

### 4.1 Strengthen activity and measurement records

- [ ] Preserve the originally submitted value, unit and source
      alongside any standardised value.
- [ ] Record the measurement or estimation basis for every relevant
      input.
- [ ] Capture data-source type: direct meter reading, laboratory
      result, external monitoring system, calculated value, engineering
      estimate or emission-factor estimate.
- [ ] Capture measurement date/time, reporting period, time zone where
      relevant, source/equipment identifier and responsible submitter.
- [ ] Where applicable, capture meter/instrument ID, calibration
      status, accuracy specification and supporting calibration evidence.
- [ ] Support measured flow, volume, gas composition, temperature and
      pressure inputs where required by the applicable calculation method.
- [ ] Record missing, estimated, substituted or corrected data
      explicitly; never silently convert estimated data into measured
      data.
- [ ] Validate units, ranges, timestamps, required fields and
      source-to-facility relationships.
- [ ] Detect duplicates, overlaps, impossible values and suspicious
      outliers.
- [ ] Preserve the history and reason for every correction.

### 4.2 CSV batch upload --- required feature

Flame must support **CSV submission for batch input of activity and
measurement data**, particularly where operators make frequent or
high-volume entries. This is intended to reduce repetitive manual entry
and make routine reporting practical.

Implement the following workflow:

1.  **Downloadable CSV templates**
    - Provide templates for each supported data type/source category.
    - Include column names, descriptions, accepted units, examples and
      required/optional status.
    - Identify the applicable facility, asset and emission source
      using stable identifiers.
    - Include a template/schema version so old files can be
      recognised.
2.  **Upload and mapping**
    - Allow an authorised user to upload a CSV file.
    - Validate file type, size, encoding, headers and schema version.
    - Support a clear column-mapping step where appropriate.
    - Do not rely on display names alone to identify facilities,
      assets or sources.
3.  **Pre-submission validation**
    - Validate every row before committing records.
    - Show accepted rows, rejected rows and warnings separately.
    - Identify row number, column, rejected value and reason for each
      error.
    - Allow the user to download an error report and correct the file.
    - Do not partially import a file without clearly explaining and
      recording the outcome.
4.  **Duplicate and re-upload protection**
    - Detect duplicate records and overlapping reporting periods.
    - Use an idempotency/import-batch identifier or equivalent
      mechanism to prevent accidental duplicate imports.
    - Define how corrected re-uploads amend or supersede prior
      records.
    - Preserve the original import file and import history where
      retention policy permits.
5.  **Review and approval**
    - Treat imported records as submitted activity data, not
      automatically approved records.
    - Apply the same validation, review, approval, revision and audit
      rules used for manual entries.
    - Record who uploaded the file, when it was uploaded, which
      template was used and the result.
6.  **Scale and reliability**
    - Support large files through background processing where
      necessary.
    - Provide import progress and completion/failure status.
    - Handle retries safely.
    - Set documented file-size and row-count limits.
    - Test concurrent uploads and imports.

**Acceptance criteria:** An operator can download a template, populate
many records, upload once, inspect row-level validation feedback,
correct errors, submit valid records and trace the resulting records
back to the import batch and original file.

### 4.3 Conditional compulsory fields for Tier 3 reporting --- required rule

Some fields may remain optional during ordinary data entry because they
are not needed for every record or every reporting pathway. However:

> **Any field that is optional during initial input but is required to
> produce a valid Tier 3 report for the selected emission source,
> methodology or measurement pathway must become compulsory when the
> user selects or attempts to use that Tier 3 reporting pathway.**

Implement this as **context-sensitive validation**, not as a blanket
rule that makes every field mandatory for every user.

Requirements:

- [ ] Maintain a configurable field-requirement matrix by emission
      source, methodology, reporting tier and measurement pathway.
- [ ] Identify the exact fields required for each supported Tier 3
      pathway.
- [ ] Make those fields mandatory when a user selects that pathway or
      attempts to include the record in a Tier 3 report.
- [ ] Apply the same rule to manual entry, CSV imports, API
      submissions and report generation.
- [ ] Reject or flag incomplete records before they can be included in
      a Tier 3 report.
- [ ] Explain which field is missing, why it is required and how to
      provide it.
- [ ] Allow the record to remain saved as a draft or under a
      lower/other applicable reporting pathway where permitted; do not
      misrepresent it as Tier 3 eligible.
- [ ] Do not allow a user to bypass the requirement by importing data
      in bulk or editing an existing record.
- [ ] Version the validation rules and retain which rule version was
      applied.
- [ ] Ensure the requirements are based on the selected methodology
      and applicable official reporting requirements, not arbitrary
      hardcoded assumptions.

**Acceptance criteria:** A record may be saved with a field omitted
where ordinary entry permits it, but it cannot be used in a Tier 3
report if that field is required for the applicable Tier 3 pathway. The
system clearly identifies the missing information and the reason.

---

## 5. Milestone 2 --- Flare and vent accounting completeness

**Outcome:** Flame reliably records and accounts for supported flaring
and venting activities.

- [ ] Verify flare-source registration and source identifiers.
- [ ] Verify flared and vented gas volume/rate handling.
- [ ] Verify gas composition inputs and applicable fallback/reference
      cases.
- [ ] Verify duration, timestamp and reporting-period handling.
- [ ] Support routine and non-routine event classification where
      applicable.
- [ ] Support unlit flare and deliberate venting records.
- [ ] Verify separate CO₂, CH₄ and N₂O calculations and tCO₂e
      conversion.
- [ ] Review flare efficiency/destruction-removal-efficiency data
      requirements and evidence.
- [ ] Record flare ignition/pilot status and relevant incidents where
      applicable.
- [ ] Reconcile activity data against available metering records.
- [ ] Verify daily log completeness and monthly flare/vent report
      output.
- [ ] Implement missing-day and missing-record alerts.
- [ ] Verify applicable submission deadlines and record-retention
      rules against current official instruments.

**Release gate:** Independent reference calculations reproduce Flame's
outputs for representative flaring and venting cases, including edge
cases and fallback assumptions.

---

## 6. Milestone 3 --- Tier classification and measurement-based accounting

**Outcome:** Flame can distinguish estimates from measurement-based
calculations and only makes Tier 3 claims where the applicable
methodology and evidence support them.

- [ ] Document supported Tier 1, Tier 2 and Tier 3 pathways, where
      applicable.
- [ ] Map each pathway to its data, measurement, factor and evidence
      requirements.
- [ ] Support site-specific and equipment-specific factors where the
      method requires them.
- [ ] Support measurement-based calculation pathways for emission
      sources actually covered by Flame.
- [ ] Record methodology, factor and calculation-engine versions for
      every result.
- [ ] Record assumptions, substitutions and missing-data treatment.
- [ ] Prevent a record from being labelled Tier 3 solely because one
      input is measured.
- [ ] Distinguish direct measurement, calculated measurement-based
      values and estimates.
- [ ] Preserve the original calculation and inputs for previously
      issued reports.
- [ ] Provide reproducible calculation trails.

**Release gate:** Each Tier 3 pathway claimed by Flame has documented
eligibility criteria, required inputs, calculation logic, tests and
independent technical review.

---

## 7. Milestone 4 --- Emission factors and scientific reference data

- [ ] Verify IPCC, API and other applicable factor sources used by the
      methodology.
- [ ] Maintain a factor register with source, citation, units,
      applicability and effective dates.
- [ ] Version factors and constants; never overwrite values used in
      historical calculations.
- [ ] Record global warming potential source and assessment-report
      version.
- [ ] Verify standard temperature and pressure assumptions and unit
      conversions.
- [ ] Support site-specific factors where justified and approved.
- [ ] Add approval and change-control procedures for reference data.
- [ ] Assess the impact of factor changes before recalculation.
- [ ] Test numerical precision, rounding and conversion behaviour.

**Release gate:** Every reported result can be traced to the exact
factors, constants and methodology version used.

---

## 8. Milestone 5 --- Uncertainty, data quality and QA/QC

- [ ] Quantify measurement uncertainty where data supports it.
- [ ] Account for activity-data and emission-factor uncertainty.
- [ ] Implement suitable uncertainty propagation methods and document
      assumptions.
- [ ] Provide data-quality and confidence indicators.
- [ ] Distinguish measured, calculated and estimated inputs in
      reports.
- [ ] Detect missing, duplicated, inconsistent and outlier data.
- [ ] Reconcile activity data, calculated emissions and report totals.
- [ ] Record review comments, rejection reasons and corrective
      actions.
- [ ] Provide data-quality summaries by source, asset and facility.
- [ ] Ensure uncertainty methods are reviewed by a competent technical
      specialist.

**Release gate:** Uncertainty and data-quality outputs are reproducible,
documented and not presented with unsupported precision.

---

## 9. Milestone 6 --- Wider GHG inventory

**Outcome:** Flame can progressively support the broader inventory
required by the applicable reporting framework, not only flaring and
venting.

Design a modular emission-source registry and calculation engine. Each
category should have its own validated activity inputs, methodology,
factors and evidence requirements.

Assess and implement applicable categories, including:

- [ ] Stationary combustion.
- [ ] Mobile combustion.
- [ ] Gas turbines, generators and compressor engines.
- [ ] Flaring and venting.
- [ ] Equipment fugitives, valves, flanges and connectors.
- [ ] Pneumatic controllers and pumps.
- [ ] Compressor seals and rod packing.
- [ ] Glycol dehydrators.
- [ ] Storage tanks.
- [ ] Process emissions.
- [ ] Drilling, well testing, completions and workovers.
- [ ] Abandoned wells.
- [ ] Emergency depressurisation and abnormal releases.
- [ ] Scope 2 purchased electricity.
- [ ] Material Scope 3 categories where applicable.

Do not expose a category as supported until its calculation method,
required data, validation and report mapping are implemented and tested.
Where Flame does not calculate a category, provide a clearly labelled
external-data or not-supported workflow rather than inventing a result.

---

## 10. Milestone 7 --- LDAR and incident management

### LDAR

- [ ] Component/equipment registry for applicable leak sources.
- [ ] Inspection plans and schedules.
- [ ] Survey campaign records.
- [ ] Inspection method, instrument and calibration details.
- [ ] Leak identification and location.
- [ ] Detection date and measured/estimated leak rate.
- [ ] Repair deadline and Delay of Repair tracking.
- [ ] Repair action and completion date.
- [ ] Re-survey and closure evidence.
- [ ] Recurring leak history.
- [ ] Supporting photos, survey files and repair documents.
- [ ] LDAR performance summaries and applicable regulatory exports.

Flame should manage evidence and workflows; it should not claim to
perform physical leak detection unless connected equipment actually
provides that capability.

### Incidents and abnormal emissions

- [ ] Incident registration and classification.
- [ ] Facility, asset and source association.
- [ ] Start/end time and duration.
- [ ] Measured or estimated released volume and gas composition.
- [ ] Emissions calculation and evidence.
- [ ] Root-cause analysis and corrective actions.
- [ ] Regulatory notification reference.
- [ ] Review, closure and historical reporting.

---

## 11. Milestone 8 --- GHG Emissions Management Plan (GHGEMP)

Provide a guided workspace to help operators prepare and maintain their
emissions-management plans.

- [ ] Organisational policy and scope.
- [ ] Facility and operational boundaries.
- [ ] Historical emissions baseline.
- [ ] Emission-source inventory and hotspots.
- [ ] Risk and materiality assessment.
- [ ] Emissions-reduction targets.
- [ ] Methane and flaring reduction targets where applicable.
- [ ] Abatement projects and estimated reduction potential.
- [ ] Technical feasibility and cost/payback information where
      available.
- [ ] Responsibilities and implementation schedule.
- [ ] Monitoring and reporting plan.
- [ ] Verification plan.
- [ ] Annual review and management of change.
- [ ] Export aligned to the applicable NUPRC template.

Populate the plan from existing Flame data where possible, while clearly
identifying operator-provided policies, targets and commitments.

---

## 12. Milestone 9 --- Regulatory reporting

- [ ] Verify the existing quarterly inventory Appendix C CSV against
      the current official template.
- [ ] Verify the monthly flare/vent log against current requirements.
- [ ] Map the current NUPRC GHG inventory template field by field.
- [ ] Assess the official Excel summary template and implement a
      matching export where required.
- [ ] Support facility, asset, source and organisation-level
      summaries.
- [ ] Provide CO₂, CH₄ and N₂O breakdowns.
- [ ] Support applicable Scope 1, Scope 2 and material Scope 3
      reporting.
- [ ] Support applicable emission and methane intensity metrics.
- [ ] Include historical baselines and trends where required.
- [ ] Include methodology, factors, uncertainty and data-quality
      appendices.
- [ ] Include LDAR and mitigation information where required.
- [ ] Version reporting templates independently of the calculation
      engine.
- [ ] Validate mandatory fields and totals before export.
- [ ] Freeze issued reports and preserve revisions.
- [ ] Record report preparer, reviewer, approver, issue date and
      submission reference.
- [ ] Track reporting deadlines and submission status.

**Release gate:** Test exports against the official template, including
column names, units, formulas, mandatory fields, accepted values and
totals. Do not claim regulatory acceptance merely because a file can be
exported.

---

## 13. Milestone 10 --- Auditability, verification and governance

- [ ] Verify organisation-level isolation and role permissions.
- [ ] Record actor, timestamp, action, before/after values and reason
      for changes.
- [ ] Preserve source records, evidence, methodology and factor
      versions.
- [ ] Preserve issued report snapshots.
- [ ] Provide controlled, read-only independent verifier access.
- [ ] Scope verifier access by organisation, facility, report and
      expiry.
- [ ] Record verifier findings and non-conformances.
- [ ] Track corrective actions and closure.
- [ ] Provide downloadable audit and evidence packages.
- [ ] Define data retention, archival and legal-hold procedures.

**Release gate:** An authorised reviewer can trace a reported figure
back to the source activity, evidence, method, factors, approvals and
calculation result.

---

## 14. Milestone 11 --- Security and enterprise readiness

- [ ] Test PostgreSQL Row-Level Security with adversarial
      cross-organisation access tests.
- [ ] Review role-based access and least-privilege permissions.
- [ ] Implement or verify MFA.
- [ ] Verify password reset, session expiry and session revocation.
- [ ] Verify CSRF, XSS, injection and rate-limit protections.
- [ ] Secure file uploads and validate file contents, not just
      extensions.
- [ ] Scan uploaded files for malware where appropriate.
- [ ] Verify encryption in transit and at rest.
- [ ] Review secrets management and dependency vulnerabilities.
- [ ] Implement security-event logging.
- [ ] Configure automated backups and test restoration.
- [ ] Document disaster recovery and incident response.
- [ ] Conduct independent penetration testing.
- [ ] Test concurrent submissions, approvals and imports.

---

## 15. Milestone 12 --- Reliability, monitoring and deployment

- [ ] Re-run typecheck, lint, formatting, tests and production build.
- [ ] Add production smoke tests.
- [ ] Verify database migrations and rollback procedures.
- [ ] Monitor application errors and performance.
- [ ] Monitor database health, connections and slow queries.
- [ ] Monitor background jobs and CSV import failures.
- [ ] Monitor email delivery and notifications.
- [ ] Test load, concurrency and large imports.
- [ ] Verify backup restoration and recovery objectives.
- [ ] Document release and rollback procedures.
- [ ] Separate development, staging and production environments.
- [ ] Publish known limitations and support procedures.

**Release gate:** All release checks pass on the actual release
candidate, not merely on an earlier commit.

---

## 16. Milestone 13 --- User experience and operator workflows

- [ ] Organisation administrator workspace.
- [ ] Operations engineer data-entry workspace.
- [ ] Environmental officer reporting workspace.
- [ ] Reviewer and approver workspace.
- [ ] Restricted independent verifier workspace.
- [ ] Management dashboards.
- [ ] Guided facility, asset and source onboarding.
- [ ] CSV template download and batch-upload workflow.
- [ ] Clear validation errors and correction guidance.
- [ ] Draft saving and submission status.
- [ ] Missing-data and approval notifications.
- [ ] Reporting deadline reminders.
- [ ] Printable and downloadable evidence.
- [ ] Responsive mobile interface.
- [ ] User and administrator documentation.

The workflow should make incomplete data visible and prevent unsupported
records from being presented as report-ready.

---

## 17. Milestone 14 --- Independent validation and pilot testing

Arrange reviews by competent specialists:

- [ ] Petroleum engineer: flare/vent data and operational assumptions.
- [ ] GHG accounting specialist: methodology, factors and
      calculations.
- [ ] Methane measurement specialist: measurement-based pathways and
      Tier 3 claims.
- [ ] Environmental auditor: traceability, evidence and verification
      workflow.
- [ ] Security/backend engineer: architecture, isolation and security.
- [ ] Upstream operator: usability and operational data requirements.

Run controlled end-to-end scenarios:

**Scenario A --- Routine flaring:** Submit measured flare volume, gas
composition and operational data; calculate emissions; review and
approve; generate the report.

**Scenario B --- Unlit flare or venting incident:** Record the event,
quantify emissions using the applicable method, attach evidence,
complete review and include it in the reporting period.

**Scenario C --- Multi-facility operator:** Manage multiple facilities,
users, sources and approvals; produce facility-specific and consolidated
reports while preserving data isolation.

**Scenario D --- CSV batch submission:** Upload a large activity-data
file, inspect row-level validation, correct errors, retry safely and
trace imported records to the batch.

**Scenario E --- Tier 3 eligibility:** Save a record with a normally
optional field omitted, then attempt to include it in a Tier 3 report.
Confirm that the field becomes compulsory if required by that pathway,
and that Flame explains the missing information.

For each scenario, compare calculations with independently prepared
reference results.

---

## 18. Milestone 15 --- NUPRC engagement and submission dossier

Prepare the following materials for technical engagement:

- [ ] Product overview and intended use.
- [ ] Technical architecture and deployment overview.
- [ ] Current feature and limitations register.
- [ ] Regulatory requirements-to-capabilities matrix.
- [ ] Methodology and emission-factor register.
- [ ] Calculation examples and independent validation results.
- [ ] Measurement-data and Tier classification documentation.
- [ ] QA/QC, uncertainty and data-quality procedures.
- [ ] Sample NUPRC reports and template validation.
- [ ] Security and data-governance overview.
- [ ] Test and reliability report.
- [ ] Demonstration dataset and scripted product demonstration.
- [ ] Proposed operator pilot plan.
- [ ] Questions requiring NUPRC clarification.

The engagement should seek technical scrutiny, clarification of
applicable requirements and a pathway to an operator pilot. Do not
describe the product as NUPRC-approved or endorsed unless that status
has formally been granted.

---

## 19. Prioritisation

### P0 --- Required before making core regulatory-readiness claims

1.  Complete repository and requirements audit.
2.  Verify current flare/vent accounting and monthly reporting.
3.  Complete measurement provenance and data-quality handling.
4.  Implement conditional compulsory fields for Tier 3 pathways.
5.  Implement and test CSV batch submission.
6.  Verify the current NUPRC inventory templates and exports.
7.  Validate every Tier 3 pathway claimed by Flame.
8.  Complete calculation, uncertainty and QA/QC validation.
9.  Verify auditability and organisation data isolation.
10. Complete security, backup and production release testing.
11. Obtain independent technical review of supported calculations.

### P1 --- Important product completeness

1.  Broader GHG inventory categories.
2.  LDAR management.
3.  GHGEMP workspace.
4.  Incident and abnormal-emissions management.
5.  Operational compliance register.
6.  Independent verifier workspace.
7.  Advanced historical baselines, intensity metrics and analytics.
8.  External measurement-system integrations.

### P2 --- Later expansion

1.  Advanced abatement modelling.
2.  Forecasting and decision-support tools.
3.  AI-assisted investigation and report drafting with human review.
4.  Additional reporting frameworks.
5.  Advanced enterprise integrations and deployment options.
6.  Carbon-credit marketplace functionality.

Priorities should be revisited if NUPRC clarifies that a P1 capability
is necessary for the intended assessment or pilot.

---

## 20. Definition of done for Flame 1.0

Flame 1.0 is ready for formal technical presentation when:

- [ ] Every advertised capability has been verified.
- [ ] Unsupported capabilities and limitations are clearly disclosed.
- [ ] Supported calculation pathways are documented and independently
      checked.
- [ ] Tier 3 reporting enforces all pathway-specific required inputs.
- [ ] CSV batch imports work with row-level validation, safe retries
      and auditability.
- [ ] Applicable current NUPRC templates have been mapped and tested.
- [ ] Issued reports are reproducible and protected from silent
      alteration.
- [ ] Organisation-level data isolation and permissions pass security
      tests.
- [ ] Backups and recovery procedures have been tested.
- [ ] The release candidate passes the complete automated test and
      deployment checks.
- [ ] A realistic operator demonstration has been completed.
- [ ] The technical dossier, limitations register and pilot proposal
      are ready.

**Final principle:** Build only what is required to make Flame accurate,
traceable, secure, usable and defensible. Do not add features merely to
match a competitor's marketing claims. Prioritise verified regulatory
needs and real operator workflows.
