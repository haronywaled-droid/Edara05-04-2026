import { TABLE_FILTER_CONFIG } from "./config.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalizeSearchRegex = (value) => new RegExp(escapeRegex(String(value).trim()), "i");
const normalizeQueryValues = (rawValue) => {
  const values = Array.isArray(rawValue) ? rawValue : [rawValue];
  return values
    .flatMap((item) => String(item).split(","))
    .map((item) => item.trim())
    .filter(Boolean);
};

export const getColumnSuggestions = async (req, res) => {
  const { columnName } = req.params;
  const { search = "", limit = DEFAULT_LIMIT } = req.query;

  if (!TABLE_FILTER_CONFIG.searchableColumns.includes(columnName)) {
    return res.status(400).json({ message: "Invalid column name" });
  }

  const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const matchQuery = { ...TABLE_FILTER_CONFIG.baseQuery };

  if (String(search).trim()) {
    matchQuery[columnName] = { $regex: normalizeSearchRegex(search) };
  }

  const suggestions = await TABLE_FILTER_CONFIG.model.distinct(columnName, matchQuery);

  const normalized = suggestions
    .filter((value) => value !== null && value !== undefined && String(value).trim() !== "")
    .map((value) => String(value))
    .sort((a, b) => a.localeCompare(b))
    .slice(0, safeLimit);

  return res.json(normalized);
};

export const getFilteredTableData = async (req, res) => {
  const query = { ...TABLE_FILTER_CONFIG.baseQuery };

  for (const column of TABLE_FILTER_CONFIG.searchableColumns) {
    const rawValue = req.query[column];
    if (!rawValue) continue;

    const normalizedValues = normalizeQueryValues(rawValue);

    if (normalizedValues.length > 0) {
      query[column] = { $in: normalizedValues };
    }
  }

  const rows = await TABLE_FILTER_CONFIG.model
    .find(query)
    .select(TABLE_FILTER_CONFIG.projection)
    .sort(TABLE_FILTER_CONFIG.defaultSort)
    .lean();

  return res.json({ rows, total: rows.length });
};
