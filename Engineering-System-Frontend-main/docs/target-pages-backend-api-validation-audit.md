# Target Pages Backend/API Data & Validation Audit

This document audits the requested routes by comparing:
- **UI pages and actions** (search/create/update buttons)
- **Frontend API payload/query names**
- **Backend controller expectations + model fields/validation**

Scope requested:

- `/publishing-office/projects-details`
- `/publishing-office/projects-data`
- `/financial-status/create`
- `/publication-memos`
- `/budget-office/contract-budget-statement`
- `/budget-office/financial-deductions`
- `/guarantee-letters/register`
- `/guarantee-letters/claims-tracking`
- `/guarantee-letters/reports`
- `/project-collection-followup/project-status`
- `/maintenance-reports/create`
- `/maintenance-reports`
- `/financial-status`
- `/procedures/create`
- `/collections`
- `/booklet-sales`

---

## 1) `/publishing-office/projects-details`

**Page behavior**
- Has **search** only; no create/update mutation.
- Loads from `getProjectPublications({ search, limit })`.
- Also loads read-only backend reference datasets from `backendRef*API` for display enrichment.

**Buttons**
- Search/Clear buttons active.
- Many UI action buttons are present but currently non-persisting/disabled in tabs (e.g., add owner, delete selected).

**Data-name alignment findings**
- Core read fields align reasonably with `ProjectPublication` model (`projectCode`, `projectName`, `financialYear`, `candidateCompanies`, `projectConditions`).
- **Mismatch risk in conditions tab display:** UI reads `conditionTypeCode/conditionTypeName/serialCode/conditionDesc/value`, while backend model stores `conditionCode/conditionType/conditionSerialNumber/conditionDescription/conditionValue`.
- **Mismatch risk in candidate companies tab display:** UI may read `commercialRegister/securityApprovalNumber`; model uses `recordNumber/approvalNumber`.

**Validation risk**
- No write call from this page, so no direct submission validation failures here.
- Display may look empty for some columns due to field alias mismatch.

---

## 2) `/publishing-office/projects-data`

**Page behavior**
- Search + tabbed read UI.
- One update path in child interaction pattern via `updateProjectPublication` (used in related tabs/flows).

**Buttons**
- Search/Clear buttons active.
- Tabs are active.
- No direct global “Create project publication” button on this page.

**Data-name alignment findings**
- Fetch path uses `/api/project-publications` correctly.
- In this page, search parameters are consolidated into a single `search` string (project code/year/search text), matching backend `search` handling.
- Update call shape is `{ id, data }` -> `PATCH /project-publications/:id`, compatible with controller.

**Validation risk**
- For candidate company updates, model enum on `insurancePaymentMethod` is strict (`بدون`, `نقدي`, `شيك`, `تحويل بنكي`); UI values match this set, so enum validation risk is low.

---

## 3) `/financial-status/create`

**Page behavior**
- Create form uses `upsertFinancialStatusByProjectCode` -> `POST /projects/:code/financial-status`.

**Buttons**
- Save/Cancel buttons present.

**Data-name alignment findings**
- Required frontend field for route path (`projectCode`) is correctly selected.
- Backend upsert fills `project`, `projectNumber`, `projectType`, `financialYear` defaults from the project if missing.
- **Important naming mismatches in payload:**
  - UI sends `cardReceivedDate`; model has `cardArrivalDate`.
  - UI sends `employeeName`; model more explicitly has `responsibleEmployee` / `responsibleEmployeeNumber`.
  - UI sends `letter`; model has `letterCode`.
- These unmatched keys are not schema-defined and may be ignored/not persisted as intended.

**Validation risk**
- Low risk of hard validation error for these specific mismatches (Mongoose strict mode drops unknown keys by default), but **high risk of data silently not being stored in intended fields**.

---

## 4) `/publication-memos`

**Page behavior**
- Read/list page with search and pagination.
- No create/update API call from this page.

**Buttons**
- Search/Clear and print-related action buttons exist, but action buttons currently toast-only (no backend mutation).

**Data-name alignment findings**
- Frontend sends `projectName` + `projectNumber` as query params.
- Backend controller only handles `projectNumber` and generic `search`; no dedicated `projectName` filter key.
- Therefore project-name-specific filter may not apply unless included through generic `search`.

**Validation risk**
- No mutation -> no validation error on submit.
- Functional filtering mismatch risk (projectName query param ignored by backend).

---

## 5) `/budget-office/contract-budget-statement`

**Page behavior**
- List/search page for statements.
- “+ Add new statement” navigates to form route; edit button opens form by ID.

