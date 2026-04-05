// src/modules/billOfQuantities/routes/billOfQuantities.routes.js

import express from "express";
import {
    createBillOfQuantities,
    getAllBillOfQuantities,
    getBillOfQuantitiesById,
    updateBillOfQuantities,
    deleteBillOfQuantities,
} from "../controllers/billOfQuantities.controller.js";
import { protect, restrictTo } from "../../../middleware/auth.middleware.js";
import { validateBillOfQuantities, validate } from "../validators/billOfQuantities.validator.js";

const router = express.Router();

// Create Bill of Quantities
router.post(
    "/",
    protect,
    restrictTo(["admin", "super_admin"]),
    validateBillOfQuantities(),
    validate,
    createBillOfQuantities
);

// Get all Bill of Quantities
router.get("/", protect, getAllBillOfQuantities);

// Get single Bill of Quantities by ID
router.get("/:id", protect, getBillOfQuantitiesById);

// Update Bill of Quantities
router.put(
    "/:id",
    protect,
    restrictTo(["admin", "super_admin"]),
    validateBillOfQuantities(),
    validate,
    updateBillOfQuantities
);

// Delete Bill of Quantities
router.delete(
    "/:id",
    protect,
    restrictTo(["admin", "super_admin"]),
    deleteBillOfQuantities
);

export default router;