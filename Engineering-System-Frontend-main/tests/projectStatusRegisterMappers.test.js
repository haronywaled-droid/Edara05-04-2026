import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProjectStatusQuery,
  normalizeProjectStatusDetails,
  resolveAuditTrail,
} from "../src/components/pages/ProjectCollectionFollowup/projectStatusRegisterMappers.js";

test("buildProjectStatusQuery uses project code mode and includes optional fiscal year", () => {
  const query = buildProjectStatusQuery({
    committed: { projectCode: "PRJ-10", financialYear: "2025/2026" },
    searchMode: "by_number",
  });

  assert.deepEqual(query, {
    code: "PRJ-10",
    projectCode: "PRJ-10",
    fiscalYear: "2025/2026",
    financialYear: "2025/2026",
  });
});

test("buildProjectStatusQuery uses name mode and omits empty year", () => {
  const query = buildProjectStatusQuery({
    committed: { projectCode: "Bridge project", financialYear: "  " },
    searchMode: "by_name",
  });

  assert.deepEqual(query, {
    name: "Bridge project",
    projectName: "Bridge project",
  });
});

test("normalizeProjectStatusDetails maps canonical and fallback field aliases", () => {
  const mapped = normalizeProjectStatusDetails({
    code: "C-44",
    contractingParty: "BUDGET",
    startDate: "2026-01-10",
    endDate: "2026-02-11",
    cardArrivalDate: "2026-01-12",
    technicalBroadcastDate: "2026-01-20",
    financialBroadcastDate: "2026-01-24",
    estimatedCosts: [{ value: 1000 }, { value: 1200 }],
    contractPermissions: [{ value: 600 }],
    withdrawalPermissions: [{ value: 300 }],
    location: "Cairo",
    status: "ONGOING",
    name: "North Axis",
    notes: "loaded",
  });

  assert.equal(mapped.projectCode, "C-44");
  assert.equal(mapped.projectType, "BUDGET");
  assert.equal(mapped.estimatedCost, 1200);
  assert.equal(mapped.commitmentValue, 600);
  assert.equal(mapped.disbursementValue, 300);
  assert.equal(mapped.country, "Cairo");
  assert.equal(mapped.latestStatus, "ONGOING");
  assert.equal(mapped.projectName, "North Axis");
  assert.equal(mapped.notes, "loaded");
});

test("normalizeProjectStatusDetails fills missing fields with display dash", () => {
  const mapped = normalizeProjectStatusDetails({}, {});

  assert.equal(mapped.projectCode, "-");
  assert.equal(mapped.projectType, "-");
  assert.equal(mapped.notes, "-");
});

test("resolveAuditTrail returns real data when available and falls back to mock rows", () => {
  const real = resolveAuditTrail({
    project: { auditTrail: [{ actionCode: 1 }] },
    auditRows: [{ actionCode: 7 }],
  });
  const mock = resolveAuditTrail({
    project: {},
    auditRows: [{ actionCode: 7 }],
  });

  assert.equal(real.source, "real");
  assert.deepEqual(real.rows, [{ actionCode: 1 }]);
  assert.equal(mock.source, "mock");
  assert.deepEqual(mock.rows, [{ actionCode: 7 }]);
});