**Buttons**
- Search/Clear.
- Create (navigational) and open/edit buttons.

**Data-name alignment findings**
- Frontend query params (`search`, `projectCode`, `financialYear`) match backend filter keys.
- List columns reference nested data (`projectData`, `contractualData`, `disbursementData`) consistent with model.

**Validation risk**
- This listing page does not submit create/update itself, so no direct validation failure here.

---

## 6) `/budget-office/financial-deductions`

**Page behavior**
- Full CRUD-like page: list, add, edit, delete, approve.

**Buttons**
- Add button exists.
- Edit/Delete/Approve action buttons exist.

**Data-name alignment findings**
- Frontend form payload in modal is dynamic and based on row fields.
- Backend model has required fields: `projectCode` (set from project), `project`, `budgetCode`, `financialYear`, `itemCode`, `disbursementCode`, `beneficiaryEntity`, `deductionItem`, `allocatedValue`, `createdBy`, `organizationalUnit`.
- Controller expects `projectId` in create body, not only display fields.
- **High mismatch risk:** UI table/form uses legacy names like `deductionType`, `contractorName`, `deductionAmount`, `originalAmount`, `netAmount`, `deductionDate`, `status`, etc., which are not required fields in current model.

**Validation risk**
- **High risk of create validation errors** if modal submit does not include required new fields and `projectId`.
- Update may succeed partially, but missing schema alignment can drop intended fields.

---

## 7) `/guarantee-letters/register`

**Page behavior**
- Search-and-display page for guarantee letters.
- Inputs editable in UI state, but no create/update mutation call is wired.

**Buttons**
- Search/Clear.
- Multiple report/utility buttons present but non-persisting in current implementation.

**Data-name alignment findings**
- Read query uses `project_id` param; backend supports `project_id` or `projectCode`.
- Display fields mostly align (`guaranteeRequestNumber`, `guaranteeLetterDate`, `letterEndDate`, etc.).

**Validation risk**
- No submit/mutation in this page currently -> no backend validation errors triggered from this route.

---

## 8) `/guarantee-letters/claims-tracking`

**Page behavior**
- Loads claims and updates row fields on blur via `PATCH /claims/:id`.

**Buttons**
- No explicit create button in UI; inline edits auto-save.

**Data-name alignment findings**
- Update payload uses `claimNumber`, `projectCode`, `archiveReceiptDate`, `exitDate`, `completionNotes`.
- Backend `Claim` schema includes these fields; alignment is good.
- Query uses `project_id`, supported by backend.

**Validation risk**
- Low explicit validation constraints in model; minimal validation-error risk.
- Data type conversion risk exists if invalid date strings are entered.

---

## 9) `/guarantee-letters/reports`

**Page behavior**
- Pure local UI state; no API query or mutation currently.

**Buttons**
- Report buttons exist but are not connected to backend.

**Data-name alignment findings / validation risk**
- Not applicable until backend integration is implemented.

---

## 10) `/project-collection-followup/project-status`

**Page behavior**
- Search page; reads all projects via `getProjects()` then finds matching `projectCode` client-side.
- Displays details + static audit rows (`mockData`).

**Buttons**
- Search/Clear present.
- No create/update submit button.

**Data-name alignment findings**
- Uses many display keys that may not exist in `Project` model (`cardReceiptDate`, `technicalDecisionDate`, `financialDecisionDate`, etc.) depending on data source shape.
- Backend call currently ignores entered filters because frontend does not pass query params into `getProjects` here.

**Validation risk**
- No mutation.
- Functional data completeness risk due to key mismatch / unfiltered fetch.

---

## 11) `/maintenance-reports/create`

**Page behavior**
- Create/update form with submit to maintenance reports module.

**Buttons**
- Save and Cancel buttons present.

**Data-name alignment findings**
- Payload keys align well with schema: `projectNumber`, `projectName`, `disbursedAmount`, `fromDate`, `toDate`, `projectLocations`, `isStopped`, `stoppedNote`, `hallReceiptDate`, `company`.
- Form auto-fills some values from projects API, then submits normalized payload.

**Validation risk**
- Backend enforces:
  - `toDate >= fromDate`
  - `stoppedNote` required when `isStopped=true`
  - required fields on create
- Current UI makes several autofilled fields read-only and required (`projectNumber` required on form; `projectName` required by model).
- **Potential create risk:** if project autofill fails and required `projectName` is empty.

---

## 12) `/maintenance-reports`

**Page behavior**
- List page with table filters and export.

