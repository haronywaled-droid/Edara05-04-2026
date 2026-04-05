import projectModel from "../project/models/Project.model.js";

export const TABLE_FILTER_CONFIG = {
  model: projectModel,
  searchableColumns: ["name", "code", "location", "contractingParty", "status"],
  projection: {
    name: 1,
    code: 1,
    location: 1,
    contractingParty: 1,
    status: 1,
    createdAt: 1,
  },
  defaultSort: { createdAt: -1 },
  baseQuery: { isDeleted: false },
};
