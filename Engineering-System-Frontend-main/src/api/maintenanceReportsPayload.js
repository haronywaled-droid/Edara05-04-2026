const isPlainObject = (value) => Object.prototype.toString.call(value) === "[object Object]";

const normalizeFilterValue = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  return "";
};

const parseFilterInput = (filters) => {
  if (!filters) return {};

  if (typeof filters === "string") {
    try {
      const parsed = JSON.parse(filters);
      return isPlainObject(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  return isPlainObject(filters) ? filters : {};
};

const sanitizeFilters = (filters) => {
  const parsedFilters = parseFilterInput(filters);

  return Object.entries(parsedFilters).reduce((acc, [key, value]) => {
    const normalized = normalizeFilterValue(value).trim();
    if (normalized) acc[key] = normalized;
    return acc;
  }, {});
};

export const serializeMaintenanceReportFilters = (filters) => JSON.stringify(sanitizeFilters(filters));

export const buildMaintenanceReportsListParams = ({
  page = 1,
  limit = 10,
  search = "",
  projectNumber = "",
  filters = {},
} = {}) => ({
  page,
  limit,
  search,
  projectNumber,
  filters: serializeMaintenanceReportFilters(filters),
});

export const buildMaintenanceReportsExportPayload = ({ search = "", filters = {} } = {}) => ({
  search,
  filters: serializeMaintenanceReportFilters(filters),
});
