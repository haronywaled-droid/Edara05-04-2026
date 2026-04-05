import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMaintenanceReportsExportPayload,
  buildMaintenanceReportsListParams,
  serializeMaintenanceReportFilters,
} from "./maintenanceReportsPayload.js";

test("buildMaintenanceReportsListParams serializes search and filters for list fetch", () => {
  const params = buildMaintenanceReportsListParams({
    page: 3,
    limit: 25,
    search: "alpha",
    projectNumber: "P-22",
    filters: {
      company: "ACME",
      isStopped: true,
      emptyValue: "   ",
      nullValue: null,
    },
  });

  assert.deepEqual(params, {
    page: 3,
    limit: 25,
    search: "alpha",
    projectNumber: "P-22",
    filters: JSON.stringify({
      company: "ACME",
      isStopped: "true",
    }),
  });
});

test("buildMaintenanceReportsExportPayload serializes filters and preserves endpoint contract", () => {
  const payload = buildMaintenanceReportsExportPayload({
    search: "beta",
    filters: {
      fromDate: "2026-01-10",
      projectName: "Maintenance",
    },
  });

  assert.deepEqual(payload, {
    search: "beta",
    filters: JSON.stringify({
      fromDate: "2026-01-10",
      projectName: "Maintenance",
    }),
  });
});

test("serializeMaintenanceReportFilters returns empty object JSON for malformed filter JSON", () => {
  const malformed = serializeMaintenanceReportFilters('{"projectName":"A"');
  const nonObject = serializeMaintenanceReportFilters("[]");

  assert.equal(malformed, "{}");
  assert.equal(nonObject, "{}");
});
