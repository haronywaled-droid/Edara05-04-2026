// src/modules/User/routes/user.routes.js

import express from "express";
import { protect, unitFilter, restrictTo } from "../../../middleware/auth.middleware.js";
import {
    login,
    createUser,
    getUser,
    getUsers,
    exportUsersToExcel,
    updateUser,
    updateUserPermissions,
    getPermissionAuditLogs,
    hardDeleteUser,
    deleteUser,
    getFilterOptions
} from "../controllers/user.controller.js";

const router = express.Router();

// Login route - NO authentication required
router.post("/login", login);

// Create user
router.post("/", protect, restrictTo(["users:create"]), createUser);

// Export to Excel
router.post("/export", protect, restrictTo(["users:export"]), unitFilter("users:read"), exportUsersToExcel);

// Get users with filter
router.get("/", protect, restrictTo(["users:read"]), unitFilter("users:read"), getUsers);
router.get("/filter/:field", protect, restrictTo(["users:read"]), getFilterOptions);
router.get("/:id", protect, restrictTo(["users:read"]), getUser);

// Update user data
router.patch("/:id", protect, restrictTo(["users:update"]), updateUser);

// Route for updating permissions only
router.patch(
    "/:id/permissions",
    protect,
    restrictTo(["users:update:updatePermissions"]),
    updateUserPermissions
);

// Get permission audit logs
router.get(
    "/audit/permissions/:userId?",
    protect,
    restrictTo(["users:read"]),
    getPermissionAuditLogs
);

// Delete routes
router.delete("/:id", protect, restrictTo(["users:delete"]), deleteUser);
router.delete("/hard/:id", protect, restrictTo(["users:delete"]), hardDeleteUser);

export default router;