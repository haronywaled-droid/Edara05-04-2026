import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeFinancialDeductionPayload,
  validateFinancialDeductionPayload,
} from "./financialDeductionPayload.js";

test("normalizeFinancialDeductionPayload maps legacy financial deduction keys to canonical backend schema", () => {
  const payload = {
    project: { _id: "project-123" },
    budgetCode: " BGT-9 ",
    fiscalYear: " 2025/2026 ",
    itemCode: "ITM-1",
    disbursementCode: "DSB-7",
    contractorName: " جهة متعاقدة ",
    deductionType: "غرامة تأخير",
    deductionAmount: "1500.25",
    notes: "keep",
  };

  const normalized = normalizeFinancialDeductionPayload(payload);

  assert.equal(normalized.projectId, "project-123");
  assert.equal(normalized.financialYear, "2025/2026");
  assert.equal(normalized.beneficiaryEntity, "جهة متعاقدة");
  assert.equal(normalized.deductionItem, "غرامة تأخير");
  assert.equal(normalized.allocatedValue, 1500.25);
  assert.equal(normalized.notes, "keep");
  assert.equal("fiscalYear" in normalized, false);
  assert.equal("contractorName" in normalized, false);
  assert.equal("deductionType" in normalized, false);
});

test("validateFinancialDeductionPayload reports actionable missing canonical fields", () => {
  const normalized = normalizeFinancialDeductionPayload({
    budgetCode: "BGT-1",
    fiscalYear: "2026",
  });

  const validation = validateFinancialDeductionPayload(normalized);

  assert.equal(validation.isValid, false);
  assert.deepEqual(
    validation.missingFields.map(({ key }) => key),
    [
      "projectId",
      "itemCode",
      "disbursementCode",
      "beneficiaryEntity",
      "deductionItem",
      "allocatedValue",
    ],
  );
});
