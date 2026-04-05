/**
 * Typed adapter contract for `/guarantee-letters/reports` backend integration.
 *
 * Runtime behavior today must remain local-state only.
 * This adapter intentionally returns inert stub payloads.
 */

/**
 * @typedef {Object} GuaranteeReportFiltersRequest
 * @property {string} [projectCode]
 * @property {string} [companyCode]
 * @property {string} [employeeCode]
 * @property {string} [projectName]
 * @property {string} [companyName]
 * @property {boolean} [useDate]
 * @property {string} [fromDate] - ISO date (YYYY-MM-DD)
 * @property {string} [toDate] - ISO date (YYYY-MM-DD)
 */

/**
 * @typedef {Object} GuaranteeReportLookupItem
 * @property {string} code
 * @property {string} name
 */

/**
 * @typedef {Object} GuaranteeReportLookupResponse
 * @property {GuaranteeReportLookupItem[]} items
 */

/**
 * @typedef {Object} GenerateGuaranteeReportRequest
 * @property {string} reportTitle
 * @property {string} reportKey
 * @property {GuaranteeReportFiltersRequest} filters
 */

/**
 * @typedef {Object} GenerateGuaranteeReportResponse
 * @property {"local-state"|"backend"} source
 * @property {string} reportKey
 * @property {string} status
 * @property {string} [downloadUrl]
 */

/**
 * @typedef {Object} GuaranteeReportsService
 * @property {(filters: GuaranteeReportFiltersRequest) => Promise<GuaranteeReportLookupResponse>} searchProjects
 * @property {(filters: GuaranteeReportFiltersRequest) => Promise<GuaranteeReportLookupResponse>} searchCompanies
 * @property {(filters: GuaranteeReportFiltersRequest) => Promise<GuaranteeReportLookupResponse>} searchEmployees
 * @property {(request: GenerateGuaranteeReportRequest) => Promise<GenerateGuaranteeReportResponse>} generateReport
 */

/**
 * @returns {GuaranteeReportsService}
 */
export function createGuaranteeReportsServiceStub() {
  return {
    searchProjects: async () => ({ items: [] }),
    searchCompanies: async () => ({ items: [] }),
    searchEmployees: async () => ({ items: [] }),
    generateReport: async (request) => ({
      source: "local-state",
      reportKey: request?.reportKey || "",
      status: "stubbed-noop",
    }),
  };
}

// TODO(backend): Replace with real API adapter once report endpoints are finalized.
export const guaranteeReportsService = createGuaranteeReportsServiceStub();
