import express from "express";
import { createContractPermission, createEstimatedCost, createFinancialAllocation, createProject, createWithdrawalPermission, deleteProject, exportProjectsToExcel, getAllProjects, getProjectsForSelect, getProjectsForSelectTest, getSpecificProject, updateAerialPhotographyFile, updateContractPermission, updateEstimatedCost, updateEstimatedCostFile, updateFinancialAllocation, updateNetworkBudgetFile, updatePresentationFile, updateProject, updateProjectDelivery, updateProjectSourceLinks, updateSecurityApprovalFile, updateSiteHandoverFile, updateWithdrawalPermission } from "../controllers/project.controller.js";
import { getProjectDashboard } from "../controllers/projectDashboard.controller.js";
import { getCivilianColumnUniqueValues, getCivilianProjectsTable } from "../controllers/civilianTable.controller.js";
import { resolveUnit, restrictTo, unitFilter } from "../../../middleware/auth.middleware.js";
import { upload } from "../../../middleware/upload.js";
import { model } from "mongoose";
import ProjectModel from "../models/Project.model.js";
import rateLimit from "express-rate-limit";

const cpUpload = upload.fields([
    { name: "networkBudgetFile", maxCount: 1 },
    { name: "siteHandoverFile", maxCount: 1 },
    { name: "estimatedCost.file", maxCount: 1 },
    { name: "securityApprovalFile", maxCount: 1 },
]);
const contractPermissionUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const withdrawalPermissionUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const financialAllocationUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const estimatedCostUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const presentationFileUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const aerialPhotographyFileUpload = upload.fields([
    { name: "file", maxCount: 1 },
]);
const deliveryUpload = upload.fields([
    { name: "initialDelivery.file", maxCount: 1 },
    { name: "finalDelivery.file", maxCount: 1 },
]);

const router = express.Router();
const civilianUniqueValueRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res.set("Retry-After", "2");
        res.status(429).json({ message: "Too many requests, please retry shortly." });
    }
});
// اضافة مشروع
router.post(
    "/",
    cpUpload,
    resolveUnit({
        from: { location: "body", field: "organizationalUnit" },
        chain: [
            { isUnit: true } // ✅ الـ ID نفسه هو Unit
        ]
    }),
    restrictTo("projects:create:project"),
    createProject
);
// عرض كل المشاريع
router.get("/", restrictTo("projects:read"), unitFilter("projects:read"), getAllProjects);
router.get("/civilian", restrictTo("projects:read"), unitFilter("projects:read"), getCivilianProjectsTable);
router.get(
    "/civilian/filters/:column/unique-values",
    restrictTo("projects:read"),
    unitFilter("projects:read"),
    civilianUniqueValueRateLimiter,
    getCivilianColumnUniqueValues
);
router.get("/options", restrictTo("projects:read"), unitFilter("projects:read"), getProjectsForSelect);
router.get("/options-test", restrictTo("projects:read"), getProjectsForSelectTest);
router.post("/export", restrictTo("projects:read"), unitFilter("projects:read"), exportProjectsToExcel);

// عرض لوحة معلومات المشروع (يجب أن يكون قبل /:id)
router.get(
    "/:id/dashboard",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:read"),
    getProjectDashboard
);
// عرض مشروع محدد
router.get(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:read"),
    getSpecificProject
);
// تحديث مشروع
router.patch(
    "/:id",
    cpUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:project"),
    updateProject
);
router.delete(
    "/:id",
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:project"),
    deleteProject
);
// تحديث بيانات التسليم
router.patch(
    "/:projectId/delivery",
    deliveryUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:project"),
    updateProjectDelivery
);
// تحديث الربط على المصادر
router.patch(
    "/:projectId/source-links",
    upload.any(),
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:project"),
    updateProjectSourceLinks
);
// اضافة صلاحيات تعاقد
router.post(
    "/:id/contract-permissions",
    contractPermissionUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:create:contractPermission"),
    createContractPermission
);
// تحديث صلاحيات تعاقد
router.patch(
    "/:projectId/contract-permissions/:permissionId",
    contractPermissionUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:contractPermission"),
    updateContractPermission
);
// اضافة صلاحيات صرف
router.post(
    "/:id/withdrawal-permissions",
    withdrawalPermissionUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:create:withdrawalPermission"),
    createWithdrawalPermission
);
// تحديث صلاحيات صرف
router.patch(
    "/:projectId/withdrawal-permissions/:withdrawalId",
    withdrawalPermissionUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:withdrawalPermission"),
    updateWithdrawalPermission
);
// اضافة تخصص مالي
router.post(
    "/:id/financial-allocations",
    financialAllocationUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:create:financialAllocation"),
    createFinancialAllocation
);
// تحديث تخصص مالي
router.patch(
    "/:projectId/financial-allocations/:financialAllocationId",
    financialAllocationUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:financialAllocation"),
    updateFinancialAllocation
);
// اضافة تكلفة تقديرية
router.post(
    "/:id/estimated-costs",
    estimatedCostUpload,
    resolveUnit({
        from: { location: "params", field: "id" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:create:estimatedCost"),
    createEstimatedCost
);
// تحديث تكلفة تقديرية
router.patch(
    "/:projectId/estimated-costs/:estimatedCostId",
    estimatedCostUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:estimatedCost"),
    updateEstimatedCost
);
// ملف العرض
router.patch(
    "/:projectId/presentation-file",
    presentationFileUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:presentationFile"),
    updatePresentationFile
);
// ملف التصوير 
router.patch(
    "/:projectId/aerial-photography-file",
    aerialPhotographyFileUpload,
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },                 // start
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:aerialPhotographyFile"),
    updateAerialPhotographyFile
);

// ملف الميزانية الشبكية
router.patch(
    "/:projectId/network-budget-file",
    upload.fields([{ name: "file", maxCount: 1 }]),
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:networkBudgetFile"),
    updateNetworkBudgetFile
);

// ملف استلام الموقع
router.patch(
    "/:projectId/site-handover-file",
    upload.fields([{ name: "file", maxCount: 1 }]),
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:siteHandoverFile"),
    updateSiteHandoverFile
);

// ملف تصديق الامانة
router.patch(
    "/:projectId/security-approval-file",
    upload.fields([{ name: "file", maxCount: 1 }]),
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:securityApprovalFile"),
    updateSecurityApprovalFile
);

// ملف التكلفة التقديرية
router.patch(
    "/:projectId/estimated-cost-file",
    upload.fields([{ name: "file", maxCount: 1 }]),
    resolveUnit({
        from: { location: "params", field: "projectId" },
        chain: [
            { model: ProjectModel },
            { ref: "organizationalUnit", isUnit: true }
        ]
    }),
    restrictTo("projects:update:estimatedCostFile"),
    updateEstimatedCostFile
);






export default router;
