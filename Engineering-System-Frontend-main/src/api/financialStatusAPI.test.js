import test from "node:test";
import assert from "node:assert/strict";
import api from "./axiosInstance.js";
import {
  buildFinancialStatusesListParams,
  getFinancialStatuses,
  upsertFinancialStatusByProjectCode,
} from "./financialStatusAPI.js";
import { normalizeFinancialStatusPayload } from "./financialStatusPayload.js";

test("buildFinancialStatusesListParams serializes list query with search and filters", () => {
  const params = buildFinancialStatusesListParams({
    page: 1,
    limit: 1000,
    search: "مشروع",
    filters: JSON.stringify({ projectNumber: "PR-1", portal: "PORTAL-A" }),
  });

  assert.deepEqual(params, {
    page: 1,
    limit: 1000,
    search: "مشروع",
    projectId: "",
    status: "",
    financialYear: "",
    filters: JSON.stringify({ projectNumber: "PR-1", portal: "PORTAL-A" }),
  });
});

test("getFinancialStatuses forwards search + filters params to API helper", async () => {
  const originalGet = api.get;
  let captured = null;

  api.get = async (url, config) => {
    captured = { url, config };
    return { data: { ok: true } };
  };

  try {
    const response = await getFinancialStatuses({
      page: 1,
      limit: 1000,
      search: "بحث",
      filters: JSON.stringify({ branch: "القاهرة" }),
    });

    assert.deepEqual(response, { ok: true });
    assert.equal(captured.url, "/financial-status");
    assert.deepEqual(captured.config.params, {
      page: 1,
      limit: 1000,
      search: "بحث",
      projectId: "",
      status: "",
      financialYear: "",
      filters: JSON.stringify({ branch: "القاهرة" }),
    });
  } finally {
    api.get = originalGet;
  }
});

test("normalizeFinancialStatusPayload maps UI aliases to canonical schema keys", () => {
  const payload = {
    projectCode: "PRJ-001",
    cardReceivedDate: "2026-03-01",
    letter: "أ",
    employeeName: "موظف تجريبي",
    employeeNumber: 42,
    discountItem: "خصم",
  };

  const normalized = normalizeFinancialStatusPayload(payload);

  assert.deepEqual(normalized, {
    projectCode: "PRJ-001",
    cardArrivalDate: "2026-03-01",
    letterCode: "أ",
    responsibleEmployee: "موظف تجريبي",
    responsibleEmployeeNumber: 42,
    discountItem: "خصم",
  });
});

test("normalizeFinancialStatusPayload preserves canonical values when both key variants exist", () => {
  const payload = {
    cardReceivedDate: "2026-01-01",
    cardArrivalDate: "2026-02-02",
    letter: "ب",
    letterCode: "ش",
    employeeName: "اسم قديم",
    responsibleEmployee: "اسم نظامي",
    employeeNumber: 99,
    responsibleEmployeeNumber: 7,
  };

  const normalized = normalizeFinancialStatusPayload(payload);

  assert.equal(normalized.cardArrivalDate, "2026-02-02");
  assert.equal(normalized.letterCode, "ش");
  assert.equal(normalized.responsibleEmployee, "اسم نظامي");
  assert.equal(normalized.responsibleEmployeeNumber, 7);
  assert.equal("cardReceivedDate" in normalized, false);
  assert.equal("letter" in normalized, false);
  assert.equal("employeeName" in normalized, false);
  assert.equal("employeeNumber" in normalized, false);
});

test("upsertFinancialStatusByProjectCode reuses canonical create payload mapping", async () => {
  const originalPost = api.post;
  let captured = null;

  api.post = async (url, payload) => {
    captured = { url, payload };
    return { data: { success: true } };
  };

  try {
    const response = await upsertFinancialStatusByProjectCode({
      projectCode: "PRJ-009",
      cardReceivedDate: "2026-04-01",
      letter: "ج",
      employeeName: "مستخدم",
      latestStatus: "active",
    });

    assert.deepEqual(response, { success: true });
    assert.equal(captured.url, "/projects/PRJ-009/financial-status");
    assert.deepEqual(captured.payload, {
      cardArrivalDate: "2026-04-01",
      letterCode: "ج",
      responsibleEmployee: "مستخدم",
      latestStatus: "active",
    });
  } finally {
    api.post = originalPost;
  }
});

test("normalizeFinancialStatusPayload keeps unrelated upsert fields to avoid silent field loss", () => {
  const payload = {
    startDate: "2026-04-01",
    endDate: "2026-04-30",
    latestStatus: "in_progress",
    notes: "note",
    technicalBroadcastDate: "2026-04-10",
    financialBroadcastDate: "2026-04-12",
  };

  const normalized = normalizeFinancialStatusPayload(payload);

  assert.deepEqual(normalized, payload);
});
