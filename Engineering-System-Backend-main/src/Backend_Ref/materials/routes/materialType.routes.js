import express from "express";
import { getMaterialTypes, createMaterialType, getMaterialType, updateMaterialType, deleteMaterialType } from "../controllers/materialType.controller.js";
import { restrictTo } from "../../../middleware/auth.middleware.js";

const router = express.Router();

// Get all material types
router.get("/", restrictTo("materials:read"), getMaterialTypes);

// Create new material type
router.post("/", restrictTo("materials:create"), createMaterialType);

// Get single material type
router.get("/:id", restrictTo("materials:read"), getMaterialType);

// Update material type
router.put("/:id", restrictTo("materials:update"), updateMaterialType);

// Delete material type
router.delete("/:id", restrictTo("materials:delete"), deleteMaterialType);

export default router;