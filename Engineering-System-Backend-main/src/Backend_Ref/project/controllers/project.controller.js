import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { CONTRACT_FIELDS, resetForbiddenFields, validateContractPayload } from "../../../utils/projectRules.js";
import ProjectModel from "../models/Project.model.js";
import CashFlowModel from "../../cashFlow/models/cashFlow.model.js";
import ProtocolModel from "../../protocol/models/Protocol.model.js";
import PlanningBudgetModel from "../../planningBudget/models/planningBudget.model.js";
import { SUGGESTION_REGISTRY } from '../../suggestions/registry.js';
import { buildFilters } from "../../../utils/buildFilters.js";
import { PROJECT_SOURCE_LINK_OPTIONS } from "../constants/projectSourceLinkOptions.js";
import ExcelJS from "exceljs";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";

const getDeliveryModulePayload = (body = {}, moduleName) => {
    if (body?.[moduleName] && typeof body[moduleName] === "object") {
        return body[moduleName];
    }

    return {
        delivered: body?.[`${moduleName}[delivered]`],
        date: body?.[`${moduleName}[date]`]
    };
};

const normalizeDeliveryModule = (currentModule = {}, incomingModule = {}, uploadedFile) => {
    const normalizedCurrent = {
        delivered: Boolean(currentModule?.delivered),
        date: currentModule?.date || null,
        file: currentModule?.file || null
    };

    const hasDelivered = Object.prototype.hasOwnProperty.call(incomingModule, "delivered");
    const hasDate = Object.prototype.hasOwnProperty.call(incomingModule, "date");

    const nextDelivered = hasDelivered
        ? incomingModule.delivered === true || incomingModule.delivered === "true"
        : normalizedCurrent.delivered;

    let nextDate = normalizedCurrent.date;
    if (hasDate) {
        nextDate = incomingModule.date ? new Date(incomingModule.date) : null;
    }

    if (!normalizedCurrent.delivered && nextDelivered && !nextDate) {
        nextDate = new Date();
    }

    if (!nextDelivered) {
        nextDate = null;
    }

    return {
        delivered: nextDelivered,
        date: nextDate,
        file: uploadedFile || normalizedCurrent.file || null
    };
};

const parseSourceLinksPayload = (rawPayload) => {
    if (!rawPayload) return [];

    if (Array.isArray(rawPayload)) {
        return rawPayload;
    }

    if (typeof rawPayload === "string") {
        try {
            const parsed = JSON.parse(rawPayload);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            throw new AppError("بيانات الربط على المصادر غير صالحة", 400);
        }
    }

    return [];
};

const buildUploadedSourceFilesMap = (files = []) => {
    return files.reduce((acc, file) => {
        const match = file.fieldname.match(/^file_(\d+)$/);
        if (match) {
            acc[match[1]] = file.relativePath;
        }
        return acc;
    }, {});
};

// create project
export const createProject = catchAsync(async (req, res, next) => {
    const body = req.body;
    console.log(body);
    const files = req.files || {};
    console.log(files);
    const projectData = {
        name: body.name,
        contractingParty: body.contractingParty,
        status: body.status || "STUDY",
        code: body.code,
        startDate: new Date(body.startDate),
        location: body.location,
        landArea: Number(body.landArea),
        organizationalUnit: body.organizationalUnit,
        createdBy: req.user._id,
    };

    // coordinates
    if (Array.isArray(body.coordinates) && body.coordinates.length > 0) {
        projectData.coordinates = body.coordinates.map(coord => ({
            e: Number(coord.e),
            n: Number(coord.n)
        }));
    }

    // ملفات عادية
    if (files.networkBudgetFile?.[0]) {
        projectData.networkBudgetFile = files.networkBudgetFile[0].relativePath;
    }
    if (files.siteHandoverFile?.[0]) {
        projectData.siteHandoverFile = files.siteHandoverFile[0].relativePath;
    }

    // estimatedCost + securityApprovalFile (MILITARY & BUDGET only)
    if (["MILITARY", "BUDGET"].includes(body.contractingParty)) {
        projectData.estimatedCost = {
            value: Number(body.estimatedCost?.value),
            file: files["estimatedCost.file"]?.[0]?.relativePath
        };
        projectData.securityApprovalFile = files.securityApprovalFile?.[0]?.relativePath;

        if (body.contractingParty === "BUDGET") {
            projectData.fiscalYear = body.fiscalYear;
        }
    }

    // ✅ ownerEntity (CIVILIAN only)
    if (body.contractingParty === "CIVILIAN") {
        if (!body.ownerEntity) {
            return next(new AppError("الجهة المالكة مطلوبة للمشاريع المدنية", 400));
        }
        projectData.ownerEntity = body.ownerEntity;
    }

    const project = await ProjectModel.create(projectData);

    const populatedProject = await ProjectModel.findById(project._id)
        .populate("organizationalUnit ownerEntity");

    res.status(201).json({ success: true, data: populatedProject });
});

