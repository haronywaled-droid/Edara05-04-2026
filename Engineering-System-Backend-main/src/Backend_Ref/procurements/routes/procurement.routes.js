import express from "express";
import mongoose from "mongoose";
import { upload } from "../../../middleware/upload.js";
import {
  getProcurements,
  createProcurement,
  getProcurement,
  updateProcurement,
  deleteProcurement,
  updateProcurementStatus,
  exportProcurementsToExcel,
  getProcurementOptions,
  createVariationOrder,
  getProcurementDashboard // imported from same controller
} from "../controllers/procurement.controller.js";
import { resolveUnit, restrictTo, unitFilter } from "../../../middleware/auth.middleware.js";
import procurementModel from "../models/procurement.model.js";
import { resolveProcurementStepPermission } from "../middlewares/resolveProcurementStepPermission.middleware.js";

const router = express.Router();

// ==========================================
// File upload configurations
// ==========================================
const procurementUpload = upload.fields([
  { name: "quantityApprovalFile", maxCount: 1 },
  { name: "procurementRequestPdf", maxCount: 1 },
  { name: "procurementRequestExcel", maxCount: 1 }
]);

const stepUpload = upload.fields([{ name: "attachment", maxCount: 1 }]);

// ==========================================
// BASE ROUTES (no :id parameter)
// ==========================================

// Create procurement with file uploads
router.post(
  "/",
  procurementUpload,
  resolveUnit({
    from: { location: "body", field: "organizationalUnit" },
    chain: [{ isUnit: true }]
  }),
  restrictTo("procurement:create"),
  createProcurement
);

// Get all procurements (paginated, filtered, searchable)
router.get(
  "/",
  restrictTo("procurement:read"),
  unitFilter("procurement:read"),
  getProcurements
);

// Export procurements to Excel (POST because of complex filters)
router.post(
  "/export",
  restrictTo("procurement:read"),
  unitFilter("procurement:read"),
  exportProcurementsToExcel
);

// Get procurement options for dropdown selects
router.get(
  "/options",
  restrictTo("procurement:read"),
  unitFilter("procurement:read"),
  getProcurementOptions
);



// ==========================================
// TEMPORARY ROUTE: Drop index (remove after use)
// ==========================================
router.post('/drop-approvalcode-index', async (req, res) => {
  try {
    const collection = mongoose.connection.collection('procurements');
    await collection.dropIndex('approvalCode_1');
    res.json({ success: true, message: 'Index approvalCode_1 dropped successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// SUB-ROUTES with :id parameter (must be before /:id wildcard)
// ==========================================

// Create a variation order for a specific procurement
router.post(
  "/:id/variation",
  restrictTo("procurement:update"),
  createVariationOrder
);

// Get dashboard data for a specific procurement
router.get(
  "/:id/dashboard",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: procurementModel }, { ref: "organizationalUnit", isUnit: true }]
  }),
  restrictTo("procurement:read"),
  getProcurementDashboard
);

// Update procurement status (next/prev step) – optional file upload
router.patch(
  "/:id/:stepName",
  stepUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: procurementModel }, { ref: "organizationalUnit", isUnit: true }]
  }),
  resolveProcurementStepPermission,
  restrictTo((req) => req.requiredPermission),
  updateProcurementStatus
);

// ==========================================
// SINGLE RESOURCE ROUTES (must be last)
// ==========================================

// Get a single procurement by ID
router.get(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: procurementModel }, { ref: "organizationalUnit", isUnit: true }]
  }),
  restrictTo("procurement:read"),
  getProcurement
);

// Update a procurement (full update with files)
router.patch(
  "/:id",
  procurementUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: procurementModel }, { ref: "organizationalUnit", isUnit: true }]
  }),
  restrictTo("procurement:update"),
  updateProcurement
);

// Soft delete a procurement
router.delete(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [{ model: procurementModel }, { ref: "organizationalUnit", isUnit: true }]
  }),
  restrictTo("procurement:delete"),
  deleteProcurement
);

export default router;