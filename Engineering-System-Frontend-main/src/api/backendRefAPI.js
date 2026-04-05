import api from "./axiosInstance";

const buildCrud = (base) => ({
  getAll: async (params = {}) => (await api.get(base, { params })).data,
  getById: async (id) => (await api.get(`${base}/${id}`)).data,
  create: async (payload) => (await api.post(base, payload)).data,
  update: async ({ id, ...payload }) => (await api.patch(`${base}/${id}`, payload)).data,
  remove: async (id) => (await api.delete(`${base}/${id}`)).data,
});

export const backendRefAuthenticationRequestsAPI = buildCrud("/backend-ref/authentication-requests");
export const backendRefAuthorizationsAPI = buildCrud("/backend-ref/authorizations");
export const backendRefBillOfQuantitiesAPI = buildCrud("/backend-ref/bill-of-quantities");
export const backendRefBulkImportAPI = {
  upload: async (formData) => (await api.post("/backend-ref/bulk-import", formData)).data,
};
export const backendRefCashFlowsAPI = buildCrud("/backend-ref/cash-flows");
export const backendRefCommitteesAPI = buildCrud("/backend-ref/committees");
export const backendRefCompaniesAPI = buildCrud("/backend-ref/companies");
export const backendRefContractsAPI = buildCrud("/backend-ref/contracts");
export const backendRefExtractAdvancesAPI = buildCrud("/backend-ref/extract-advances");
export const backendRefIncomingLettersAPI = buildCrud("/backend-ref/incoming-letters");
export const backendRefOutgoingLettersAPI = buildCrud("/backend-ref/outgoing-letters");
export const backendRefOwnerEntitiesAPI = buildCrud("/backend-ref/owner-entities");
export const backendRefPaymentOrdersAPI = buildCrud("/backend-ref/payment-orders");
export const backendRefPlanningBudgetsAPI = buildCrud("/backend-ref/planning-budgets");
export const backendRefProcurementsAPI = buildCrud("/backend-ref/procurements");
export const backendRefProjectsAPI = buildCrud("/backend-ref/projects");
export const backendRefProjectFinancialTransfersAPI = buildCrud("/backend-ref/project-financial-transfers");
export const backendRefProtocolsAPI = buildCrud("/backend-ref/protocols");
