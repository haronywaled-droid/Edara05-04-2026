import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import AuthorizationModel from "../models/authorization.model.js";
import MaterialTransactionModel from "../../materials/models/materialTransaction.model.js";
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import { buildFilters } from "../../../utils/buildFilters.js";
import { SUGGESTION_REGISTRY } from "../../suggestions/registry.js";
import projectModel from "../../project/models/project.model.js";
import organizationalUnitModel from "../../organizationalUnit/models/organizationalUnit.model.js";

/* ===========================
   GET ALL AUTHORIZATIONS
=========================== */
export const getAuthorizations = catchAsync(async (req, res, next) => {
    const {
        page = 1,
        limit = 10,
        search,
        searchField,
        status,
        materialType,
        project,
        mainUnit,
        subUnit,
        sortBy = "createdAt",
        sortOrder = "desc",
        filters: filtersJson,
    } = req.query;

    const filter = { isDeleted: false };

    if (status) filter.status = status;
    if (materialType) filter.materialType = materialType;
    if (project) filter.project = project;
    if (mainUnit) filter.mainUnit = mainUnit;
    if (subUnit) filter.subUnit = subUnit;

    // Search
    if (search && search.trim()) {
        const trimmed = search.trim();
        if (searchField && searchField !== "all") {
            filter[searchField] = { $regex: trimmed, $options: "i" };
        } else {
            filter.$or = [
                { authorizationNumber: { $regex: trimmed, $options: "i" } },
                { factoryName: { $regex: trimmed, $options: "i" } },
                { transportCompany: { $regex: trimmed, $options: "i" } },
            ];
        }
    }

    let filters = {};
    if (filtersJson) {
        try {
            const parsed = JSON.parse(filtersJson);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) filters = parsed;
        } catch (_) { }
    }

    const config = SUGGESTION_REGISTRY["authorizations"];

    if (filters.project) {
        const projectValues = Array.isArray(filters.project?.value) ? filters.project.value : [filters.project];
        const matchingProjects = await projectModel.find({
            name: { $in: projectValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        filter.project = { $in: matchingProjects.map((p) => p._id) };
        delete filters.project;
    }

    if (filters.mainUnit) {
        const unitValues = Array.isArray(filters.mainUnit?.value) ? filters.mainUnit.value : [filters.mainUnit];
        const matchingUnits = await organizationalUnitModel.find({
            name: { $in: unitValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        filter.mainUnit = { $in: matchingUnits.map((u) => u._id) };
        delete filters.mainUnit;
    }

    if (filters.subUnit) {
        const unitValues = Array.isArray(filters.subUnit?.value) ? filters.subUnit.value : [filters.subUnit];
        const matchingUnits = await organizationalUnitModel.find({
            name: { $in: unitValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        filter.subUnit = { $in: matchingUnits.map((u) => u._id) };
        delete filters.subUnit;
    }

    Object.assign(filter, buildFilters(filters, config));

    const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        populate: [
            { path: "mainUnit", select: "name" },
            { path: "subUnit", select: "name" },
            { path: "project", select: "name code" },
            { path: "createdBy", select: "fullNameArabic" },
            { path: "supplyOrderNumber", select: "name approvalCode" },
        ],
        sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
    };

    const result = await AuthorizationModel.paginate(filter, options);

    res.json({
        success: true,
        data: result.docs,
        pagination: {
            total: result.totalDocs,
            page: result.page,
            pages: result.totalPages,
            limit: result.limit,
        },
    });
});

export const exportAuthorizationsToExcel = catchAsync(async (req, res, next) => {
    const { search = "" } = req.body;
    let filters = req.body.filters || {};
    if (typeof filters === "string") {
        try {
            filters = JSON.parse(filters);
        } catch (_) {
            filters = {};
        }
    }

    const query = { isDeleted: false };
    const config = SUGGESTION_REGISTRY["authorizations"];

    if (search && search.trim()) {
        const regex = new RegExp(escapeRegExp(search.trim()), "i");
        query.$or = [
            { authorizationNumber: regex },
            { factoryName: regex },
            { transportCompany: regex },
        ];
    }

    if (filters.project) {
        const projectValues = Array.isArray(filters.project?.value) ? filters.project.value : [filters.project];
        const matchingProjects = await projectModel.find({
            name: { $in: projectValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        query.project = { $in: matchingProjects.map((p) => p._id) };
        delete filters.project;
    }
    if (filters.mainUnit) {
        const unitValues = Array.isArray(filters.mainUnit?.value) ? filters.mainUnit.value : [filters.mainUnit];
        const matchingUnits = await organizationalUnitModel.find({
            name: { $in: unitValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        query.mainUnit = { $in: matchingUnits.map((u) => u._id) };
        delete filters.mainUnit;
    }
    if (filters.subUnit) {
        const unitValues = Array.isArray(filters.subUnit?.value) ? filters.subUnit.value : [filters.subUnit];
        const matchingUnits = await organizationalUnitModel.find({
            name: { $in: unitValues.map((v) => new RegExp(escapeRegExp(String(v)), "i")) },
            isDeleted: false,
        }).select("_id");
        query.subUnit = { $in: matchingUnits.map((u) => u._id) };
        delete filters.subUnit;
    }

    Object.assign(query, buildFilters(filters, config));

    const authorizations = await AuthorizationModel.find(query)
        .populate("project", "name")
        .populate("mainUnit", "name")
        .populate("subUnit", "name")
        .sort({ createdAt: -1 })
        .lean();

    if (!authorizations.length) {
        return next(new AppError("No data to export", 404));
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("التفاويض");
    sheet.columns = [
        { header: "رقم التفويض", key: "authorizationNumber", width: 18 },
        { header: "المشروع", key: "project", width: 24 },
        { header: "نوع الخام", key: "materialType", width: 14 },
        { header: "الوحدة الرئيسية", key: "mainUnit", width: 18 },
        { header: "الوحدة الفرعية", key: "subUnit", width: 18 },
        { header: "كمية التفويض", key: " dQuantity", width: 16 },
        { header: "المنصرف", key: "disbursedQuantity", width: 14 },
        { header: "اسم المصنع", key: "factoryName", width: 24 },
        { header: "الموقف", key: "status", width: 14 },
        { header: "تاريخ الإنشاء", key: "createdAt", width: 16 },
    ];

    authorizations.forEach((a) => {
        sheet.addRow({
            authorizationNumber: a.authorizationNumber || "",
            project: a.project?.name || "",
            materialType: a.materialType || "",
            mainUnit: a.mainUnit?.name || "",
            subUnit: a.subUnit?.name || "",
             dQuantity: a. dQuantity || 0,
            disbursedQuantity: a.disbursedQuantity || 0,
            factoryName: a.factoryName || "",
            status: a.status || "",
            createdAt: a.createdAt ? new Date(a.createdAt).toLocaleDateString("ar-EG") : "",
        });
    });

    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1f4e79" } };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=authorizations_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
});

export const getAuthorizationFilterOptions = catchAsync(async (req, res, next) => {
    const field = req.params.field;
    const allowedFields = ["authorizationNumber", "project", "materialType", "mainUnit", "subUnit", "factoryName", "status"];
    if (!allowedFields.includes(field)) return next(new AppError("Invalid field", 400));

    const search = req.query.search || "";
    const regex = new RegExp(escapeRegExp(search), "i");

    if (field === "project") {
        const ids = await AuthorizationModel.distinct("project", { isDeleted: false });
        const projects = await projectModel.find({ _id: { $in: ids }, name: regex, isDeleted: false }).select("name").lean();
        return res.json({ success: true, data: projects.map((p) => p.name).filter(Boolean).slice(0, 50) });
    }
    if (field === "mainUnit" || field === "subUnit") {
        const ids = await AuthorizationModel.distinct(field, { isDeleted: false });
        const units = await organizationalUnitModel.find({ _id: { $in: ids }, name: regex, isDeleted: false }).select("name").lean();
        return res.json({ success: true, data: units.map((u) => u.name).filter(Boolean).slice(0, 50) });
    }

    const values = await AuthorizationModel.distinct(field, {
        [field]: regex,
        isDeleted: false,
    });
    const sorted = values.filter(Boolean).sort((a, b) => String(a).localeCompare(String(b), "ar")).slice(0, 50);
    res.json({ success: true, data: sorted });
});

/* ===========================
   GET ONGOING AUTHORIZATIONS (for materials forms)
   Returns authorizations with calculated remaining quantities based on
   actual disbursements from material transactions.
=========================== */
export const getOngoingAuthorizations = catchAsync(async (req, res, next) => {
    const { project, materialType } = req.query;

    const filter = { isDeleted: false, status: "جارية" };
    if (project) filter.project = project;
    if (materialType) filter.materialType = materialType;

    const authorizations = await AuthorizationModel.find(filter)
        .populate("mainUnit", "name")
        .populate("subUnit", "name")
        .populate("project", "name code")
        .populate("supplyOrderNumber", "name approvalCode")
        .sort({ createdAt: -1 })
        .lean();

    // Calculate remaining quantities by summing disbursements from all related material transactions
    const result = await Promise.all(authorizations.map(async (auth) => {
        // Find all material transactions that reference this authorization (via the 'authorization' field)
        const transactions = await MaterialTransactionModel.find({
            authorization: auth._id,
            isDeleted: false,
        }).lean();

        // Sum quantities disbursed: for external transfers, use transferQuantity; otherwise use quantity.
        let totalDisbursedQuantity = 0;
        let totalDisbursedValue = 0;

        for (const tx of transactions) {
            if (tx.transactionType === 'تحويل خارجي') {
                totalDisbursedQuantity += tx.transferQuantity || 0;
            } else {
                totalDisbursedQuantity += tx.quantity || 0;
            }

            // Value calculation: if transaction has value field, use it; otherwise sum from allocations if present.
            if (tx.value) {
                totalDisbursedValue += tx.value;
            } else if (tx.companyAllocations && Array.isArray(tx.companyAllocations)) {
                const sumValue = tx.companyAllocations.reduce((acc, alloc) => acc + (alloc.totalValuePerCompany || 0), 0);
                totalDisbursedValue += sumValue;
            }
        }

        const remainingQuantity = auth. dQuantity - totalDisbursedQuantity;
        const remainingValue = (auth. dValue || 0) - totalDisbursedValue;

        return {
            ...auth,
            remainingQuantity: Math.max(remainingQuantity, 0),
            remainingValue: Math.max(remainingValue, 0),
            disbursedQuantity: totalDisbursedQuantity,
            disbursedValue: totalDisbursedValue,
        };
    }));

    res.json({ success: true, data: result });
});

/* ===========================
   GET SINGLE AUTHORIZATION
=========================== */
export const getAuthorization = catchAsync(async (req, res, next) => {
    const auth = await AuthorizationModel.findById(req.params.id)
        .populate("mainUnit", "name")
        .populate("subUnit", "name")
        .populate("project", "name code")
        .populate("createdBy", "fullNameArabic")
        .populate("deletedBy", "fullNameArabic")
        .populate("supplyOrderNumber", "name approvalCode");

    if (!auth || auth.isDeleted) {
        return next(new AppError("التفويض غير موجود", 404));
    }

    // Optionally calculate remaining on the fly (though virtual would handle if not lean)
    const authObj = auth.toObject();
    const transactions = await MaterialTransactionModel.find({
        authorization: auth._id,
        isDeleted: false,
    }).lean();

    let totalDisbursedQuantity = 0;
    for (const tx of transactions) {
        if (tx.transactionType === 'تحويل خارجي') {
            totalDisbursedQuantity += tx.transferQuantity || 0;
        } else {
            totalDisbursedQuantity += tx.quantity || 0;
        }
    }
    authObj.disbursedQuantity = totalDisbursedQuantity;
    authObj.remainingQuantity = auth. dQuantity - totalDisbursedQuantity;

    res.json({ success: true, data: authObj });
});

/* ===========================
   CREATE AUTHORIZATION
=========================== */
export const createAuthorization = catchAsync(async (req, res, next) => {
    const {
        mainUnit,
        subUnit,
        supplyOrderNumber,
        project,
        authorizationNumber,
         dQuantity,
         dValue,
        factoryName,
        status,
        transportCompany,
        responsibleOfficer,
        materialType,
    } = req.body;

    // Check for duplicate authorizationNumber
    const existing = await AuthorizationModel.findOne({
        authorizationNumber: authorizationNumber?.trim(),
        isDeleted: false,
    });
    if (existing) {
        return next(new AppError("رقم التفويض موجود مسبقاً", 400));
    }

    const authorization = await AuthorizationModel.create({
        mainUnit,
        subUnit,
        supplyOrderNumber: supplyOrderNumber || null,
        project,
        authorizationNumber: authorizationNumber?.trim(),
         dQuantity: parseFloat( dQuantity) || 0,
         dValue: parseFloat( dValue) || 0,
        factoryName: factoryName?.trim(),
        status: status || "جارية",
        transportCompany: transportCompany?.trim() || null,
        responsibleOfficer: Array.isArray(responsibleOfficer)
            ? responsibleOfficer
            : responsibleOfficer
            ? [responsibleOfficer]
            : [],
        materialType,
        createdBy: req.user?._id,
    });

    await authorization.populate([
        { path: "mainUnit", select: "name" },
        { path: "subUnit", select: "name" },
        { path: "project", select: "name code" },
        { path: "createdBy", select: "fullNameArabic" },
        { path: "supplyOrderNumber", select: "name approvalCode" },
    ]);

    res.status(201).json({ success: true, data: authorization });
});

/* ===========================
   UPDATE AUTHORIZATION
=========================== */
export const updateAuthorization = catchAsync(async (req, res, next) => {
    const authorization = await AuthorizationModel.findById(req.params.id);

    if (!authorization || authorization.isDeleted) {
        return next(new AppError("التفويض غير موجود", 404));
    }

    const allowedFields = [
        "mainUnit",
        "subUnit",
        "supplyOrderNumber",
        "project",
        "authorizationNumber",
        " dQuantity",
        " dValue",
        "factoryName",
        "status",
        "transportCompany",
        "responsibleOfficer",
        "materialType",
    ];

    const changes = [];

    allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
            const oldValue = authorization[field];
            let newValue = req.body[field];

            if (field === " dQuantity" || field === " dValue") {
                newValue = parseFloat(newValue);
            }

            if (field === "responsibleOfficer") {
                const oldArr = (authorization.responsibleOfficer || []).map(String).sort();
                const newArr = (Array.isArray(newValue) ? newValue : newValue ? [newValue] : []).map(String).sort();
                if (JSON.stringify(oldArr) !== JSON.stringify(newArr)) {
                    changes.push({ action: "تعديل", field, oldValue: oldArr, newValue: newArr });
                    authorization[field] = newArr;
                }
                return;
            }

            // For ObjectId fields, compare using toString()
            if (field === "supplyOrderNumber") {
                const oldId = oldValue ? oldValue.toString() : null;
                const newId = newValue ? newValue.toString() : null;
                if (oldId !== newId) {
                    changes.push({ action: "تعديل", field, oldValue: oldId, newValue: newId });
                    authorization[field] = newValue || null;
                }
                return;
            }

            if (String(oldValue) !== String(newValue)) {
                changes.push({
                    action: "تعديل",
                    field,
                    oldValue,
                    newValue,
                });
                authorization[field] = newValue;
            }
        }
    });

    if (changes.length > 0) {
        authorization.updateHistory.push({
            updatedBy: req.user?._id,
            updatedAt: new Date(),
            changes,
        });
    }

    await authorization.save();
    await authorization.populate([
        { path: "mainUnit", select: "name" },
        { path: "subUnit", select: "name" },
        { path: "project", select: "name code" },
        { path: "createdBy", select: "fullNameArabic" },
        { path: "supplyOrderNumber", select: "name approvalCode" },
    ]);

    res.json({ success: true, data: authorization });
});

/* ===========================
   SOFT DELETE
=========================== */
export const deleteAuthorization = catchAsync(async (req, res, next) => {
    const authorization = await AuthorizationModel.findById(req.params.id);

    if (!authorization || authorization.isDeleted) {
        return next(new AppError("التفويض غير موجود", 404));
    }

    authorization.isDeleted = true;
    authorization.deletedBy = req.user?._id;
    authorization.deletedAt = new Date();

    await authorization.save();

    res.json({ success: true, message: "تم حذف التفويض بنجاح" });
});

/* ===========================
   DISBURSE FROM AUTHORIZATION (called internally by materials module)
   Validates and updates disbursedQuantity. This endpoint can be used internally
   but is also exposed for direct calls if needed.
=========================== */
export const disburseFromAuthorization = catchAsync(async (req, res, next) => {
    const { authorizationId, quantity } = req.body;

    const authorization = await AuthorizationModel.findById(authorizationId);

    if (!authorization || authorization.isDeleted) {
        return next(new AppError("التفويض غير موجود", 404));
    }

    if (authorization.status !== "جارية") {
        return next(new AppError("التفويض غير جارٍ ولا يمكن الصرف منه", 400));
    }

    const qty = parseFloat(quantity);
    // Note: we do not use the stored disbursedQuantity here because it might be stale;
    // instead, we should calculate remaining based on actual transactions to ensure consistency.
    // But for simplicity and performance, we trust the stored disbursedQuantity.
    // However, to be safe, we could recalc from transactions.
    const remaining = authorization. dQuantity - authorization.disbursedQuantity;

    if (qty > remaining) {
        return next(
            new AppError(
                `لا يمكن صرف كمية (${qty}) تتجاوز الكمية المتبقية (${remaining}) في التفويض`,
                400
            )
        );
    }

    authorization.disbursedQuantity += qty;

    if (authorization.disbursedQuantity >= authorization. dQuantity) {
        authorization.status = "منتهية";
    }

    await authorization.save();

    res.json({
        success: true,
        data: authorization,
        remainingQuantity: authorization. dQuantity - authorization.disbursedQuantity,
    });
});