// get all projects (fixed population)
export const getAllProjects = catchAsync(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder || "desc";
    const populateParam = req.query.populate; // e.g., "protocols,protocols.cashFlows"

    let filters = {};
    if (req.query.filters) {
        try {
            const parsed = JSON.parse(req.query.filters);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                filters = parsed;
            }
        } catch (_) {
            // malformed JSON — proceed with no filters
        }
    }

    const query = { isDeleted: false };
    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }
    const config = SUGGESTION_REGISTRY["projects"];

    if (search && config.globalFields?.length > 0) {
        const regex = new RegExp(search, "i");
        query.$or = config.globalFields.map((field) => ({
            [field]: regex
        }));
    }

    try {
        const builtFilters = buildFilters(filters, config);
        Object.assign(query, builtFilters);
    } catch (err) {
        console.error('Error in buildFilters call:', err);
    }

    // Base population (always included)
    let populateOptions = [
        { path: "organizationalUnit" },
        { path: "ownerEntity" },
        { path: "createdBy", select: "fullNameArabic" }
    ];

    // Parse the populate parameter and add requested virtuals
    if (populateParam) {
        const fields = populateParam.split(',').map(f => f.trim());
        // We'll build a set of top-level paths to avoid duplicates
        const topLevelPaths = new Set();
        
        fields.forEach(field => {
            // Handle nested paths like "protocols.cashFlows"
            const parts = field.split('.');
            const topLevel = parts[0];
            
            if (!topLevelPaths.has(topLevel)) {
                topLevelPaths.add(topLevel);
                
                if (topLevel === 'protocols') {
                    // Build nested populate for protocols
                    const protocolPopulate = {
                        path: 'protocols',
                        match: { isDeleted: false },
                    };
                    
                    // Check if we need to populate deeper nested fields
                    const deeper = fields.filter(f => f.startsWith('protocols.') && f !== 'protocols');
                    if (deeper.length > 0) {
                        protocolPopulate.populate = [];
                        deeper.forEach(d => {
                            const subPath = d.split('.')[1]; // e.g., 'cashFlows'
                            if (subPath === 'cashFlows') {
                                protocolPopulate.populate.push({
                                    path: 'cashFlows',
                                    match: { isDeleted: false }
                                });
                            } else if (subPath === 'paymentOrders') {
                                protocolPopulate.populate.push({
                                    path: 'paymentOrders',
                                    match: { isDeleted: false }
                                });
                            } else if (subPath === 'planningBudget') {
                                protocolPopulate.populate.push({
                                    path: 'planningBudget',
                                    match: { isDeleted: false }
                                });
                            }
                        });
                    }
                    populateOptions.push(protocolPopulate);
                }
                // Add other top-level virtuals if needed (e.g., 'contracts')
            }
        });
    }

    const options = {
        page,
        limit,
        sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
        populate: populateOptions
    };

    const result = await ProjectModel.paginate(query, options);

    res.json({
        success: true,
        data: result.docs,
        totalPages: result.totalPages,
        currentPage: result.page,
        totalResults: result.totalDocs,
    });
});

