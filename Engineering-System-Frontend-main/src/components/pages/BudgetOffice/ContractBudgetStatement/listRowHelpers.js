const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const readObject = (value) => (isPlainObject(value) ? value : {});

const readText = (value, fallback = "-") => {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
};

const readNumber = (value, fallback = 0) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return fallback;
};

const formatArabicNumber = (value) => {
  const parsed = readNumber(value, NaN);
  return Number.isFinite(parsed) ? parsed.toLocaleString("ar-EG") : "-";
};

export const buildListQueryParams = ({
  page,
  limit = 10,
  search = "",
  projectCode = "",
  financialYear = "",
} = {}) => ({
  page,
  limit,
  search: search ?? "",
  projectCode: projectCode ?? "",
  financialYear: financialYear ?? "",
});

export const toStatementListRow = (statement = {}) => {
  const base = readObject(statement);
  const projectData = readObject(base.projectData);
  const contractualData = readObject(base.contractualData);
  const disbursementData = readObject(base.disbursementData);

  return {
    id: base._id,
    status: readText(base.status),
    disbursementPercentage: readNumber(disbursementData.disbursementPercentage, 0),
    totalDisbursed: formatArabicNumber(disbursementData.totalDisbursed),
    totalBudget: formatArabicNumber(disbursementData.totalBudget),
    contractorName: readText(contractualData.contractorName),
    projectName: readText(projectData.projectName),
    projectCode: readText(base.projectCode),
  };
};
