import test from "node:test";
import assert from "node:assert/strict";

import {
  buildListQueryParams,
  toStatementListRow,
} from "../src/components/pages/BudgetOffice/ContractBudgetStatement/listRowHelpers.js";

test("buildListQueryParams always sends search, projectCode, and financialYear", () => {
  const params = buildListQueryParams({ page: 2, limit: 10 });

  assert.deepEqual(params, {
    page: 2,
    limit: 10,
    search: "",
    projectCode: "",
    financialYear: "",
  });
});

test("toStatementListRow returns safe defaults for partial nested records", () => {
  const row = toStatementListRow({
    _id: "abc123",
    projectCode: "P-01",
    projectData: null,
    contractualData: { contractorName: "" },
    disbursementData: { totalDisbursed: "not-a-number" },
  });

  assert.equal(row.id, "abc123");
  assert.equal(row.projectName, "-");
  assert.equal(row.contractorName, "-");
  assert.equal(row.disbursementPercentage, 0);
  assert.equal(row.totalDisbursed, "-");
  assert.equal(row.totalBudget, "-");
  assert.equal(row.projectCode, "P-01");
});

test("toStatementListRow handles completely missing record shape", () => {
  const row = toStatementListRow(null);

  assert.equal(row.status, "-");
  assert.equal(row.projectName, "-");
  assert.equal(row.contractorName, "-");
  assert.equal(row.disbursementPercentage, 0);
  assert.equal(row.totalDisbursed, "-");
  assert.equal(row.totalBudget, "-");
  assert.equal(row.projectCode, "-");
});
