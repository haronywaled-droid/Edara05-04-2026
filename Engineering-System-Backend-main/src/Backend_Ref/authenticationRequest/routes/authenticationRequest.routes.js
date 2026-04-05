import express from "express";
import {
  createAuthenticationRequest,
  getAllAuthenticationRequests,
  getAuthenticationRequest,
  updateAuthenticationRequest,
  deleteAuthenticationRequest,
  hardDeleteAuthenticationRequest,
  registerRequest,
  sendToBrigade,
  acceptRequest,
  updateAuthenticationRequestUnits,
  exportToExcel,
  getFilterOptions,
  getProjectsOptions,
} from "../controllers/authenticationRequest.controller.js";
import { upload } from "../../../middleware/upload.js";
import { restrictTo, unitFilter, resolveUnit } from "../../../middleware/auth.middleware.js";
import AuthenticationRequest from "../models/authenticationRequest.model.js";

const router = express.Router();

// File upload configuration
const cpUpload = upload.fields([
  { name: "requestImage", maxCount: 1 },
  { name: "requestDocuments", maxCount: 10 },
]);

// ----------------------------------------------------------------------
// Base routes
// ----------------------------------------------------------------------
// ----------------------------------------------------------------------
// Step progression (must come after specific routes like /units)
// ----------------------------------------------------------------------
import { resolveAuthenticationStepPermission } from "../middlewares/resolveAuthenticationStepPermission.middleware.js";
import { updateStepAuthenticationRequest } from "../controllers/authenticationRequest.controller.js";

router.patch(
  "/:id/:stepName",
  upload.fields([{ name: "requestAttachment", maxCount: 1 }]), // optional file
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  resolveAuthenticationStepPermission,
  restrictTo((req) => req.requiredPermission),
  updateStepAuthenticationRequest
);
router.post(
  "/",
  cpUpload,
  resolveUnit({
    from: { location: "body", field: "organizationalUnit" },
    chain: [{ isUnit: true }],
  }),
  restrictTo("authenticationRequest:create"),
  createAuthenticationRequest
);

router.get(
  "/",
  restrictTo("authenticationRequest:read"),
  unitFilter("authenticationRequest:read"),
  getAllAuthenticationRequests
);

router.get("/options/projects", getProjectsOptions); // lightweight project list

router.post(
  "/export",
  restrictTo("authenticationRequest:export"),
  unitFilter("authenticationRequest:export"),
  exportToExcel
);

// ----------------------------------------------------------------------
// Filter options (unique values for dropdowns)
// ----------------------------------------------------------------------
router.get(
  "/filter/:field",
  restrictTo("authenticationRequest:read"),
  getFilterOptions
);

// ----------------------------------------------------------------------
// Status progression (must come before /:id)
// ----------------------------------------------------------------------
router.patch(
  "/:id/register",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:update:status"),
  registerRequest
);

router.patch(
  "/:id/send-to-brigade",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:update:status"),
  sendToBrigade
);

router.patch(
  "/:id/accept",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:update:status"),
  acceptRequest
);

// ----------------------------------------------------------------------
// Unit management (mainUnit / subUnit)
// ----------------------------------------------------------------------
router.patch(
  "/:id/units",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:update"),
  updateAuthenticationRequestUnits
);

// ----------------------------------------------------------------------
// Single resource routes (must be last)
// ----------------------------------------------------------------------
router.get(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:read"),
  getAuthenticationRequest
);

router.patch(
  "/:id",
  cpUpload,
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:update"),
  updateAuthenticationRequest
);

router.delete(
  "/hard/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:delete"),
  hardDeleteAuthenticationRequest
);

router.delete(
  "/:id",
  resolveUnit({
    from: { location: "params", field: "id" },
    chain: [
      { model: AuthenticationRequest },
      { ref: "organizationalUnit", isUnit: true },
    ],
  }),
  restrictTo("authenticationRequest:delete"),
  deleteAuthenticationRequest
);

export default router;