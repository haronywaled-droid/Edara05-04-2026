const latestArrayValue = (collection) => {
  if (!Array.isArray(collection) || collection.length === 0) return undefined;
  return collection[collection.length - 1]?.value;
};

const firstDefined = (...values) => values.find((value) => value !== undefined && value !== null && value !== "");

const withDisplayFallback = (value) => firstDefined(value, "-");

export const buildProjectStatusQuery = ({ committed, searchMode }) => {
  const projectTerm = committed?.projectCode?.trim();
  if (!projectTerm) return null;

  const query = searchMode === "by_name"
    ? { name: projectTerm, projectName: projectTerm }
    : { code: projectTerm, projectCode: projectTerm };

  const fiscalYear = committed?.financialYear?.trim();
  if (fiscalYear) {
    query.fiscalYear = fiscalYear;
    query.financialYear = fiscalYear;
  }

  return query;
};

export const normalizeProjectStatusDetails = (project = {}, committed = {}) => ({
  projectCode: withDisplayFallback(firstDefined(project.projectCode, project.code, committed.projectCode)),
  projectType: withDisplayFallback(firstDefined(project.projectType, project.type, project.contractingParty)),
  actualStartDate: withDisplayFallback(firstDefined(project.actualStartDate, project.startDate)),
  actualEndDate: withDisplayFallback(firstDefined(project.actualEndDate, project.endDate)),
  cardReceiptDate: withDisplayFallback(firstDefined(project.cardReceiptDate, project.cardArrivalDate)),
  technicalDecisionDate: withDisplayFallback(firstDefined(project.technicalDecisionDate, project.technicalBroadcastDate)),
  financialDecisionDate: withDisplayFallback(firstDefined(project.financialDecisionDate, project.financialBroadcastDate)),
  estimatedCost: withDisplayFallback(firstDefined(project.estimatedCost, latestArrayValue(project.estimatedCosts))),
  commitmentValue: withDisplayFallback(firstDefined(project.commitmentValue, latestArrayValue(project.contractPermissions))),
  disbursementValue: withDisplayFallback(firstDefined(project.disbursementValue, latestArrayValue(project.withdrawalPermissions))),
  responsibleBranch: withDisplayFallback(firstDefined(project.responsibleBranch, project.organizationalUnitName)),
  beneficiary: withDisplayFallback(firstDefined(project.beneficiary, project.contractingParty)),
  company: withDisplayFallback(firstDefined(project.company, project.companyName, project.contractorName)),
  responsibleEmployee: withDisplayFallback(firstDefined(project.responsibleEmployee, project.employeeName)),
  budgetType: withDisplayFallback(firstDefined(project.budgetType, project.fiscalYear)),
  letter: withDisplayFallback(firstDefined(project.letter, project.letterCode)),
  country: withDisplayFallback(firstDefined(project.country, project.location)),
  latestStatus: withDisplayFallback(firstDefined(project.latestStatus, project.status)),
  projectName: withDisplayFallback(firstDefined(project.projectName, project.name)),
  deductionCountry: withDisplayFallback(firstDefined(project.deductionCountry, project.discountCountry)),
  notes: withDisplayFallback(project.notes),
});

export const resolveAuditTrail = ({ project = {}, auditRows = [] }) => {
  const realAuditTrail = firstDefined(project.auditTrail, project.auditRows, project.history, []);
  if (Array.isArray(realAuditTrail) && realAuditTrail.length > 0) {
    return { rows: realAuditTrail, source: "real" };
  }

  return { rows: auditRows, source: "mock" };
};
