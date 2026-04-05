import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCandidateCompanyInlinePatchPayload,
  sanitizeProjectPublicationPatchPayload,
  isValidInsurancePaymentMethod,
} from "./projectPublicationPayload.js";

test("sanitizeProjectPublicationPatchPayload keeps valid update fields and enum", () => {
  const payload = {
    projectCode: "P-100",
    financialYear: "2025/2026",
    projectName: "مشروع تجريبي",
    randomField: "should-be-removed",
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة ألف",
        purchased: true,
        insurancePaymentMethod: "تحويل بنكي",
        ignoredNestedField: "x",
      },
    ],
  };

  const sanitized = sanitizeProjectPublicationPatchPayload(payload);

  assert.deepEqual(sanitized, {
    projectCode: "P-100",
    financialYear: "2025/2026",
    projectName: "مشروع تجريبي",
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة ألف",
        purchased: true,
        insurancePaymentMethod: "تحويل بنكي",
      },
    ],
  });
});

test("invalid insurancePaymentMethod is rejected by validator and removed from payload", () => {
  const invalidMethod = "بطاقة";
  assert.equal(isValidInsurancePaymentMethod(invalidMethod), false);

  const sanitized = sanitizeProjectPublicationPatchPayload({
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة باء",
        insurancePaymentMethod: invalidMethod,
      },
    ],
  });

  assert.deepEqual(sanitized, {
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة باء",
      },
    ],
  });
});

test("buildCandidateCompanyInlinePatchPayload creates schema-safe payload for valid inline update", () => {
  const payload = buildCandidateCompanyInlinePatchPayload({
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة ألف",
        registrationNumber: "123",
        purchased: false,
        insurancePaymentMethod: "بدون",
        localOnlyField: "remove-me",
      },
      {
        _id: "c2",
        companyName: "شركة باء",
        purchased: false,
      },
    ],
    companyIdentifier: "c1",
    field: "insurancePaymentMethod",
    value: "نقدي",
  });

  assert.deepEqual(payload, {
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة ألف",
        registrationNumber: "123",
        purchased: false,
        insurancePaymentMethod: "نقدي",
      },
      {
        _id: "c2",
        companyName: "شركة باء",
        purchased: false,
      },
    ],
  });
});

test("buildCandidateCompanyInlinePatchPayload rejects invalid insurance enum", () => {
  const payload = buildCandidateCompanyInlinePatchPayload({
    candidateCompanies: [
      {
        _id: "c1",
        companyName: "شركة ألف",
        purchased: false,
        insurancePaymentMethod: "بدون",
      },
    ],
    companyIdentifier: "c1",
    field: "insurancePaymentMethod",
    value: "بطاقة",
  });

  assert.equal(payload, null);
});