**Buttons**
- “Add report” create navigation button exists.
- View/edit links exist.
- Export Excel button exists.

**Data-name alignment findings**
- Uses `/maintenance-reports` list endpoint with `search` and local column filtering.
- Export endpoint `/maintenance-reports/export` receives `search` + `filters` JSON, matching backend export controller.

**Validation risk**
- No direct mutation on this page.

---

## 13) `/financial-status`

**Page behavior**
- List page + modal to create (through `CreateFinancialStatusForm`).
- Export supported.

**Buttons**
- Add button exists (permission-gated).
- Export button exists.

**Data-name alignment findings**
- List query calls `getFinancialStatuses` with `search` and currently computes `filters` in UI, but API helper doesn’t include `filters` param in request; backend supports `filters`.
- Create modal uses the same upsert flow analyzed in section (3), with field-name mismatch risks.

**Validation risk**
- Listing: no validation risk, but filters may not be fully applied server-side.
- Create: same silent field-loss risk from mismatched keys (`cardReceivedDate`, `letter`, etc.).

---

## 14) `/procedures/create`

**Page behavior**
- Create procedure form.

**Buttons**
- “Create procedure” and Cancel buttons present.

**Data-name alignment findings**
- Frontend sends `projectId`, but backend schema requires `project` field.
- There is no controller mapping from `projectId -> project` in `createProcedure`; controller passes body directly to `Procedure.create({...req.body,...})`.

**Validation risk**
- **High risk of validation error** (`Project is required`) when submitting unless payload includes `project` explicitly.
- Additional nested fields mostly align with schema naming.

---

## 15) `/collections`

**Page behavior**
- List/search page; includes two action buttons per row that call update.

**Buttons**
- Search/Clear buttons present.
- Row update buttons: “البيان” and “الأمر”.

**Data-name alignment findings**
- Search params mostly align (`projectNumber`, `search`), but `financialYear` is sent as fallback `search` text, not a dedicated backend filter.
- Update call sends `{ action: "البيان" }` or `{ action: "الأمر" }`.
- `Collection` model has no `action` field, only `paymentButtons` array for action metadata.

**Validation risk**
- Usually no validation error (unknown keys typically ignored), but **action updates are likely not persisted** in intended structure.

---

## 16) `/booklet-sales`

**Page behavior**
- List/search booklet sales.
- Row select triggers candidate-company data load from project-publication.
- Candidate company inline edits trigger update mutation.

**Buttons**
- Search/Clear.
- Inline “Edit statement” toast button.
- Inline toggle/select updates for purchased/payment method.

**Data-name alignment findings**
- Top list endpoint alignment is fine (`/booklet-sales`).
- Candidate company updates go to `/project-publications/:id` with `candidateCompanies`, consistent with `ProjectPublication` model.
- Payment method values match enum.

**Validation risk**
- Low for candidate-company updates.
- No create booklet-sale submission on this page.

---

## Cross-page issue summary (highest priority)

1. **`/procedures/create`: `projectId` vs required `project` mismatch** → likely hard validation failure on create.
2. **`/budget-office/financial-deductions`: UI payload shape appears out of sync with new required backend fields** → high chance of create validation failure.
3. **`/financial-status/create` and create-from-list modal: several field-name mismatches** (`cardReceivedDate` vs `cardArrivalDate`, `letter` vs `letterCode`, etc.) → silent data loss/mis-storage risk.
4. **Read pages with field alias drift** (`projects-details`, `project-status`) may display blanks even when backend has data.
5. **Action-only update calls with non-schema keys** (`collections` action) likely do not persist intended behavior.

---

## Recommended fixes (implementation order)

1. **Procedures create mapping fix**
   - Map `projectId` to `project` in frontend submit or backend controller before `Procedure.create`.
2. **Financial deductions form contract update**
   - Ensure create payload includes required fields (`projectId`, `budgetCode`, `financialYear`, `itemCode`, `disbursementCode`, `beneficiaryEntity`, `deductionItem`, `allocatedValue`).
3. **Financial status field standardization**
   - Align form keys with schema (`cardArrivalDate`, `letterCode`, `responsibleEmployee`).
4. **Collections action persistence design**
   - Decide target field (`paymentButtons` or dedicated `action`) and persist consistently.
5. **Display alias harmonization**
   - Normalize UI readers for project conditions/candidate companies to schema names.

---

## Prompts to give ChatGPT Codex (one per page)

> Use each prompt as-is (or with minor repo/path edits) to have Codex implement/fix the issue for that specific page.

### 1) `/publishing-office/projects-details`

