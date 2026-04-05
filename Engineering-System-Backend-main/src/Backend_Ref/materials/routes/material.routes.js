import express from "express";
import {
    getMaterialTransactions,
    getMaterialTransactionDashboard,
    createMaterialTransaction,
    getMaterialTransaction,
    updateMaterialTransaction,
    deleteMaterialTransaction,
    getMaterials,
    createMaterial,
    getMaterial,
    updateMaterial,
    allocateToContracts,
    autoAllocateByContractProportion,
    autoAllocateByRemainingAmounts,
    getMaterialsByContract
} from "../controllers/material.controller.js";
import { protect } from "../../../middleware/auth.middleware.js";
import { upload } from "../../../middleware/upload.js";
import materialTypeRoutes from "./materialType.routes.js";

const router = express.Router();

// Master materials routes (for dropdowns)
router.get("/master", getMaterials);
router.post("/master", createMaterial);
router.get("/master/:id", getMaterial);
router.put("/master/:id", updateMaterial);

// Material types routes - must come before wildcard routes
router.use("/types", materialTypeRoutes);

// Transaction routes - temporarily public for testing
router.get("/", getMaterialTransactions);
router.post("/", upload.any(), createMaterialTransaction);
router.get("/read/:id", getMaterialTransaction);
router.get("/:id", getMaterialTransaction);
router.get("/read/:id", getMaterialTransactionDashboard);
router.get("/:id", getMaterialTransactionDashboard);
router.put("/update/:id", upload.any(), updateMaterialTransaction);
router.put("/:id", upload.any(), updateMaterialTransaction);
router.delete("/:id", deleteMaterialTransaction);

// Special allocation routes
router.post("/allocate-to-contracts", protect, allocateToContracts);
router.post("/auto-allocate/proportion", protect, autoAllocateByContractProportion);
router.post("/auto-allocate/remaining-amounts", protect, autoAllocateByRemainingAmounts);

router.get('/by-contract/:contractId', getMaterialsByContract);
export default router;
