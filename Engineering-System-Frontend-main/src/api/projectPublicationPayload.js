export const INSURANCE_PAYMENT_METHOD_VALUES = ["بدون", "نقدي", "شيك", "تحويل بنكي"];

const ALLOWED_PROJECT_PUBLICATION_FIELDS = new Set([
  "projectCode",
  "financialYear",
  "projectType",
  "contractingMethod",
  "estimatedCost",
  "costPercentage",
  "ownerEntity",
  "treasuryCode",
  "responsibleBranch",
  "company",
  "responsibleEmployee",
  "issueDate",
  "siteExitDate",
  "actualStartDate",
  "actualEndDate",
  "openingDate",
  "publicationDate",
  "projectName",
  "mainProject",
  "candidateCompanies",
]);

const ALLOWED_CANDIDATE_COMPANY_FIELDS = new Set([
  "_id",
  "companyName",
  "companies",
  "registrationNumber",
  "recordNumber",
  "recordNameNumber",
  "approvalNumber",
  "purchased",
  "insurancePaymentMethod",
]);

export const isValidInsurancePaymentMethod = (value) =>
  INSURANCE_PAYMENT_METHOD_VALUES.includes(value);

export const sanitizeCandidateCompany = (company = {}) => {
  const cleaned = Object.fromEntries(
    Object.entries(company).filter(([key]) => ALLOWED_CANDIDATE_COMPANY_FIELDS.has(key)),
  );

  if (
    Object.hasOwn(cleaned, "insurancePaymentMethod") &&
    !isValidInsurancePaymentMethod(cleaned.insurancePaymentMethod)
  ) {
    delete cleaned.insurancePaymentMethod;
  }

  return cleaned;
};

export const sanitizeProjectPublicationPatchPayload = (payload = {}) => {
  const cleaned = Object.fromEntries(
    Object.entries(payload).filter(([key]) => ALLOWED_PROJECT_PUBLICATION_FIELDS.has(key)),
  );

  if (Array.isArray(cleaned.candidateCompanies)) {
    cleaned.candidateCompanies = cleaned.candidateCompanies.map(sanitizeCandidateCompany);
  }

  return cleaned;
};

export const buildCandidateCompanyInlinePatchPayload = ({
  candidateCompanies = [],
  companyIdentifier,
  field,
  value,
} = {}) => {
  if (!Array.isArray(candidateCompanies) || !companyIdentifier || !field) {
    return null;
  }

  if (field === "insurancePaymentMethod" && !isValidInsurancePaymentMethod(value)) {
    return null;
  }

  const updatedCompanies = candidateCompanies.map((company = {}) => {
    const identifier = company._id || company.registrationNumber;
    if (identifier !== companyIdentifier) {
      return sanitizeCandidateCompany(company);
    }

    return sanitizeCandidateCompany({
      ...company,
      [field]: value,
    });
  });

  return sanitizeProjectPublicationPatchPayload({
    candidateCompanies: updatedCompanies,
  });
};
