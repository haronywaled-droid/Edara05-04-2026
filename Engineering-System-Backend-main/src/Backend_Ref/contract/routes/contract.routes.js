import express from "express";

import { uploadWithConsultantFilter } from "../../../middleware/upload.js";
import {
  createContract,
  getContracts,
  getSpecificContract,
  updateContract,
  deleteContract,
  getContractsForSelection,
  getNextBatchNumber,
  createVariationOrder,
  getContractStatistics,
  getLatestContracts,
  getContractsByCompanies,
  getProportionalAllocations,
  getContractByProjectAndCompany,
  addMaterialToContract,
  exportContractsToExcel,
  updateContractUnits,
  approveVariationMemo,
  updateContractStatus,
} from "../controllers/contract.controller.js";

import { resolveUnit, restrictTo, unitFilter } from "../../../middleware/auth.middleware.js";
import contractModel from "../models/contract.model.js";
import { getContractDashboard } from "../controllers/contractDashboard.controller.js";
import { upload } from "../../../middleware/upload.js";
import { resolveContractStepPermission } from "../middlewares/resolveContractStepPermission.middleware.js";
const router = express.Router();

/**
 * File upload configuration for contracts
 * Consultant files allow PDF/DOC/DOCX, others are PDF only
 */
const createUpload = uploadWithConsultantFilter.fields([
  { name: "contractDocument", maxCount: 1 },
  { name: "securityApproval", maxCount: 1 },
  { name: "boqReference", maxCount: 1 },
  { name: "consultantPdf", maxCount: 1 },
]);

const memoApprovalUpload = upload.fields([{ name: "approvalFile", maxCount: 1 }]);
const stepUpload = upload.fields([{ name: "attachment", maxCount: 1 }]);

// ==================== CREATE ====================
router.post(
  "/",
  createUpload,
  resolveUnit({
    from: { location: "body", field: "organizationalUnit" },
    chain: [{ isUnit: true }],
  }),
  restrictTo("contracts:create"),
  createContract
);

// ==================== READ (lists) ====================
router.get("/", restrictTo("contracts:read"), unitFilter("contracts:read"), getContracts);
router.get(
  "/statistics",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getContractStatistics
);
router.get(
  "/latest",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getLatestContracts
);
router.get(
  "/selection",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getContractsForSelection
);
router.get(
  "/by-companies",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getContractsByCompanies
);
router.post(
  "/proportional-allocations",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getProportionalAllocations
);
router.get(
  "/export",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  exportContractsToExcel
);
router.get(
  "/by-project-company",
  restrictTo("contracts:read"),
  unitFilter("contracts:read"),
  getContractByProjectAndCompany
);

// ==================== READ (single) ====================
router.get(
  "/:id/dashboard",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:read"),
  getContractDashboard
);
router.get(
  "/:id/next-batch",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:read"),
  getNextBatchNumber
);
router.get(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:read"),
  getSpecificContract
);

// ==================== UPDATE ====================
router.put(
  "/:id",
  createUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:update"),
  updateContract
);

router.patch(
  "/:id/units",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:update"),
  updateContractUnits
);

router.patch(
  "/:id/:stepName",
  stepUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  resolveContractStepPermission,
  restrictTo((req) => req.requiredPermission),
  updateContractStatus
);

router.post(
  "/:id/variation-order",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:update"),
  createVariationOrder
);

router.post(
  "/:id/memos/:memoId/approve",
  memoApprovalUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:update"),
  approveVariationMemo
);

router.post(
  "/:id/add-material",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:update"),
  addMaterialToContract
);

// ==================== DELETE ====================
router.delete(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: contractModel }, { ref: "organizationalUnit", isUnit: true }],
  }),
  restrictTo("contracts:delete"),
  deleteContract
);

export default router;