export const exportProjectsToExcel = catchAsync(async (req, res, next) => {
    const search = req.body.search || "";
    const rawFilters = req.body.filters;
    let filters = {};

    if (typeof rawFilters === "string" && rawFilters.trim()) {
        try {
            filters = JSON.parse(rawFilters);
        } catch (_) {
            filters = {};
        }
    } else if (rawFilters && typeof rawFilters === "object" && !Array.isArray(rawFilters)) {
        filters = rawFilters;
    }

    const selectedColumns = Array.isArray(req.body.columns) ? req.body.columns : [];
    const config = SUGGESTION_REGISTRY["projects"];

    const columnConfig = {
        name: { header: "اسم المشروع", key: "name", width: 28 },
        status: { header: "حالة المشروع", key: "status", width: 18 },
        contractingParty: { header: "جهة التعاقد", key: "contractingParty", width: 20 },
        code: { header: "كود المشروع", key: "code", width: 18 },
        startDate: { header: "تاريخ بدء المشروع", key: "startDate", width: 18 },
        location: { header: "موقع المشروع", key: "location", width: 22 },
        landArea: { header: "مساحة المشروع", key: "landArea", width: 16 },
        createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 18 },
    };

    const allowedColumnIds = Object.keys(columnConfig);
    const finalColumnIds = selectedColumns.length
        ? selectedColumns.filter((id) => allowedColumnIds.includes(id))
        : allowedColumnIds;

    if (!finalColumnIds.length) {
        return next(new AppError("لا توجد أعمدة محددة للتصدير", 400));
    }

    const query = { isDeleted: false };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    if (search && config.globalFields?.length > 0) {
        const regex = new RegExp(escapeRegExp(search), "i");
        query.$or = config.globalFields.map((field) => ({
            [field]: regex
        }));
    }

    const builtFilters = buildFilters(filters, config);
    Object.assign(query, builtFilters);

    const selectFields = finalColumnIds.reduce((acc, field) => {
        acc[field] = 1;
        return acc;
    }, {});

    const projects = await ProjectModel.find(query)
        .select(selectFields)
        .sort({ createdAt: -1 })
        .lean();

    if (!projects.length) {
        return next(new AppError("لا توجد بيانات للتصدير", 404));
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("المشروعات");
    sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

    const mapStatus = (status) => {
        if (status === "STUDY") return "دراسة";
        if (status === "ONGOING") return "جاري";
        if (status === "FINISHED") return "منهي";
        return status || "";
    };

    const mapContractingParty = (value) => {
        if (value === "CIVILIAN") return "جهة مدنية";
        if (value === "MILITARY") return "جهة عسكرية";
        if (value === "BUDGET") return "جهة موازنة";
        return value || "";
    };

    projects.forEach((project) => {
        sheet.addRow({
            ...project,
            status: mapStatus(project.status),
            contractingParty: mapContractingParty(project.contractingParty),
            startDate: project.startDate
                ? new Date(project.startDate).toLocaleDateString("ar-EG")
                : "",
            createdAt: project.createdAt
                ? new Date(project.createdAt).toLocaleDateString("ar-EG")
                : "",
        });
    });

    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1f4e79" },
    };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
        "Content-Disposition",
        `attachment; filename=projects_${new Date().toISOString().slice(0, 10)}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
});

export const deleteProject = catchAsync(async (req, res, next) => {
    const project = await ProjectModel.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) return next(new AppError("project not found", 404));

    project.isDeleted = true;
    await project.save();

    res.json({ success: true, message: "Deleted" });
});

// get specific project
export const getSpecificProject = catchAsync(async (req, res, next) => {
    try {
        const project = await ProjectModel.findById(req.params.id)
            .populate({
                path: "organizationalUnit",
            })
            .populate({
                path: "ownerEntity",
            })
            .populate({
                path: "protocols",
                match: { isDeleted: false },
                populate: [
                    {
                        path: "planningBudget",
                    },
                    {
                        path: "cashFlows",
                        match: { isDeleted: false }
                    },
                    {
                        path: "paymentOrders",
                        match: { isDeleted: false }
                    },
                ],
            });

        if (!project) return next(new AppError("project not found", 404));

        res.json({ success: true, data: project });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// get projects for select
export const getProjectsForSelect = catchAsync(async (req, res, next) => {
    const { search = "", page = 1, limit = 10 } = req.query;

    const query = {
        isDeleted: false,
        name: { $regex: search, $options: "i" }
    };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        sort: { createdAt: -1 },
        select: "name code contractingParty status organizationalUnit"
    };

    const result = await ProjectModel.paginate(query, options);

    const formattedOptions = result.docs.map(item => ({
        value: item._id,
        label: `${item.name} (${item.code || ""})`
    }));

    res.json({
        success: true,
        results: formattedOptions,
        hasMore: result.hasNextPage
    });
});

// get projects for select (test - no unit filter)
export const getProjectsForSelectTest = catchAsync(async (req, res, next) => {
    const { search = "" } = req.query;

    const projects = await ProjectModel.find({
        isDeleted: false,
        name: { $regex: search, $options: "i" }
    }).select("name code").limit(20);

    const formattedOptions = projects.map(item => ({
        value: item._id,
        label: `${item.name} (${item.code || ""})`
    }));

    res.json({ success: true, results: formattedOptions });
});

// update project
export const updateProject = catchAsync(async (req, res, next) => {
    const body = req.body;
    const files = req.files || {};

    const project = await ProjectModel.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    const incomingParty = body.contractingParty || project.contractingParty;

    // Handle contractingParty change
    if (body.contractingParty && body.contractingParty !== project.contractingParty) {
        const newRules = CONTRACT_FIELDS[body.contractingParty];
        const oldRules = CONTRACT_FIELDS[project.contractingParty];

        // Delete related data when switching away from MILITARY/BUDGET
        if (["MILITARY", "BUDGET"].includes(project.contractingParty) &&
            body.contractingParty === "CIVILIAN") {
            const protocols = await ProtocolModel.find({ project: project._id, isDeleted: false });
            const protocolIds = protocols.map(p => p._id);

            if (protocolIds.length > 0) {
                await ProtocolModel.updateMany(
                    { _id: { $in: protocolIds } },
                    { $set: { isDeleted: true } }
                );
                await CashFlowModel.updateMany(
                    { protocol: { $in: protocolIds } },
                    { $set: { isDeleted: true } }
                );
                await PlanningBudgetModel.updateMany(
                    { protocol: { $in: protocolIds } },
                    { $set: { isDeleted: true } }
                );
            }
        }

        // Unset forbidden fields directly from the database
        if (newRules.forbidden?.length) {
            const unsetObj = {};
            newRules.forbidden.forEach(f => {
                unsetObj[f] = "";
            });
            await ProjectModel.updateOne({ _id: project._id }, { $unset: unsetObj });
        }

        project.contractingParty = incomingParty;
    }

    // Update simple fields
    const simpleFields = [
        "name",
        "code",
        "status",
        "startDate",
        "location",
        "landArea",
        "organizationalUnit",
        "fiscalYear",
        "ownerEntity"
    ];

    simpleFields.forEach(field => {
        if (body[field] !== undefined) {
            project[field] = body[field];
        }
    });

    // coordinates
    if (Array.isArray(body.coordinates) && body.coordinates.length > 0) {
        project.coordinates = body.coordinates.map(coord => ({
            e: Number(coord.e),
            n: Number(coord.n)
        }));
    }

    project.estimatedCost = project.estimatedCost || {};
    if (body.estimatedCost?.value !== undefined) {
        project.estimatedCost.value = Number(body.estimatedCost.value);
    }

    // Update files
    if (files.networkBudgetFile?.[0]) project.networkBudgetFile = files.networkBudgetFile[0].relativePath;
    if (files.siteHandoverFile?.[0]) project.siteHandoverFile = files.siteHandoverFile[0].relativePath;
    if (files["estimatedCost.file"]?.[0]) project.estimatedCost.file = files["estimatedCost.file"][0].relativePath;
    if (files.securityApprovalFile?.[0]) project.securityApprovalFile = files.securityApprovalFile[0].relativePath;

    try {
        validateContractPayload(project.contractingParty, project.toObject());
    } catch (err) {
        return next(new AppError(err.message, 400));
    }

    await project.save({ validateBeforeSave: true });

    const updatedProject = await ProjectModel.findById(project._id)
        .populate("organizationalUnit ownerEntity");

    res.json({
        success: true,
        data: updatedProject
    });
});

export const updateProjectDelivery = catchAsync(async (req, res, next) => {
    const project = await ProjectModel.findOne({ _id: req.params.projectId, isDeleted: false });

    if (!project) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    const files = req.files || {};
    const initialDeliveryPayload = getDeliveryModulePayload(req.body, "initialDelivery");
    const finalDeliveryPayload = getDeliveryModulePayload(req.body, "finalDelivery");

    project.initialDelivery = normalizeDeliveryModule(
        project.initialDelivery,
        initialDeliveryPayload,
        files["initialDelivery.file"]?.[0]?.relativePath
    );
    project.finalDelivery = normalizeDeliveryModule(
        project.finalDelivery,
        finalDeliveryPayload,
        files["finalDelivery.file"]?.[0]?.relativePath
    );

    await project.save();

    res.status(200).json({
        success: true,
        data: project
    });
});

// تحديث الربط على المصادر
export const updateProjectSourceLinks = catchAsync(async (req, res, next) => {
    const project = await ProjectModel.findOne({ _id: req.params.projectId, isDeleted: false });

    if (!project) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    const sourceLinksPayload = parseSourceLinksPayload(req.body.sourceLinks);
    const uploadedFilesMap = buildUploadedSourceFilesMap(req.files || []);

    if (!Array.isArray(sourceLinksPayload) || sourceLinksPayload.length === 0) {
        return next(new AppError("يجب إضافة رابط واحد على الأقل", 400));
    }

    const existingSourceLinksMap = new Map(
        (project.sourceLinks || []).map((item) => [item.source, item.toObject ? item.toObject() : item])
    );

    const usedSources = new Set();

    const normalizedSourceLinks = sourceLinksPayload.map((item, index) => {
        const source = typeof item?.source === "string" ? item.source.trim() : "";
        const existingItem = existingSourceLinksMap.get(source);
        const uploadedFile = uploadedFilesMap[index];
        const fallbackExistingFile = typeof item?.existingFile === "string" ? item.existingFile : null;
        const file = uploadedFile || fallbackExistingFile || existingItem?.file || null;
        const rawDate = typeof item?.date === "string" ? item.date.trim() : "";
        const date = rawDate ? new Date(rawDate) : null;

        if (!source) {
            throw new AppError(`المصدر في الصف رقم ${index + 1} مطلوب`, 400);
        }

        if (!PROJECT_SOURCE_LINK_OPTIONS.includes(source)) {
            throw new AppError(`المصدر ${source} غير مدعوم`, 400);
        }

        if (usedSources.has(source)) {
            throw new AppError(`تم تكرار المصدر ${source}`, 400);
        }

        if (!rawDate) {
            throw new AppError(`التاريخ في الصف رقم ${index + 1} مطلوب`, 400);
        }

        if (Number.isNaN(date?.getTime?.())) {
            throw new AppError(`التاريخ في الصف رقم ${index + 1} غير صالح`, 400);
        }

        if (!file) {
            throw new AppError(`الملف في الصف رقم ${index + 1} مطلوب`, 400);
        }

        usedSources.add(source);

        return {
            source,
            date,
            file,
            createdAt: existingItem?.createdAt || new Date(),
            createdBy: existingItem?.createdBy || req.user._id
        };
    });

    project.sourceLinks = normalizedSourceLinks;
    await project.save();

    res.status(200).json({
        success: true,
        data: project
    });
});

// تحديث ملف الميزانية الشبكية
export const updateNetworkBudgetFile = catchAsync(async (req, res, next) => {
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.projectId, isDeleted: false },
        {
            $set: {
                networkBudgetFile: req.files?.file?.[0]?.relativePath
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

// تحديث ملف استلام الموقع
export const updateSiteHandoverFile = catchAsync(async (req, res, next) => {
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.projectId, isDeleted: false },
        {
            $set: {
                siteHandoverFile: req.files?.file?.[0]?.relativePath
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

// تحديث ملف تصديق الامانة
export const updateSecurityApprovalFile = catchAsync(async (req, res, next) => {
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.projectId, isDeleted: false },
        {
            $set: {
                securityApprovalFile: req.files?.file?.[0]?.relativePath
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

// تحديث ملف التكلفة التقديرية (standalone file, not nested in estimatedCost)
export const updateEstimatedCostFile = catchAsync(async (req, res, next) => {
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.projectId, isDeleted: false },
        {
            $set: {
                "estimatedCost.file": req.files?.file?.[0]?.relativePath
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

// صلاحيات التعاقد
export const createContractPermission = catchAsync(async (req, res, next) => {
    const value = Number(req.body.value);
    if (isNaN(value) || value < 0) {
        return next(new AppError("قيمة غير صالحة", 400));
    }
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
            $push: {
                contractPermissions: {
                    value: Number(req.body.value),
                    date: req.body.date ? new Date(req.body.date) : Date.now(),
                    file: req.files?.file?.[0]?.relativePath,
                    createdBy: req.user._id
                }
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

export const updateContractPermission = catchAsync(async (req, res, next) => {
    const { projectId, permissionId } = req.params;

    const updateFields = {};

    if (req.body.value !== undefined) {
        const value = Number(req.body.value);
        if (isNaN(value) || value < 0) {
            return next(new AppError("قيمة السماح غير صالحة", 400));
        }
        updateFields["contractPermissions.$.value"] = value;
    }

    if (req.body.date) {
        updateFields["contractPermissions.$.date"] = new Date(req.body.date);
    }

    if (req.files?.file?.[0]) {
        updateFields["contractPermissions.$.file"] = req.files.file[0].relativePath;
    }

    if (Object.keys(updateFields).length === 0) {
        return next(new AppError("لا توجد بيانات للتحديث", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        {
            _id: projectId,
            isDeleted: false,
            "contractPermissions._id": permissionId
        },
        { $set: updateFields },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع أو السماح غير موجود", 404));
    }

    res.status(200).json({
        success: true,
        data: updatedProject
    });
});

// صلاحيات الصرف
export const createWithdrawalPermission = catchAsync(async (req, res, next) => {
    const value = Number(req.body.value);
    if (isNaN(value) || value < 0) {
        return next(new AppError("قيمة غير صالحة", 400));
    }
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
            $push: {
                withdrawalPermissions: {
                    value: Number(req.body.value),
                    date: req.body.date ? new Date(req.body.date) : Date.now(),
                    file: req.files?.file?.[0]?.relativePath,
                    createdBy: req.user._id
                }
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

export const updateWithdrawalPermission = catchAsync(async (req, res, next) => {
    const { projectId, withdrawalId } = req.params;

    const updateFields = {};

    if (req.body.value !== undefined) {
        const value = Number(req.body.value);
        if (isNaN(value) || value < 0) {
            return next(new AppError("قيمة الصرف غير صالحة", 400));
        }
        updateFields["withdrawalPermissions.$.value"] = value;
    }

    if (req.body.date) {
        updateFields["withdrawalPermissions.$.date"] = new Date(req.body.date);
    }

    if (req.files?.file?.[0]) {
        updateFields["withdrawalPermissions.$.file"] = req.files.file[0].relativePath;
    }

    if (Object.keys(updateFields).length === 0) {
        return next(new AppError("لا توجد بيانات للتحديث", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        {
            _id: projectId,
            isDeleted: false,
            "withdrawalPermissions._id": withdrawalId
        },
        { $set: updateFields },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع أو السماح غير موجود", 404));
    }

    res.status(200).json({
        success: true,
        data: updatedProject
    });
});

// التخصص المالي
export const createFinancialAllocation = catchAsync(async (req, res, next) => {
    const value = Number(req.body.value);
    if (isNaN(value) || value < 0) {
        return next(new AppError("قيمة غير صالحة", 400));
    }
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
            $push: {
                financialAllocations: {
                    value: Number(req.body.value),
                    date: req.body.date ? new Date(req.body.date) : Date.now(),
                    file: req.files?.file?.[0]?.relativePath,
                    createdBy: req.user._id
                }
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

export const updateFinancialAllocation = catchAsync(async (req, res, next) => {
    const { projectId, allocationId } = req.params;

    const updateFields = {};

    if (req.body.value !== undefined) {
        const value = Number(req.body.value);
        if (isNaN(value) || value < 0) {
            return next(new AppError("قيمة التخصص غير صالحة", 400));
        }
        updateFields["financialAllocations.$.value"] = value;
    }

    if (req.body.date) {
        updateFields["financialAllocations.$.date"] = new Date(req.body.date);
    }

    if (req.files?.file?.[0]) {
        updateFields["financialAllocations.$.file"] = req.files.file[0].relativePath;
    }

    if (Object.keys(updateFields).length === 0) {
        return next(new AppError("لا توجد بيانات للتحديث", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        {
            _id: projectId,
            isDeleted: false,
            "financialAllocations._id": allocationId
        },
        { $set: updateFields },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع أو التخصص غير موجود", 404));
    }

    res.status(200).json({
        success: true,
        data: updatedProject
    });
});

// التكلفة التقديرية
export const createEstimatedCost = catchAsync(async (req, res, next) => {
    const value = Number(req.body.value);
    if (isNaN(value) || value < 0) {
        return next(new AppError("قيمة غير صالحة", 400));
    }
    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
            $push: {
                estimatedCosts: {
                    value: Number(req.body.value),
                    date: req.body.date ? new Date(req.body.date) : Date.now(),
                    file: req.files?.file?.[0]?.relativePath,
                    createdBy: req.user._id
                }
            }
        },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(201).json({
        success: true,
        data: updatedProject
    });
});

export const updateEstimatedCost = catchAsync(async (req, res, next) => {
    const { projectId, costId } = req.params;

    const updateFields = {};

    if (req.body.value !== undefined) {
        const value = Number(req.body.value);
        if (isNaN(value) || value < 0) {
            return next(new AppError("قيمة التكلفة غير صالحة", 400));
        }
        updateFields["estimatedCosts.$.value"] = value;
    }

    if (req.body.date) {
        updateFields["estimatedCosts.$.date"] = new Date(req.body.date);
    }

    if (req.files?.file?.[0]) {
        updateFields["estimatedCosts.$.file"] = req.files.file[0].relativePath;
    }

    if (Object.keys(updateFields).length === 0) {
        return next(new AppError("لا توجد بيانات للتحديث", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        {
            _id: projectId,
            isDeleted: false,
            "estimatedCosts._id": costId
        },
        { $set: updateFields },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع أو التكلفة غير موجودة", 404));
    }

    res.status(200).json({
        success: true,
        data: updatedProject
    });
});

// ملف العرض
export const updatePresentationFile = catchAsync(async (req, res, next) => {
    if (!req.files?.file?.[0]) {
        return next(new AppError("الملف مطلوب", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { $set: { presentationFile: req.files.file[0].relativePath } },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(200).json({ success: true, data: updatedProject });
});

// ملف التصوير الجوي
export const updateAerialPhotographyFile = catchAsync(async (req, res, next) => {
    if (!req.files?.file?.[0]) {
        return next(new AppError("الملف مطلوب", 400));
    }

    const updatedProject = await ProjectModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { $set: { aerialPhotographyFile: req.files.file[0].relativePath } },
        { new: true }
    );

    if (!updatedProject) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    res.status(200).json({ success: true, data: updatedProject });
});