```text
You are working in this repo's frontend/backend integration layer.

Target route: /publishing-office/projects-details
Issue to fix: read-only display alias mismatch causing empty columns.

Known mismatches:
- UI reads conditionTypeCode/conditionTypeName/serialCode/conditionDesc/value
- Backend model fields are conditionCode/conditionType/conditionSerialNumber/conditionDescription/conditionValue
- UI may read commercialRegister/securityApprovalNumber
- Backend candidate company fields are recordNumber/approvalNumber

Tasks:
1) Locate table/data-mapping code for this page.
2) Add safe field normalization (prefer canonical backend names, fallback to legacy aliases).
3) Keep behavior backward compatible for old records.
4) Add/adjust unit tests (or page-level mapping tests) to prove both key variants render.
5) Do not add new API calls; this is display-only.

Output:
- Minimal patch with comments where mapping is normalized.
- Short summary of changed files and why.
```

### 2) `/publishing-office/projects-data`

```text
You are fixing /publishing-office/projects-data.

Current status: API/search/update mostly aligned. Goal is to verify and harden update payload safety.

Tasks:
1) Find updateProjectPublication call sites used by this page/tabs.
2) Ensure PATCH payload only includes fields expected by backend schema.
3) Add guardrails for insurancePaymentMethod enum values: بدون, نقدي, شيك, تحويل بنكي.
4) Add validation/error UI for invalid enum before request submission.
5) Add test coverage for a valid update and invalid enum attempt.

Constraints:
- Keep existing UX and route behavior.
- Avoid breaking shared project-publication flows.

Return:
- Code changes + concise rationale.
```

### 3) `/financial-status/create`

```text
Fix field-name mismatch bugs in /financial-status/create submit flow.

Known mismatches:
- cardReceivedDate (UI) should map to cardArrivalDate (schema)
- letter (UI) should map to letterCode
- employeeName (UI) should map to responsibleEmployee (and preserve employee number if present)

Tasks:
1) Update submit payload mapping so canonical schema keys are sent.
2) Keep backward compatibility if old form state keys still exist.
3) Ensure no silent field loss (all mapped fields persist correctly).
4) Add tests for payload mapping.
5) Validate nothing else in upsert flow regresses.

Deliver:
- Patch + tests + brief migration note (if any).
```

### 4) `/publication-memos`

```text
Improve backend-compatible filtering for /publication-memos list page.

Issue:
- Frontend sends projectName query param, backend expects projectNumber and generic search.
- projectName-only filtering may be ignored.

Tasks:
1) Refactor query builder so projectName input contributes to search when projectName is not a supported explicit backend param.
2) Preserve projectNumber filtering behavior.
3) Keep pagination and current list UX unchanged.
4) Add tests for filter request construction.

Output:
- Minimal changes and a summary of why this fixes ignored filters.
```

### 5) `/budget-office/contract-budget-statement`

```text
Audit and harden /budget-office/contract-budget-statement list integration.

Current state is mostly aligned; implement defensive improvements only.

Tasks:
1) Verify list query params (search, projectCode, financialYear) are consistently sent.
2) Add runtime-safe accessors for nested fields (projectData, contractualData, disbursementData) to prevent table crashes on partial records.
3) Add tests for rendering with incomplete nested data.
4) Do not change API contract.

Return a focused patch.
```

### 6) `/budget-office/financial-deductions`

```text
High-priority fix: align /budget-office/financial-deductions create/edit payload with backend required schema.

Backend requires (at minimum):
- projectId (for controller mapping), budgetCode, financialYear,
- itemCode, disbursementCode, beneficiaryEntity,
- deductionItem, allocatedValue

Current risk: UI uses legacy keys (deductionType, contractorName, deductionAmount, originalAmount, netAmount, etc.) and may fail validation.

Tasks:
1) Locate create/update modal payload builder.
2) Map legacy UI fields to required canonical fields (with explicit transform layer).
3) Block submit with actionable validation messages if required fields are missing.
4) Keep legacy labels in UI if needed, but send backend-compliant payload.
5) Add tests for successful create payload and missing-required-field error.

Deliverable:
- Patch + clear mapping table in code comments or docs.
```

### 7) `/guarantee-letters/register`

```text
Refactor /guarantee-letters/register for read-path robustness only.

Scope:
- Keep it non-mutating (no create/update wiring in this task).

Tasks:
1) Confirm search uses backend-supported project_id/projectCode semantics.
2) Normalize incoming record fields for display fallback safety.
3) Add tests for search param builder and row rendering with partial data.
4) Keep all existing buttons behavior unchanged (currently non-persisting).

Provide a small, safe patch.
```

