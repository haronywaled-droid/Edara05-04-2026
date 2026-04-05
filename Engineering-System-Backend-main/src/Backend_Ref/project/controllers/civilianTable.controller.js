import ProjectModel from "../models/Project.model.js";
import ContractModel from "../../contract/models/contract.model.js";
import BillOfQuantitiesModel from "../../billOfQuantitie/models/billOfQuantitie.model.js";
import ExtractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";
import { catchAsync } from "../../../utils/catchAsync.js";

const ALLOWED_COLUMNS = [
  "beneficiaryEntity",
  "projectsCount",
  "projectsValue",
  "signedProtocolsCount",
  "signedProtocolsValue",
  "pendingProtocolsCount",
  "protocolBasedDue",
  "executionBasedDue",
  "incoming",
  "protocolBasedRemaining",
  "executionBasedRemaining",
  "totalContractsValue",
  "totalActualDisbursed",
  "totalDisbursementForms",
  "ongoingContractsValue",
  "ongoingProjects",
  "finishedProjects",
  "pendingInitialDelivery",
  "pendingFinalDelivery",
];

const UNIQUE_VALUES_CACHE_TTL_MS = 60 * 1000;
const uniqueValuesCache = new Map();

const toNumber = (value, fallback = 0) => {
  if (value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const getProjectValue = (project) => {
  if (project?.estimatedCost?.value != null) return toNumber(project.estimatedCost.value);

  if (Array.isArray(project?.estimatedCosts) && project.estimatedCosts.length > 0) {
    return project.estimatedCosts.reduce((sum, cost) => sum + toNumber(cost?.value), 0);
  }

  return [
    project?.totalValue,
    project?.value,
    project?.amount,
    project?.budget,
    project?.contractValue,
    project?.currentValue,
  ].map((candidate) => toNumber(candidate, null)).find((candidate) => candidate !== null) || 0;
};

const sumBoqDisciplines = (boq = {}) => {
  const disciplines = Array.isArray(boq.disciplines) ? boq.disciplines : [];
  return disciplines.reduce((sum, discipline) => sum + toNumber(discipline?.amount), 0);
};

const hasConsultantValueAssigned = (boq = {}) => boq?.consultantValue !== null && boq?.consultantValue !== undefined;

const calculateDisbursedByStatus = ({ contracts = [], extracts = [], statusPredicate }) => {
  const contractIds = new Set(contracts.map((contract) => String(contract._id)));

  return extracts.reduce((sum, extract) => {
    const contractId = extract?.contract ? String(extract.contract) : null;
    if (!contractId || !contractIds.has(contractId)) return sum;
    if (!statusPredicate(extract)) return sum;
    return sum + toNumber(extract.extractValue);
  }, 0);
};

const normalizeFilterObject = (filters = {}) => {
  return Object.entries(filters).reduce((acc, [key, rawValue]) => {
    if (!ALLOWED_COLUMNS.includes(key)) return acc;

    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    const normalized = values
      .map((value) => String(value ?? "").trim())
      .filter(Boolean);

    if (normalized.length > 0) acc[key] = normalized;
    return acc;
  }, {});
};

const applyRowsFilters = (rows = [], filters = {}) => {
  const normalizedFilters = normalizeFilterObject(filters);
  const filterEntries = Object.entries(normalizedFilters);
  if (filterEntries.length === 0) return rows;

  return rows.filter((row) => {
    return filterEntries.every(([column, acceptedValues]) => {
      return acceptedValues.includes(String(row?.[column] ?? "").trim());
    });
  });
};

const sortRows = (rows = [], sortBy = "beneficiaryEntity", sortOrder = "asc") => {
  if (!ALLOWED_COLUMNS.includes(sortBy)) return rows;

  const desc = String(sortOrder).toLowerCase() === "desc";
  return [...rows].sort((a, b) => {
    const aValue = a?.[sortBy];
    const bValue = b?.[sortBy];

    const aNumber = Number(aValue);
    const bNumber = Number(bValue);
    const numeric = !Number.isNaN(aNumber) && !Number.isNaN(bNumber);

    const order = numeric
      ? aNumber - bNumber
      : String(aValue ?? "").localeCompare(String(bValue ?? ""), "ar", {
          numeric: true,
          sensitivity: "base",
        });

    return desc ? -order : order;
  });
};

const buildCivilianRows = async () => {
  const projects = await ProjectModel.find({ contractingParty: "CIVILIAN", isDeleted: false })
    .select("ownerEntity status initialDelivery finalDelivery estimatedCost estimatedCosts totalValue value amount budget contractValue currentValue financialAllocations protocols")
    .populate("ownerEntity", "name")
    .populate({
      path: "protocols",
      select: "value currentPercentage executionHistory",
      match: { isDeleted: false },
    })
    .lean();

  const projectIds = projects.map((project) => project._id);

  const [contracts, boqs] = await Promise.all([
    ContractModel.find({ project: { $in: projectIds }, isDeleted: false })
      .select("project contractValue")
      .lean(),
    BillOfQuantitiesModel.find({ project: { $in: projectIds }, isDeleted: false })
      .select("project disciplines consultantValue")
      .lean(),
  ]);

  const contractIds = contracts.map((contract) => contract._id);

  const extracts = await ExtractAdvanceModel.find({ contract: { $in: contractIds }, isDeleted: false })
    .select("contract status extractValue")
    .lean();

  const entityMap = new Map();

  projects.forEach((project) => {
    const entityId = project.ownerEntity?._id ? String(project.ownerEntity._id) : "unknown";
    const entityName = project.ownerEntity?.name || "غير محدد";

    if (!entityMap.has(entityId)) {
      entityMap.set(entityId, {
        beneficiaryId: entityId,
        beneficiaryEntity: entityName,
        projectsCount: 0,
        projectsValue: 0,
        signedProtocolsCount: 0,
        signedProtocolsValue: 0,
        pendingProtocolsCount: 0,
        protocolBasedDue: 0,
        executionBasedDue: 0,
        incoming: 0,
        protocolBasedRemaining: 0,
        executionBasedRemaining: 0,
        ongoingProjects: 0,
        finishedProjects: 0,
        pendingInitialDelivery: 0,
        pendingFinalDelivery: 0,
        totalContractsValue: 0,
        totalActualDisbursed: 0,
        totalDisbursementForms: 0,
        ongoingContractsValue: 0,
      });
    }

    const stats = entityMap.get(entityId);
    stats.projectsCount += 1;
    stats.projectsValue += getProjectValue(project);

    if (project.status === "ONGOING") stats.ongoingProjects += 1;
    if (project.status === "FINISHED") stats.finishedProjects += 1;

    if (project.status === "ONGOING" && !project.initialDelivery?.date) stats.pendingInitialDelivery += 1;
    if (project.status === "ONGOING" && project.initialDelivery?.date && !project.finalDelivery?.date) stats.pendingFinalDelivery += 1;

    const protocols = Array.isArray(project.protocols) ? project.protocols : [];

    stats.incoming += (project.financialAllocations || []).reduce(
      (sum, item) => sum + toNumber(item?.value),
      0,
    );

    const relatedContracts = contracts.filter((contract) => String(contract.project) === String(project._id));
    const relatedBoqs = boqs.filter((boq) => String(boq.project) === String(project._id));

    stats.totalContractsValue += relatedContracts.reduce(
      (sum, contract) => sum + toNumber(contract.contractValue),
      0,
    );

    stats.totalContractsValue += relatedBoqs.reduce((sum, boq) => sum + sumBoqDisciplines(boq), 0);

    stats.totalActualDisbursed += calculateDisbursedByStatus({
      contracts: relatedContracts,
      extracts,
      statusPredicate: (extract) => extract.status === "SENT",
    });

    stats.totalDisbursementForms += calculateDisbursedByStatus({
      contracts: relatedContracts,
      extracts,
      statusPredicate: (extract) => extract.status !== "SENT",
    });

    stats.ongoingContractsValue += relatedBoqs
      .filter((boq) => !hasConsultantValueAssigned(boq))
      .reduce((sum, boq) => sum + sumBoqDisciplines(boq), 0);

    if (protocols.length === 0) {
      stats.pendingProtocolsCount += 1;
    } else {
      stats.signedProtocolsCount += protocols.length;

      protocols.forEach((protocol) => {
        const protocolValue = toNumber(protocol?.value);
        stats.signedProtocolsValue += protocolValue;
        stats.protocolBasedDue += protocolValue;

        let percent = toNumber(protocol?.currentPercentage);
        if (percent === 0 && Array.isArray(protocol?.executionHistory) && protocol.executionHistory.length > 0) {
          const latestHistory = [...protocol.executionHistory].sort(
            (a, b) => new Date(b?.date || 0) - new Date(a?.date || 0),
          )[0];
          percent = toNumber(latestHistory?.percentage);
        }
        stats.executionBasedDue += (protocolValue * percent) / 100;
      });
    }
  });

  const rows = Array.from(entityMap.values()).map((row) => ({
    ...row,
    protocolBasedRemaining: row.protocolBasedDue - row.incoming,
    executionBasedRemaining: row.executionBasedDue - row.incoming,
  }));

  return rows;
};

const parseFilterQuery = (rawFilters) => {
  if (!rawFilters) return {};

  if (typeof rawFilters === "string") {
    try {
      return JSON.parse(rawFilters);
    } catch (_err) {
      return {};
    }
  }

  return rawFilters && typeof rawFilters === "object" ? rawFilters : {};
};

const buildSummary = (rows = []) => ({
  entitiesCount: rows.length,
  totalProjects: rows.reduce((sum, item) => sum + toNumber(item.projectsCount), 0),
  totalValue: rows.reduce((sum, item) => sum + toNumber(item.projectsValue), 0),
  totalProtocols: rows.reduce((sum, item) => sum + toNumber(item.signedProtocolsCount), 0),
});

export const getCivilianProjectsTable = catchAsync(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 200);
  const sortBy = req.query.sortBy || "beneficiaryEntity";
  const sortOrder = req.query.sortOrder || "asc";
  const filters = parseFilterQuery(req.query.filters);

  const allRows = await buildCivilianRows();
  const filteredRows = applyRowsFilters(allRows, filters);
  const sortedRows = sortRows(filteredRows, sortBy, sortOrder);

  const start = (page - 1) * limit;
  const paginatedRows = sortedRows.slice(start, start + limit);

  return res.json({
    rows: paginatedRows,
    total: sortedRows.length,
    page,
    limit,
    summary: buildSummary(filteredRows),
  });
});

export const getCivilianColumnUniqueValues = catchAsync(async (req, res) => {
  const { column } = req.params;
  const search = String(req.query.search || "").trim().toLowerCase();
  const limit = Math.min(Math.max(Number(req.query.limit) || 500, 1), 5000);

  if (!ALLOWED_COLUMNS.includes(column)) {
    return res.status(400).json({ message: "Invalid column" });
  }

  const cacheKey = `${column}:${search}:${limit}`;
  const cached = uniqueValuesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({ values: cached.values, cached: true });
  }

  const rows = await buildCivilianRows();
  const values = Array.from(
    new Set(
      rows
        .map((row) => row?.[column])
        .filter((value) => value !== null && value !== undefined)
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  )
    .filter((value) => (search ? value.toLowerCase().includes(search) : true))
    .sort((a, b) => a.localeCompare(b, "ar", { numeric: true, sensitivity: "base" }))
    .slice(0, limit);

  uniqueValuesCache.set(cacheKey, {
    values,
    expiresAt: Date.now() + UNIQUE_VALUES_CACHE_TTL_MS,
  });

  return res.json({ values, cached: false });
});
