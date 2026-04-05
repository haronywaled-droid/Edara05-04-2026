import express from "express";
import {
    getAuthorizations,
    getOngoingAuthorizations,
    getAuthorizationFilterOptions,
    getAuthorization,
    createAuthorization,
    updateAuthorization,
    deleteAuthorization,
    disburseFromAuthorization,
    exportAuthorizationsToExcel,
} from "../controllers/authorization.controller.js";
import { protect } from "../../../middleware/auth.middleware.js";
import { restrictTo } from "../../../middleware/auth.middleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Get ongoing authorizations (for materials forms dropdown)
router.get("/ongoing", getOngoingAuthorizations);
router.get("/filter/:field", restrictTo("authorizations:read"), getAuthorizationFilterOptions);
router.post("/export", restrictTo("authorizations:read"), exportAuthorizationsToExcel);

// CRUD
router.route("/").get(restrictTo("authorizations:read"), getAuthorizations).post(createAuthorization);

router
    .route("/:id")
    .get(getAuthorization)
    .put(updateAuthorization)
    .delete(deleteAuthorization);

// Disbursement validation endpoint
router.post("/disburse", disburseFromAuthorization);



export default router;
