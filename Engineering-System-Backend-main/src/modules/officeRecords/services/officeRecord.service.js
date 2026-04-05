import OfficeRecord from "../models/officeRecord.model.js";

const NUMBER_FILTER_FIELDS = new Set([
  "amount",
  "projectCost",
  "disbursedAmount",
  "previousBalance",
  "currentBalance",
  "contractValue",
  "estimatedValue",
  "taxAmount",
  "taxRate",
  "advancePaymentRate",
  "advancePaymentValue",
  "guaranteeCount",
  "paperCountTechnical",
  "paperCountFinancial",
  "reportYear",
  "branchMemoNumber",
  "premiumRate",
  "payableAmount",
]);

const DATE_FILTER_FIELDS = new Set([
  "officeDate",
  "dueDate",
  "printDate",
  "issueDate",
  "cartArrivalDate",
  "actualStartDate",
  "actualEndDate",
  "openingDate",
  "publicationDate",
  "settlementEntryDate",
  "settlementExitDate",
  "contractDate",
  "guaranteeIssueDate",
  "guaranteeRenewalDate",
  "guaranteeCreationDate",
  "guaranteeRenewalFrom",
  "guaranteeRenewalTo",
  "archiveEntryDate",
  "followupDate",
  "exitDate",
  "dateFrom",
  "dateTo",
  "createdAt",
  "updatedAt",
]);

const STRING_EXACT_FIELDS = new Set([
  "officeKey",
  "pageKey",
  "moduleKey",
  "tabKey",
  "projectCode",
  "status",
  "subtype",
  "branchCode",
  "financialYear",
]);

const STRING_REGEX_FIELDS = new Set([
  "projectName",
  "projectType",
  "projectTypeCode",
  "branchName",
  "ownerName",
  "companyName",
  "companyAddress",
  "companyManagerName",
  "paymentMethod",
  "reportMonth",
  "reportTitle",
  "beneficiary",
  "employeeCode",
  "employeeName",
  "contractingMethod",
  "publicationMethod",
  "treasuryCode",
  "mainProject",
  "mainProjectCode",
  "budgetCode",
  "itemCode",
  "disbursementCode",
  "deductionItemCode",
  "supplyOrderNo",
  "responsibleEmployeeName",
  "taxRegistrationNo",
  "taxFileNo",
  "contractOrderNo",
  "guaranteeType",
  "guaranteeNumber",
  "guaranteeAuthority",
  "extractionNumber",
  "extractionType",
  "committeeType",
  "committeeDayName",
  "committeeStatement",
  "securityApprovalNo",
]);

const toNumber = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const ensureSafeField = (field) => /^[a-zA-Z0-9_.]+$/.test(field);

const setFieldFilter = (filter, field, value) => {
  if (!field || value === undefined || value === null || value === "") return;
  if (!ensureSafeField(field)) return;

  if (STRING_EXACT_FIELDS.has(field)) {
    filter[field] = String(value).trim();
    return;
  }

  if (NUMBER_FILTER_FIELDS.has(field)) {
    const n = Number(value);
    if (Number.isFinite(n)) filter[field] = n;
    return;
  }

  if (DATE_FILTER_FIELDS.has(field)) {
    const d = toDate(value);
    if (d) filter[field] = d;
    return;
  }

  filter[field] = new RegExp(String(value).trim(), "i");
};

const setRangeFilter = (filter, field, range = {}) => {
  if (!ensureSafeField(field)) return;

  if (NUMBER_FILTER_FIELDS.has(field)) {
    const min = Number(range.min);
    const max = Number(range.max);
    const out = {};
    if (Number.isFinite(min)) out.$gte = min;
    if (Number.isFinite(max)) out.$lte = max;
    if (Object.keys(out).length) filter[field] = out;
    return;
  }

  if (DATE_FILTER_FIELDS.has(field)) {
    const from = toDate(range.from || range.gte || range.start);
    const to = toDate(range.to || range.lte || range.end);
    const out = {};
    if (from) out.$gte = from;
    if (to) out.$lte = to;
    if (Object.keys(out).length) filter[field] = out;
  }
};

const parseJsonFilters = (filters) => {
  if (!filters) return null;
  if (typeof filters === "object") return filters;
  try {
    return JSON.parse(filters);
  } catch {
    return null;
  }
};

export const buildOfficeRecordFilter = (query = {}) => {
  const {
    officeKey,
    pageKey,
    projectCode,
    status,
    companyName,
    subtype,
    branchCode,
    financialYear,
    fromDate,
    toDate,
    search,
    q,
    moduleKey,
    tabKey,
    field,
    value,
  } = query;

  const filter = { isDeleted: false };
  if (officeKey) filter.officeKey = officeKey;
  if (pageKey) filter.pageKey = pageKey;
  if (projectCode) filter.projectCode = String(projectCode).trim();
  if (status) filter.status = String(status).trim();
  if (companyName) filter.companyName = new RegExp(String(companyName).trim(), "i");
  if (subtype) filter.subtype = String(subtype).trim();
  if (moduleKey) filter.moduleKey = String(moduleKey).trim();
  if (tabKey) filter.tabKey = String(tabKey).trim();
  if (branchCode) filter.branchCode = String(branchCode).trim();
  if (financialYear) filter.financialYear = String(financialYear).trim();

  if (fromDate || toDate) {
    setRangeFilter(filter, "officeDate", { from: fromDate, to: toDate });
  }

  const searchTerm = search || q;
  if (searchTerm) {
    const safeSearch = String(searchTerm).trim();
    filter.$or = [
      { title: new RegExp(safeSearch, "i") },
      { projectCode: new RegExp(safeSearch, "i") },
      { projectName: new RegExp(safeSearch, "i") },
      { branchName: new RegExp(safeSearch, "i") },
      { companyName: new RegExp(safeSearch, "i") },
      { searchableText: new RegExp(safeSearch, "i") },
      { "metadata.notes": new RegExp(safeSearch, "i") },
      { "metadata.employeeName": new RegExp(safeSearch, "i") },
      { committeeStatement: new RegExp(safeSearch, "i") },
      { guaranteeNumber: new RegExp(safeSearch, "i") },
      { extractionNumber: new RegExp(safeSearch, "i") },
      { supplyOrderNo: new RegExp(safeSearch, "i") },
    ];
  }

  if (field && value !== undefined) {
    setFieldFilter(filter, String(field), value);
  }

  const filters = parseJsonFilters(query.filters);
  if (filters && typeof filters === "object") {
    Object.entries(filters).forEach(([k, v]) => {
      if (v && typeof v === "object" && ("from" in v || "to" in v || "min" in v || "max" in v)) {
        setRangeFilter(filter, k, v);
      } else {
        setFieldFilter(filter, k, v);
      }
    });
  }

  return filter;
};

export const getOfficeRecordsPaginated = async (query = {}) => {
  const page = toNumber(query.page, 1);
  const limit = toNumber(query.limit, 20);
  const sortChunk = typeof query.sort === "string" ? query.sort : "";
  const [sortFieldFromChunk, sortOrderFromChunk] = sortChunk.split(":");
  const sortBy = query.sortBy || sortFieldFromChunk || "createdAt";
  const order = (query.order || sortOrderFromChunk) === "asc" ? 1 : -1;
  const filter = buildOfficeRecordFilter(query);

  return OfficeRecord.paginate(filter, {
    page,
    limit,
    sort: { [sortBy]: order },
    populate: [
      { path: "projectId", select: "projectCode projectName projectType financialYear" },
      { path: "companyId", select: "code name" },
    ],
  });
};
