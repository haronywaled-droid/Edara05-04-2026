import express from "express";

import { uploadWithPdfFilter } from "../../../middleware/upload.js";
import {
    createExtractAdvance,
    getExtractAdvances,
    getSpecificExtractAdvance,
    updateExtractAdvance,
    deleteExtractAdvance,
    updateExtractAdvanceStatus,
    exportExtractAdvancesToExcel
} from "../controllers/extractAdvance.controller.js";
import { resolveUnit, restrictTo, unitFilter } from "../../../middleware/auth.middleware.js";
import extractAdvanceModel from "../models/extractAdvance.model.js";
import { resolveExtractAdvanceStepPermission } from "../middlewares/resolveExtractAdvanceStepPermission.middleware.js";

const router = express.Router();

/**
 * File upload configuration for extract advances
 * PDF validation is applied to all document uploads
 */
const createUpload = uploadWithPdfFilter.fields([
    { name: "extractDocument", maxCount: 1 },
    { name: "materialsCertificate", maxCount: 1 },
    { name: "initialReceiptCommitteeRequest", maxCount: 1 },
    { name: "advanceDocument", maxCount: 1 },
    { name: "executionCertificate", maxCount: 1 },
]);

const stepUpload = uploadWithPdfFilter.fields([
    { name: "attachment", maxCount: 1 },
]);

router.post(
    "/",
    createUpload,
    resolveUnit({
        from: { location: "body", field: "organizationalUnit" },
        chain: [
            { isUnit: true }
        ]
    }),
    restrictTo("extractAdvances:create"),
    createExtractAdvance
);

router.get("/", restrictTo("extractAdvances:read"), unitFilter("extractAdvances:read"), getExtractAdvances);
router.post("/export", restrictTo("extractAdvances:read"), unitFilter("extractAdvances:read"), exportExtractAdvancesToExcel);

router.patch(
    "/:id/:stepName",
    stepUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: extractAdvanceModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    resolveExtractAdvanceStepPermission,
    restrictTo((req) => req.requiredPermission),
    updateExtractAdvanceStatus
);

router.get(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: extractAdvanceModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("extractAdvances:read"),
    getSpecificExtractAdvance
);

router.put(
    "/:id",
    createUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: extractAdvanceModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("extractAdvances:update"),
    updateExtractAdvance
);

router.delete(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: extractAdvanceModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("extractAdvances:delete"),
    deleteExtractAdvance
);

export default router;
