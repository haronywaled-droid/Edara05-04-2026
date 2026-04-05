/**
 * Apply column filters to a MongoDB query object
 * @param {Object} query - The MongoDB query object to modify
 * @param {string} filtersJson - JSON stringified array of filter objects
 */

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const applyColumnFilters = (query, filtersJson) => {
  if (!filtersJson) return;
  
  let filters;
  try {
    filters = JSON.parse(filtersJson);
  } catch (error) {
    return;
  }
  
  if (!Array.isArray(filters)) return;

  for (const f of filters) {
    if (!f.id || f.value === undefined || f.value === null || f.value === "") continue;

    if (Array.isArray(f.value)) {
      const normalizedValues = f.value
        .filter((item) => item !== null && item !== undefined && String(item).trim() !== "")
        .map((item) => String(item));

      if (normalizedValues.length) {
        query[f.id] = { $in: normalizedValues };
      }
    } else if (typeof f.value === "string") {
      // Text or select filter - use case-insensitive regex
      query[f.id] = { $regex: escapeRegex(f.value), $options: "i" };
    } else if (typeof f.value === "object") {
      if (f.value.start || f.value.end) {
        // Date range filter
        query[f.id] = {};
        if (f.value.start) {
          query[f.id].$gte = new Date(f.value.start);
        }
        if (f.value.end) {
          query[f.id].$lte = new Date(f.value.end + "T23:59:59.999Z");
        }
      } else if (f.value.min !== undefined || f.value.max !== undefined) {
        // Number range filter
        query[f.id] = {};
        if (f.value.min !== undefined) {
          query[f.id].$gte = Number(f.value.min);
        }
        if (f.value.max !== undefined) {
          query[f.id].$lte = Number(f.value.max);
        }
      }
    }
  }
};
