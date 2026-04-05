const firstNonEmpty = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "") || "";

// Normalize backend/display aliases for read-only Project Conditions table.
// Prefer canonical backend fields first, then fallback to legacy UI aliases.
export const normalizeCondition = (condition = {}, index = 0) => ({
  order: firstNonEmpty(condition.order, index + 1),
  conditionTypeCode: firstNonEmpty(condition.conditionCode, condition.conditionTypeCode),
  conditionTypeName: firstNonEmpty(condition.conditionType, condition.conditionTypeName),
  serialCode: firstNonEmpty(condition.conditionSerialNumber, condition.serialCode),
  conditionDesc: firstNonEmpty(condition.conditionDescription, condition.conditionDesc),
  value: firstNonEmpty(condition.conditionValue, condition.value),
});

// Normalize candidate company aliases used by the read-only table/search.
// Prefer canonical backend fields first, then fallback to legacy aliases.
export const normalizeCandidateCompany = (company = {}) => ({
  companyName: firstNonEmpty(company.companyName, company.companies, company.name),
  commercialRegister: firstNonEmpty(company.recordNumber, company.commercialRegister),
  securityApprovalNumber: firstNonEmpty(
    company.approvalNumber,
    company.securityApprovalNumber,
    company.registrationNumber,
  ),
});

export { firstNonEmpty };
