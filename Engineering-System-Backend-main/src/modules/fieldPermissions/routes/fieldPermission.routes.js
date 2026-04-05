// src/modules/fieldPermissions/routes/fieldPermission.routes.js

import express from "express";
import { protect, restrictTo } from "../../../middleware/auth.middleware.js";
import {
    getAllFieldPermissions,
    getGroupedFieldPermissions,
    getResources,
    getResourcePermissions,
    getFieldPermissions,
    updateFieldPermission,
    bulkUpdateFieldPermissions,
    bulkUpdateRolePermissions,
    getMyFieldPermissions,
    resetFieldPermissions,
    deleteFieldPermission,
} from "../controllers/fieldPermission.controller.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Public routes (any authenticated user can access)
router.get("/my-permissions", getMyFieldPermissions);

// Admin-only routes (require specific permissions)
// Get all resources and fields (for UI building)
router.get("/resources", restrictTo(["users:read"]), getResources);

// Get field permissions
router.get("/", restrictTo(["users:read"]), getAllFieldPermissions);
router.get("/grouped", restrictTo(["users:read"]), getGroupedFieldPermissions);
router.get("/resource/:resourceName", restrictTo(["users:read"]), getResourcePermissions);
router.get("/field/:resourceName/:fieldName", restrictTo(["users:read"]), getFieldPermissions);

// Update field permissions
router.patch("/:id", restrictTo(["users:update:updatePermissions"]), updateFieldPermission);
router.patch("/bulk/update", restrictTo(["users:update:updatePermissions"]), bulkUpdateFieldPermissions);
router.patch("/bulk/role/:role", restrictTo(["users:update:updatePermissions"]), bulkUpdateRolePermissions);

// Reset permissions
router.post("/reset", restrictTo(["users:update:updatePermissions"]), resetFieldPermissions);

// Delete permission (for testing/cleanup)
router.delete("/:id", restrictTo(["users:delete"]), deleteFieldPermission);

export default router;