const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const readObject = (value) => (isPlainObject(value) ? value : {});

const readText = (value, fallback = "-") => {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
};

export const buildGuaranteeLettersQueryParams = (projectCode = "") => {
  const normalizedProjectCode = readText(projectCode, "");

  return {
    project_id: normalizedProjectCode,
    projectCode: normalizedProjectCode,
  };
};

export const normalizeGuaranteeLetter = (record = {}) => {
  const base = readObject(record);

  return {
    id: base._id || base.id || "",
    projectCode: readText(base.projectCode),
    projectType: readText(base.projectType),
    projectDescription: readText(base.projectDescription),
    projectValue: readText(base.projectValue),
    companyName: readText(base.companyName),
    guaranteeRequestNumber: readText(base.guaranteeRequestNumber, ""),
    guaranteeLetterDate: readText(base.guaranteeLetterDate, ""),
    letterEndDate: readText(base.letterEndDate, ""),
    renewalDate: readText(base.renewalDate, ""),
    guaranteeValue: readText(base.guaranteeValue, ""),
    letterType: readText(base.letterType, ""),
    bankName: readText(base.bankName, ""),
    entity: readText(base.entity, ""),
    notes: readText(base.notes, ""),
    expired: !!base.expired,
    renewalStartDate: readText(base.renewalStartDate, ""),
    renewalEndDate: readText(base.renewalEndDate, ""),
    itemNumber: readText(base.itemNumber ?? base.guaranteeItemNumber),
    description: readText(base.description ?? base.itemDescription),
    isActive: !!base.isActive,
  };
};

export const normalizeGuaranteeLetters = (records) => {
  if (!Array.isArray(records)) return [];
  return records.map(normalizeGuaranteeLetter);
};
