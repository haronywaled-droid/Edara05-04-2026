import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCandidateCompany,
  normalizeCondition,
} from "../src/components/pages/PublishingOffice/projectsDetailsMappers.js";

test("normalizeCondition prefers canonical backend fields", () => {
  const mapped = normalizeCondition(
    {
      conditionCode: "C-1",
      conditionType: "Type A",
      conditionSerialNumber: "S-100",
      conditionDescription: "Backend description",
      conditionValue: "20",
    },
    2,
  );

  assert.equal(mapped.order, 3);
  assert.equal(mapped.conditionTypeCode, "C-1");
  assert.equal(mapped.conditionTypeName, "Type A");
  assert.equal(mapped.serialCode, "S-100");
  assert.equal(mapped.conditionDesc, "Backend description");
  assert.equal(mapped.value, "20");
});

test("normalizeCondition falls back to legacy UI aliases", () => {
  const mapped = normalizeCondition({
    conditionTypeCode: "L-1",
    conditionTypeName: "Legacy Type",
    serialCode: "LEG-S",
    conditionDesc: "Legacy description",
    value: "10",
  });

  assert.equal(mapped.conditionTypeCode, "L-1");
  assert.equal(mapped.conditionTypeName, "Legacy Type");
  assert.equal(mapped.serialCode, "LEG-S");
  assert.equal(mapped.conditionDesc, "Legacy description");
  assert.equal(mapped.value, "10");
});

test("normalizeCandidateCompany supports backend and legacy aliases", () => {
  const backend = normalizeCandidateCompany({
    companyName: "Backend Co",
    recordNumber: "RN-11",
    approvalNumber: "AP-7",
  });
  const legacy = normalizeCandidateCompany({
    name: "Legacy Co",
    commercialRegister: "CR-2",
    securityApprovalNumber: "SEC-3",
  });

  assert.deepEqual(backend, {
    companyName: "Backend Co",
    commercialRegister: "RN-11",
    securityApprovalNumber: "AP-7",
  });
  assert.deepEqual(legacy, {
    companyName: "Legacy Co",
    commercialRegister: "CR-2",
    securityApprovalNumber: "SEC-3",
  });
});
