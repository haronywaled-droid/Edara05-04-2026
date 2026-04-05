const normalizeTextFilter = (value) =>
  typeof value === "string" ? value.trim() : "";

export const buildPublicationMemosQueryParams = (filters = {}) => {
  const params = { ...filters };
  const projectName = normalizeTextFilter(filters.projectName);
  const search = normalizeTextFilter(filters.search);

  if (projectName && !search) {
    params.search = projectName;
  }

  delete params.projectName;

  if (!normalizeTextFilter(params.search)) {
    delete params.search;
  }

  return params;
};
