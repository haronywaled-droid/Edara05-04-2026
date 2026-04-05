import test from "node:test";
import assert from "node:assert/strict";

import {
  createGuaranteeReportsServiceStub,
  guaranteeReportsService,
} from "../src/api/guaranteeReportsAdapter.js";

test("guarantee reports adapter exposes stable async contract shape", async () => {
  const service = createGuaranteeReportsServiceStub();

  assert.equal(typeof service.searchProjects, "function");
  assert.equal(typeof service.searchCompanies, "function");
  assert.equal(typeof service.searchEmployees, "function");
  assert.equal(typeof service.generateReport, "function");

  const report = await service.generateReport({
    reportTitle: "التقارير",
    reportKey: "overall",
    filters: {},
  });

  assert.deepEqual(report, {
    source: "local-state",
    reportKey: "overall",
    status: "stubbed-noop",
  });

  assert.equal(typeof guaranteeReportsService.generateReport, "function");
});