### 8) `/guarantee-letters/claims-tracking`

```text
Harden inline PATCH updates in /guarantee-letters/claims-tracking.

Current alignment is good; focus on data integrity.

Tasks:
1) Add client-side date parsing/validation for archiveReceiptDate and exitDate before PATCH.
2) Prevent invalid date strings from being submitted.
3) Keep existing auto-save on blur UX.
4) Add tests for valid and invalid inline date edits.

Return minimal implementation.
```

### 9) `/guarantee-letters/reports`

```text
Prepare /guarantee-letters/reports for future backend integration.

Current page is local-state only.

Tasks:
1) Add a typed service interface (or API adapter stub) for report endpoints without wiring real calls yet.
2) Define request/response types expected by future backend.
3) Keep current UI behavior unchanged.
4) Add TODO markers and one unit test for adapter contract shape.

Goal: reduce future integration risk without changing runtime behavior.
```

### 10) `/project-collection-followup/project-status`

```text
Fix data-fetch/filter behavior on /project-collection-followup/project-status.

Issues:
- Page fetches all projects then filters client-side.
- Entered filters may not be passed to backend.
- Several displayed keys may not exist on Project model.

Tasks:
1) Update getProjects usage to pass query params for server-side filtering.
2) Add fallback mapping for optional/missing display fields.
3) Preserve existing UI layout and mock rows, but clearly separate mock vs real data.
4) Add tests for query construction and field fallback rendering.

Deliver concise patch and notes.
```

### 11) `/maintenance-reports/create`

```text
Strengthen create validation flow in /maintenance-reports/create.

Known risk:
- projectName required by backend; create can fail if autofill misses.

Tasks:
1) Ensure project autofill failure is handled with explicit user-facing error.
2) Block submit when required fields (especially projectName/projectNumber) are missing.
3) Preserve existing constraints: toDate >= fromDate, stoppedNote required when isStopped=true.
4) Add tests for autofill failure and validation blocking.

Keep API payload schema unchanged.
```

### 12) `/maintenance-reports`

```text
Harden /maintenance-reports list + export stability.

Tasks:
1) Verify search + filters serialization for /maintenance-reports and /maintenance-reports/export.
2) Add defensive handling for malformed filter JSON.
3) Add tests covering list fetch and export request payloads.
4) Keep current UI behavior and endpoints unchanged.

Return focused reliability patch.
```

### 13) `/financial-status`

```text
Fix server-side filter pass-through and create-flow consistency on /financial-status.

Issues:
- UI computes filters but API helper may omit filters param.
- Create modal shares mismatched fields with /financial-status/create.

Tasks:
1) Update getFinancialStatuses API helper to include filters when provided.
2) Reuse canonical payload mapping from financial-status/create (cardArrivalDate, letterCode, responsibleEmployee, etc.).
3) Add tests for list query (search + filters) and create payload mapping.
4) Keep export behavior unchanged.

Deliver small, consistent patch.
```

### 14) `/procedures/create`

```text
Critical validation fix for /procedures/create.

Root cause:
- Frontend sends projectId while schema requires project.
- Controller currently forwards body directly to Procedure.create.

Tasks:
1) Implement mapping so payload always includes project (ObjectId) when projectId is selected.
2) Decide best layer for fix (frontend submit mapping, backend controller mapping, or both with backward compatibility).
3) Add validation/error handling so user sees actionable message if project is missing.
4) Add tests proving create succeeds with projectId input and fails clearly when absent.

Goal: eliminate “Project is required” create failures.
```

### 15) `/collections`

```text
Fix non-persisted action updates on /collections.

Issue:
- Update sends { action } but schema has no action field.
- Intended persistence likely belongs in paymentButtons or another explicit schema field.

Tasks:
1) Confirm intended persistence model with existing code patterns.
2) Implement consistent mapping (e.g., action -> paymentButtons update) or introduce explicit schema field with migration-safe approach.
3) Update frontend update payload accordingly.
4) Add tests for action button update persistence.

Keep search behavior intact; only adjust financialYear handling if needed for backend compatibility.
```

### 16) `/booklet-sales`

```text
Stabilize candidate-company inline updates on /booklet-sales.

Current alignment is mostly good.

Tasks:
1) Ensure candidateCompanies PATCH payload is minimal and schema-safe.
2) Validate payment method enum values before submit.
3) Add optimistic UI rollback or error feedback for failed inline updates.
4) Add tests for successful inline update and rejected invalid enum.

Do not change top-level booklet-sales list API behavior.
```
