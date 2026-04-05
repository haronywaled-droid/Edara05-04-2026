const toTrimmedString = (value) => (typeof value === "string" ? value.trim() : value);

const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

// Legacy-to-canonical mapping table used by /budget-office/financial-deductions create/edit modal.
// - projectId: projectId | project._id | project
// - budgetCode: budgetCode
// - financialYear: financialYear | fiscalYear
// - itemCode: itemCode
// - disbursementCode: disbursementCode
// - beneficiaryEntity: beneficiaryEntity | contractorName
// - deductionItem: deductionItem | deductionType
// - allocatedValue: allocatedValue | allocationValue | deductionAmount
export const normalizeFinancialDeductionPayload = (payload = {}) => {
  const normalizedPayload = { ...payload };

  normalizedPayload.projectId =
    payload.projectId ?? payload.project?._id ?? payload.project ?? normalizedPayload.projectId;
  normalizedPayload.financialYear = payload.financialYear ?? payload.fiscalYear;
  normalizedPayload.beneficiaryEntity = payload.beneficiaryEntity ?? payload.contractorName;
  normalizedPayload.deductionItem = payload.deductionItem ?? payload.deductionType;

  const allocatedValue =
    payload.allocatedValue ?? payload.allocationValue ?? payload.deductionAmount;
  const parsedAllocatedValue = toNullableNumber(allocatedValue);
  normalizedPayload.allocatedValue = parsedAllocatedValue;

  [
    "projectId",
    "budgetCode",
    "financialYear",
    "itemCode",
    "disbursementCode",
    "beneficiaryEntity",
    "deductionItem",
  ].forEach((key) => {
    normalizedPayload[key] = toTrimmedString(normalizedPayload[key]);
  });

  delete normalizedPayload.fiscalYear;
  delete normalizedPayload.contractorName;
  delete normalizedPayload.deductionType;
  delete normalizedPayload.allocationValue;

  return normalizedPayload;
};

export const FINANCIAL_DEDUCTION_REQUIRED_FIELDS = [
  { key: "projectId", label: "رقم تعريف المشروع" },
  { key: "budgetCode", label: "كود الموازنة" },
  { key: "financialYear", label: "العام المالي" },
  { key: "itemCode", label: "كود البند" },
  { key: "disbursementCode", label: "كود الصرف" },
  { key: "beneficiaryEntity", label: "الجهة المستفيدة" },
  { key: "deductionItem", label: "بند الخصم" },
  { key: "allocatedValue", label: "قيمة المخصص" },
];

export const validateFinancialDeductionPayload = (normalizedPayload = {}) => {
  const missingFields = FINANCIAL_DEDUCTION_REQUIRED_FIELDS.filter(({ key }) => {
    const value = normalizedPayload[key];
    if (key === "allocatedValue") {
      return typeof value !== "number" || Number.isNaN(value);
    }

    return value === undefined || value === null || value === "";
  });

  return {
    isValid: missingFields.length === 0,
    missingFields,
  };
};
