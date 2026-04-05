import express from "express";

import { upload } from "../../../middleware/upload.js";
import { createBillOfQuantitie, getAllBillOfQuantitie, getSpecificBillOfQuantitie, updateStepOfBillOfQuantitie, confirmBillOfQuantitie, updateBillOfQuantitie, addConsultantValue, addManagementValue, addNumbers, getBillOfQuantitiesOptions, exportBillOfQuantitiesToExcel, deleteBillOfQuantitie } from "../controllers/billOfQuantitie.controller.js";
import { getBOQDashboard } from "../controllers/boqDashboard.controller.js";
import { resolveUnit, restrictTo, unitFilter } from "../../../middleware/auth.middleware.js";
import billOfQuantitieModel from "../models/billOfQuantitie.model.js";
import { resolveBoqStepPermission } from "../middlewares/resolveBoqStepPermission.middleware.js";
import { addUnits } from "../controllers/billOfQuantitie.controller.js"; // Add this import at the top

const router = express.Router();

const createUpload = upload.fields([
    { name: "boqExcel", maxCount: 1 },
    { name: "boqPdf", maxCount: 1 },
    { name: "priceAnalysisPdf", maxCount: 1 },
    { name: "approvedDrawingsPdf", maxCount: 1 },
    { name: "approvedDrawingsDwg", maxCount: 1 },
    { name: "consultantApprovalPdf", maxCount: 1 },
    { name: "companyProfilePdf", maxCount: 1 },
]);

const stepUpload = upload.fields([
    { name: "boqPdf", maxCount: 1 },
]);

const confirmUpload = upload.fields([
    { name: "confirmationFile", maxCount: 1 },
]);

const consultantValueUpload = upload.fields([
    { name: "consultantValueFile", maxCount: 1 },
]);

const managementValueUpload = upload.fields([
    { name: "managementValueFile", maxCount: 1 },
]);

// ==========================================
// BASE ROUTES
// ==========================================

router.post(
    "/",
    createUpload,
    resolveUnit({
        from: { location: "body", field: "organizationalUnit" },
        chain: [
            { isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:create"),
    createBillOfQuantitie
);

router.get(
    "/",
    restrictTo("billOfQuantitie:read"),
    unitFilter("billOfQuantitie:read"),
    getAllBillOfQuantitie
);

router.post(
    "/export",
    restrictTo("billOfQuantitie:read"),
    unitFilter("billOfQuantitie:read"),
    exportBillOfQuantitiesToExcel
);

// Get bill of quantities options for selection dropdown
router.get(
    "/selection",
    restrictTo("billOfQuantitie:read"),
    unitFilter("billOfQuantitie:read"),
    getBillOfQuantitiesOptions
);

// ==========================================
// SPECIFIC NAMED SUB-ROUTES (must be before /:id/:stepName wildcard)
// ==========================================

router.get(
    "/:id/dashboard",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:read"),
    getBOQDashboard
);
router.patch(
    "/:id/units",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    addUnits 
);
router.post(
    "/:id/confirm",
    confirmUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    confirmBillOfQuantitie
);

// Add consultant value and file to BOQ
router.patch(
    "/:id/consultant-value",
    consultantValueUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    addConsultantValue
);

// Add management value and file to BOQ
router.patch(
    "/:id/management-value",
    managementValueUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    addManagementValue
);

// Add numbers to BOQ
router.patch(
    "/:id/numbers",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    addNumbers
);

// ==========================================
// WILDCARD SUB-ROUTES (must be AFTER specific named routes above)
// ==========================================

router.patch(
    "/:id/:stepName",
    stepUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    resolveBoqStepPermission,
    restrictTo((req) => req.requiredPermission),
    updateStepOfBillOfQuantitie
);

// ==========================================
// SINGLE RESOURCE ROUTES (must be last)
// ==========================================

router.get(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:read"),
    getSpecificBillOfQuantitie
);

router.patch(
    "/:id",
    createUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    updateBillOfQuantitie
);

router.delete(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: billOfQuantitieModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("billOfQuantitie:update:billOfQuantitie"),
    deleteBillOfQuantitie
);

export default router;
