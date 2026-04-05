// ==================== contract.controller.js ====================
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import logger from "../../../utils/logger.js";
import contractModel from "../models/contract.model.js";
import extractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";
import billOfQuantitieModel from '../../billOfQuantitie/models/billOfQuantitie.model.js';
import materialTransactionModel from '../../materials/models/materialTransaction.model.js';
import path from "path";
const parseContractFilters = (rawFilters) => {
    if (typeof rawFilters === "string" && rawFilters.trim()) {
        try {
            const parsed = JSON.parse(rawFilters);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                return parsed;
            }
        } catch (_) {
            return {};
        }
    }
    if (rawFilters && typeof rawFilters === "object" && !Array.isArray(rawFilters)) {
        return rawFilters;
    }
    return {};
};

const buildContractRowFilters = (filters = {}) => {
    if (!filters || typeof filters !== "object" || Array.isArray(filters)) return {};

    return Object.entries(filters).reduce((acc, [field, value]) => {
        if (value === undefined || value === null || value === "") return acc;

        if (typeof value === "object" && !Array.isArray(value)) {
            if (value.mode === "in" && Array.isArray(value.value) && value.value.length) {
                acc[field] = { $in: value.value };
                return acc;
            }
            if (value.mode === "range" && value.value && typeof value.value === "object") {
                const { min, max } = value.value;
                const condition = {};
                if (min !== undefined && min !== null && min !== "") condition.$gte = Number(min);
                if (max !== undefined && max !== null && max !== "") condition.$lte = Number(max);
                if (Object.keys(condition).length) acc[field] = condition;
                return acc;
            }
        }

        if (Array.isArray(value) && value.length) {
            acc[field] = { $in: value };
            return acc;
        }

        if (typeof value === "string" || typeof value === "number") {
            acc[field] = { $regex: String(value), $options: "i" };
        }

        return acc;
    }, {});
};

const matchesContractRowFilters = (row, filterQuery = {}) => {
    return Object.entries(filterQuery).every(([field, condition]) => {
        const rowValue = row[field];

        if (condition && typeof condition === "object" && "$in" in condition) {
            const values = Array.isArray(condition.$in) ? condition.$in : [];
            if (!values.length) return true;
            return values.some((item) => String(item).toLowerCase() === String(rowValue ?? "").toLowerCase());
        }

        if (condition && typeof condition === "object" && ("$gte" in condition || "$lte" in condition)) {
            const numericValue = Number(rowValue);
            if (!Number.isFinite(numericValue)) return false;
            if (condition.$gte !== undefined && numericValue < Number(condition.$gte)) return false;
            if (condition.$lte !== undefined && numericValue > Number(condition.$lte)) return false;
            return true;
        }

        if (condition && typeof condition === "object" && ("$regex" in condition)) {
            const regex = condition.$regex instanceof RegExp
                ? condition.$regex
                : new RegExp(String(condition.$regex), condition.$options || "i");
            return regex.test(String(rowValue ?? ""));
        }

        return true;
    });
};

/* ------------------------------------------
   CREATE CONTRACT
--------------------------------------------- */
export const createContract = catchAsync(async (req, res, next) => {
    const data = { ...req.body };

    // Parse numeric fields
    data.contractValue = parseFloat(data.contractValue) || 0;
    data.consultantValue = parseFloat(data.consultantValue) || 0;
    data.contractDuration = parseInt(data.contractDuration) || 0;

    // Auto-generate contract number if not provided
    if (!data.contractNumber) {
        const currentYear = new Date().getFullYear();
        const projectCode = data.projectCode && data.projectCode.trim() !== '' ? data.projectCode : '001';

        const latestContract = await contractModel.findOne({
            contractNumber: { $regex: `^${currentYear}/ك/${projectCode}/` }
        }).sort({ createdAt: -1 });

        let nextNumber = 1;
        if (latestContract && latestContract.contractNumber) {
            const parts = latestContract.contractNumber.split('/');
            if (parts.length >= 4) {
                nextNumber = parseInt(parts[3]) + 1;
            }
        }

        data.contractNumber = `${currentYear}/ك/${projectCode}/${nextNumber.toString().padStart(3, '0')}`;
    }

    // Convert ObjectIds
    if (data.project && typeof data.project === 'string' && mongoose.Types.ObjectId.isValid(data.project)) {
        data.project = new mongoose.Types.ObjectId(data.project);
    } else {
        data.project = null;
    }
    if (data.company && typeof data.company === 'string' && mongoose.Types.ObjectId.isValid(data.company)) {
        data.company = new mongoose.Types.ObjectId(data.company);
    } else {
        data.company = null;
    }
    if (data.billOfQuantities && typeof data.billOfQuantities === 'string' && mongoose.Types.ObjectId.isValid(data.billOfQuantities)) {
        data.billOfQuantities = new mongoose.Types.ObjectId(data.billOfQuantities);
    } else {
        data.billOfQuantities = null;
    }

    // If billOfQuantities provided, fill company and project from it
    if (data.billOfQuantities && (!data.company || !data.project)) {
        const boq = await billOfQuantitieModel.findById(data.billOfQuantities)
            .select('company project')
            .lean();
        if (boq) {
            if (!data.company && boq.company) data.company = boq.company;
            if (!data.project && boq.project) data.project = boq.project;
        }
    }

    // Handle organizationalUnit if sent as JSON string
    if (typeof data.organizationalUnit === 'string') {
        try {
            data.organizationalUnit = JSON.parse(data.organizationalUnit);
        } catch (e) {
            data.organizationalUnit = [];
        }
    } else if (!data.organizationalUnit) {
        data.organizationalUnit = [];
    }

    // Handle materials if sent as JSON string
    if (typeof data.materials === 'string') {
        try {
            data.materials = JSON.parse(data.materials);
        } catch (e) {
            data.materials = [];
        }
    } else if (!data.materials) {
        data.materials = [];
    }

    // Handle files
    data.attachments = {};
    if (req.files?.contractDocument?.[0]) {
        data.attachments.contractDocument = req.files.contractDocument[0].relativePath;
    }
    if (req.files?.securityApproval?.[0]) {
        data.attachments.securityApproval = req.files.securityApproval[0].relativePath;
    }
    if (req.files?.boqReference?.[0]) {
        data.attachments.boqReference = req.files.boqReference[0].relativePath;
    }
    if (req.files?.consultantPdf?.[0]) {
        data.attachments.consultantPdf = req.files.consultantPdf[0].relativePath;
    }

    // Calculate remaining value (initially equals contractValue)
    data.remainingValue = data.contractValue;

    // Calculate total values for materials
    if (data.materials && data.materials.length > 0) {
        data.materials.forEach(material => {
            material.totalValue = material.quantity * material.unitPrice;
            material.remainingQuantity = material.quantity;
        });
    }

    const contract = await contractModel.create(data);
    logger.info(`Contract created: ${contract._id}`);
    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   GET CONTRACTS (LIST)
--------------------------------------------- */
export const getContracts = catchAsync(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder || "desc";
    const filters = parseContractFilters(req.query.filters);

    const query = { isDeleted: false };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const options = {
        page,
        limit,
        sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
        populate: {
            path: 'billOfQuantities',
            populate: [
                { path: 'project', select: 'name' },
                { path: 'company', select: 'companyName securityApprovalNumber' },
                {
                    path: 'organizationalUnit',
                    select: 'name type parent',
                    populate: { path: 'parent', select: 'name type' }
                }
            ]
        }
    };

    const transformedFilterQuery = buildContractRowFilters(filters);

    const contracts = await contractModel.paginate(query, options);

    // Transform each contract to pull data from the populated BOQ
    const transformedDocs = contracts.docs.map(contract => {
        const contractObj = contract.toObject();
        const boq = contractObj.billOfQuantities || {};

        contractObj.project = boq.project || null;
        contractObj.company = boq.company || null;
        contractObj.contractNumber = boq.contractNumber || null;
        contractObj.contractName = boq.name || null;
        contractObj.committeeNumber = boq.committeeNumber || null;
        contractObj.securityApprovalCode = boq.company?.securityApprovalNumber || null;
        contractObj.projectName = boq.project?.name || null;
        contractObj.companyName = boq.company?.companyName || null;
        contractObj.steelPrice = boq.steelPrice || null;
        contractObj.cementPrice = boq.cementPrice || null;
        contractObj.entitySteelPrice = boq.entitySteelPrice || null;
        contractObj.entityCementPrice = boq.entityCementPrice || null;
        contractObj.organizationalUnit = boq.organizationalUnit || null;

        return contractObj;
    });

    const normalizedSearch = String(search || "").trim().toLowerCase();
    const filteredDocs = transformedDocs.filter((row) => {
        if (normalizedSearch) {
            const searchableValues = [
                row.mainUnit,
                row.subUnit,
                row.companyName,
                row.projectName,
                row.contractName,
                row.contractNumber,
                row.committeeNumber,
                row.status,
            ]
                .map((value) => String(value || "").toLowerCase());
            if (!searchableValues.some((value) => value.includes(normalizedSearch))) {
                return false;
            }
        }

        return matchesContractRowFilters(row, transformedFilterQuery);
    });

    const sortedDocs = [...filteredDocs].sort((a, b) => {
        const aValue = a?.[sortBy];
        const bValue = b?.[sortBy];
        if (aValue == null && bValue == null) return 0;
        if (aValue == null) return sortOrder === "desc" ? 1 : -1;
        if (bValue == null) return sortOrder === "desc" ? -1 : 1;
        if (typeof aValue === "number" && typeof bValue === "number") {
            return sortOrder === "desc" ? bValue - aValue : aValue - bValue;
        }
        return sortOrder === "desc"
            ? String(bValue).localeCompare(String(aValue), "ar")
            : String(aValue).localeCompare(String(bValue), "ar");
    });

    const totalDocs = sortedDocs.length;
    const totalPages = Math.max(1, Math.ceil(totalDocs / limit));
    const pagedDocs = sortedDocs.slice((page - 1) * limit, page * limit);

    res.status(200).json({
        success: true,
        data: pagedDocs,
        total: totalDocs,
        limit,
        page,
        totalPages,
    });
});

/* ------------------------------------------
   GET SPECIFIC CONTRACT (for details page)
--------------------------------------------- */
export const getSpecificContract = catchAsync(async (req, res, next) => {
    const contract = await contractModel.findById(req.params.id)
        .populate({
            path: 'billOfQuantities',
            populate: [
                { path: 'project', select: 'name' },
                { path: 'company', select: 'companyName securityApprovalNumber' },
                {
                    path: 'organizationalUnit',
                    select: 'name type parent',
                    populate: { path: 'parent', select: 'name type' }
                }
            ]
        })
        .populate({
            path: 'variationOrders.createdBy',
            select: 'name email'
        })
        .populate({
            path: 'changeLogs.changedBy',
            select: 'name fullNameArabic email'
        })
        .lean();

    if (!contract) return next(new AppError("Contract not found", 404));

    const boq = contract.billOfQuantities || {};

    const transformed = {
        ...contract,
        contractNumber: boq.contractNumber || contract.contractNumber || null,
        contractName: boq.name || contract.contractName || null,
        committeeNumber: boq.committeeNumber || contract.committeeNumber || null,
        securityApprovalCode: boq.company?.securityApprovalNumber || contract.securityApprovalCode || null,
        projectName: boq.project?.name || contract.projectName || null,
        companyName: boq.company?.companyName || contract.companyName || null,
        steelPrice: boq.steelPrice || contract.steelPrice || null,
        cementPrice: boq.cementPrice || contract.cementPrice || null,
        entitySteelPrice: boq.entitySteelPrice || contract.entitySteelPrice || null,
        entityCementPrice: boq.entityCementPrice || contract.entityCementPrice || null,
        organizationalUnit: boq.organizationalUnit || contract.organizationalUnit || [],
        subUnit: contract.subUnit,
        variationOrders: contract.variationOrders || [],
        changeLogs: contract.changeLogs || []
    };

    res.json({ success: true, data: transformed });
});

/* ------------------------------------------
   UPDATE CONTRACT UNITS (mainUnit/subUnit)
--------------------------------------------- */
export const updateContractStatus = catchAsync(async (req, res, next) => {
    const { id, stepName } = req.params;

    const contract = req.contractEntity || await contractModel.findById(id);
    if (!contract || contract.isDeleted) {
        return next(new AppError("Contract not found", 404));
    }

    const workflow = {
        REVIEW: ["TECHNICAL", null],
        TECHNICAL: ["GENERAL", "REVIEW"],
        GENERAL: ["SENT", "TECHNICAL"],
        SENT: [null, "GENERAL"]
    };

    const current = contract.status;
    const nextStatus = stepName === "next"
        ? workflow[current]?.[0]
        : stepName === "prev"
            ? workflow[current]?.[1]
            : null;

    if (stepName !== "next" && stepName !== "prev") {
        return next(new AppError("stepName must be 'next' or 'prev'", 400));
    }

    if (!nextStatus) {
        return next(new AppError("لا يمكن تحديث الحالة في هذا الاتجاه", 400));
    }

    const notes = req.body?.notes;
    const attachmentFile = req.files?.attachment?.[0]?.relativePath;
    const normalizedNotes = Array.isArray(notes)
        ? notes
        : notes
            ? [notes]
            : [];

    if (!contract.changeLogs) contract.changeLogs = [];
    contract.changeLogs.push({
        changedBy: req.user._id,
        fromStage: current,
        toStage: nextStatus,
        notes: normalizedNotes,
        attachments: attachmentFile ? { attachment: attachmentFile } : {},
    });

    contract.status = nextStatus;
    await contract.save();

    res.status(200).json({ success: true, data: contract });
});

export const updateContractUnits = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { mainUnit, subUnit } = req.body;

    const contract = await contractModel.findByIdAndUpdate(
        id,
        { mainUnit, subUnit },
        { new: true, runValidators: true }
    );

    if (!contract) return next(new AppError("Contract not found", 404));

    logger.info(`Contract units updated: ${contract._id}`);
    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   UPDATE CONTRACT (general)
--------------------------------------------- */
export const updateContract = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const updates = { ...req.body };

    // Parse numeric fields
    if (updates.contractValue) updates.contractValue = parseFloat(updates.contractValue);
    if (updates.consultantValue !== undefined) updates.consultantValue = parseFloat(updates.consultantValue) || 0;
    if (updates.contractDuration) updates.contractDuration = parseInt(updates.contractDuration);
    
    if (updates.cementPrice !== undefined) updates.cementPrice = parseFloat(updates.cementPrice) || 0;
    if (updates.steelPrice !== undefined) updates.steelPrice = parseFloat(updates.steelPrice) || 0;

    // Convert ObjectIds
    if (updates.project && typeof updates.project === 'string' && mongoose.Types.ObjectId.isValid(updates.project)) {
        updates.project = new mongoose.Types.ObjectId(updates.project);
    }
    if (updates.company && typeof updates.company === 'string' && mongoose.Types.ObjectId.isValid(updates.company)) {
        updates.company = new mongoose.Types.ObjectId(updates.company);
    }
    if (updates.billOfQuantities && typeof updates.billOfQuantities === 'string' && mongoose.Types.ObjectId.isValid(updates.billOfQuantities)) {
        updates.billOfQuantities = new mongoose.Types.ObjectId(updates.billOfQuantities);
    }

    if (updates.billOfQuantities) {
        const boq = await billOfQuantitieModel.findById(updates.billOfQuantities)
            .select('company project')
            .lean();
        if (boq) {
            updates.company = boq.company;
            updates.project = boq.project;
        }
    }

    if (typeof updates.organizationalUnit === 'string') {
        try {
            updates.organizationalUnit = JSON.parse(updates.organizationalUnit);
        } catch (e) {
            updates.organizationalUnit = [];
        }
    }

    if (typeof updates.materials === 'string') {
        try {
            updates.materials = JSON.parse(updates.materials);
        } catch (e) {
            updates.materials = [];
        }
    }

    // Handle file operations
    if (req.files?.consultantPdf?.[0] || updates.removeConsultantPdf === 'true') {
        const existingContract = await contractModel.findById(id);
        if (!existingContract) return next(new AppError("Contract not found", 404));

        updates.attachments = { ...existingContract.attachments };

        if (req.files?.consultantPdf?.[0]) {
            updates.attachments.consultantPdf = req.files.consultantPdf[0].relativePath;
        }

        if (updates.removeConsultantPdf === 'true') {
            if (existingContract.attachments?.consultantPdf) {
                await deleteFiles([existingContract.attachments.consultantPdf]);
            }
            delete updates.attachments.consultantPdf;
        }

        delete updates.removeConsultantPdf;

        if (Object.keys(updates.attachments).length === 0) {
            delete updates.attachments;
        }
    }

    // Fetch existing contract
    const contract = await contractModel.findById(id);
    if (!contract) return next(new AppError("Contract not found", 404));

    // Apply updates
    Object.keys(updates).forEach(key => {
        contract[key] = updates[key];
    });

    // remainingValue will be auto-calculated in pre-save
    await contract.save();

    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   DELETE CONTRACT (soft delete)
--------------------------------------------- */
export const deleteContract = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const contract = await contractModel.findByIdAndUpdate(id, {
        isDeleted: true
    }, { new: true });

    if (!contract) return next(new AppError("Contract not found", 404));

    if (contract.attachments) {
        const filesToDelete = Object.values(contract.attachments).filter(Boolean);
        if (filesToDelete.length > 0) {
            await deleteFiles(filesToDelete);
        }
    }

    res.json({ success: true, message: 'Contract deleted successfully' });
});

/* ------------------------------------------
   GET CONTRACTS FOR SELECTION DROPDOWN
--------------------------------------------- */
/* ------------------------------------------
   GET CONTRACTS FOR SELECTION DROPDOWN
--------------------------------------------- */
export const getContractsForSelection = catchAsync(async (req, res, next) => {
    const search = req.query.search || "";
    const limit = parseInt(req.query.limit) || 20;
    const company = req.query.company;
    const project = req.query.project;

    // 1. Build query for BillOfQuantities based on filters (without isDeleted)
    const boqQuery = {}; // <-- تم إزالة isDeleted: false

    if (company && mongoose.Types.ObjectId.isValid(company)) {
        boqQuery.company = company;
    }
    if (project && mongoose.Types.ObjectId.isValid(project)) {
        boqQuery.project = project;
    }

    // Handle organizational unit filter (from middleware)
    if (req.organizationalUnitFilter) {
        let unitFilter = req.organizationalUnitFilter;
        if (Array.isArray(unitFilter)) {
            const validIds = unitFilter.filter(id => mongoose.Types.ObjectId.isValid(id));
            if (validIds.length > 0) {
                boqQuery.organizationalUnit = { $in: validIds };
            } else {
                // No valid units → return empty
                return res.json({ success: true, data: [] });
            }
        } else {
            if (mongoose.Types.ObjectId.isValid(unitFilter)) {
                boqQuery.organizationalUnit = unitFilter;
            } else {
                return res.json({ success: true, data: [] });
            }
        }
    }

    // 2. Get all BOQ IDs that match the filters
    const boqs = await billOfQuantitieModel.find(boqQuery)
        .select('_id')
        .lean();
    const boqIds = boqs.map(b => b._id);

    if (boqIds.length === 0) {
        return res.json({ success: true, data: [] });
    }

    // 3. Find contracts that reference these BOQs
    const contractQuery = {
        isDeleted: false,
        billOfQuantities: { $in: boqIds }
    };

    const contracts = await contractModel.find(contractQuery)
        .populate({
            path: 'billOfQuantities',
            populate: [
                { path: 'project', select: 'name' },
                { path: 'company', select: 'companyName' }
            ]
        })
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean();

    // 4. Transform each contract → extract data from the populated BOQ
    let options = contracts.map(contract => {
        const boq = contract.billOfQuantities || {};
        const projectObj = boq.project || {};
        const companyObj = boq.company || {};

        const contractNumber = boq.contractNumber || '';
        const contractName = boq.name || '';
        const projectName = projectObj.name || '';
        const companyName = companyObj.companyName || '';

        return {
            value: contract._id,
            label: `${contractNumber} - ${contractName}`.trim() || contract._id,
            data: {
                contractNumber,
                contractName,
                project: boq.project,
                projectName,
                company: boq.company,
                companyName,
                securityApprovalCode: boq.committeeNumber,
                contractValue: contract.contractValue,
                totalDisbursed: contract.totalDisbursed,
                remainingValue: contract.remainingValue,
                subUnit: contract.subUnit,
            }
        };
    });

    // 5. Apply search filter in memory (if needed)
    if (search.trim()) {
        const regex = new RegExp(search.trim(), 'i');
        options = options.filter(opt => 
            regex.test(opt.data.contractNumber) || 
            regex.test(opt.data.contractName) || 
            regex.test(opt.data.projectName) || 
            regex.test(opt.data.companyName)
        );
    }

    res.json({ success: true, data: options });
});


/* ------------------------------------------
   GET CONTRACTS BY COMPANIES (for material allocation)
--------------------------------------------- */
export const getContractsByCompanies = catchAsync(async (req, res, next) => {
    try {
        let companyIds = req.query.companyIds;
        if (!Array.isArray(companyIds)) {
            companyIds = companyIds ? companyIds.split(',').map(id => id.trim()) : [];
        }
        companyIds = companyIds.filter(id => mongoose.Types.ObjectId.isValid(id));
        if (companyIds.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid company IDs provided' });
        }

        const projectId = req.query.project && mongoose.Types.ObjectId.isValid(req.query.project)
            ? req.query.project
            : null;

        const boqQuery = {
            company: { $in: companyIds }
        };
        if (projectId) boqQuery.project = projectId;
        if (req.organizationalUnitFilter) {
            boqQuery.organizationalUnit = { $in: [req.organizationalUnitFilter] };
        }

        const allBoqs = await billOfQuantitieModel.find(boqQuery)
            .populate('company', 'companyName _id')
            .populate('project', 'name _id')
            .lean();

        const boqIds = allBoqs.map(b => b._id);
        const contracts = await contractModel.find({
            billOfQuantities: { $in: boqIds },
            isDeleted: false
        })
        .populate({
            path: 'billOfQuantities',
            populate: [
                { path: 'company', select: 'companyName _id' },
                { path: 'project', select: 'name _id' }
            ]
        })
        .lean();

        const boqIdsWithContracts = new Set(
            contracts.map(c => c.billOfQuantities?._id?.toString()).filter(Boolean)
        );

        const availableBoqs = allBoqs.filter(boq => !boqIdsWithContracts.has(boq._id.toString()));

        let indicativeCategoryMap = new Map();
        if (projectId) {
            try {
                const companyObjectIds = companyIds.map(id => new mongoose.Types.ObjectId(id));
                const projectObjectId = new mongoose.Types.ObjectId(projectId);

                const latestTransactions = await materialTransactionModel.aggregate([
                    {
                        $match: {
                            transactionType: 'تسكين علي الشركات',
                            project: projectObjectId,
                            isDeleted: false,
                            company: { $in: companyObjectIds }
                        }
                    },
                    { $sort: { createdAt: -1 } },
                    {
                        $group: {
                            _id: '$company',
                            indicativeCategory: { $first: '$indicativeCategory' }
                        }
                    }
                ]);

                latestTransactions.forEach(item => {
                    if (item._id && item.indicativeCategory) {
                        indicativeCategoryMap.set(item._id.toString(), item.indicativeCategory);
                    }
                });
            } catch (aggError) {
                console.error('Error in aggregate for indicativeCategory:', aggError);
            }
        }

        const contractResults = contracts.map(contract => {
            const boq = contract.billOfQuantities || {};
            const companyId = boq.company?._id?.toString();
            const indicativeCategory = companyId ? indicativeCategoryMap.get(companyId) || 0 : 0;

            return {
                value: contract._id,
                label: `${contract.contractNumber || ''} - ${contract.contractName || ''}`,
                sourceType: 'contract',
                data: {
                    _id: contract._id,
                    contractNumber: contract.contractNumber,
                    contractName: boq.name || contract.contractName,
                    project: boq.project,
                    projectName: boq.project?.name,
                    company: boq.company,
                    companyName: boq.company?.companyName,
                    committeeNumber: boq.committeeNumber,
                    contractValue: contract.contractValue,
                    totalDisbursed: contract.totalDisbursed,
                    remainingValue: contract.remainingValue,
                    steelPrice: boq.steelPrice || 0,
                    cementPrice: boq.cementPrice || 0,
                    entitySteelPrice: boq.entitySteelPrice || 0,
                    entityCementPrice: boq.entityCementPrice || 0,
                    indicativeCategory: indicativeCategory,
                    isContracted: true,
                }
            };
        });

        const boqResults = availableBoqs.map(boq => {
            const boqValue = (boq.disciplines || []).reduce((sum, d) => sum + (d.amount || 0), 0);
            const companyId = boq.company?._id?.toString();
            const indicativeCategory = companyId ? indicativeCategoryMap.get(companyId) || 0 : 0;

            return {
                value: boq._id,
                label: boq.name || boq.committeeNumber || 'بدون اسم',
                sourceType: 'boq',
                data: {
                    _id: boq._id,
                    contractNumber: boq.contractNumber,
                    contractName: boq.name,
                    project: boq.project,
                    projectName: boq.project?.name,
                    company: boq.company,
                    companyName: boq.company?.companyName,
                    committeeNumber: boq.committeeNumber,
                    contractValue: boqValue,
                    totalDisbursed: 0,
                    remainingValue: boqValue,
                    steelPrice: boq.steelPrice || 0,
                    cementPrice: boq.cementPrice || 0,
                    entitySteelPrice: boq.entitySteelPrice || 0,
                    entityCementPrice: boq.entityCementPrice || 0,
                    indicativeCategory: indicativeCategory,
                    isContracted: false,
                }
            };
        });

        const allResults = [...contractResults, ...boqResults];
        res.json({ success: true, data: allResults });
    } catch (error) {
        console.error('Error in getContractsByCompanies:', error);
        return res.status(500).json({ success: false, message: error.message });
    }
});

/* ------------------------------------------
   PROPORTIONAL ALLOCATIONS
--------------------------------------------- */
export const getProportionalAllocations = catchAsync(async (req, res, next) => {
    const { contractIds = [], quantity = 0, value = 0 } = req.body;

    if (!Array.isArray(contractIds) || contractIds.length === 0) {
        return res.status(400).json({ success: false, message: 'contractIds required' });
    }

    const contracts = await contractModel.find({ _id: { $in: contractIds }, isDeleted: false }).select('contractValue materials remainingValue');

    if (contracts.length === 0) return res.status(400).json({ success: false, message: 'No valid contracts' });

    const totalValue = contracts.reduce((sum, c) => sum + (c.contractValue || 0), 0);
    if (totalValue === 0) return res.status(400).json({ success: false, message: 'Total contract value is zero' });

    const allocations = contracts.map((c, idx) => {
        const proportion = (c.contractValue || 0) / totalValue;
        const allocatedQuantity = Math.round((proportion * parseFloat(quantity || 0)) * 1000) / 1000;
        const allocatedValue = Math.round((proportion * parseFloat(value || 0)) * 100) / 100;
        return {
            contract: c._id,
            allocatedQuantity,
            allocatedValue,
            remainingValue: c.remainingValue,
            materials: c.materials
        };
    });

    const sumQty = allocations.reduce((s, a) => s + a.allocatedQuantity, 0);
    const deltaQty = Math.round((parseFloat(quantity || 0) - sumQty) * 1000) / 1000;
    if (Math.abs(deltaQty) > 0) {
        allocations[allocations.length - 1].allocatedQuantity += deltaQty;
    }

    const sumVal = allocations.reduce((s, a) => s + a.allocatedValue, 0);
    const deltaVal = Math.round((parseFloat(value || 0) - sumVal) * 100) / 100;
    if (Math.abs(deltaVal) > 0) {
        allocations[allocations.length - 1].allocatedValue += deltaVal;
    }

    res.json({ success: true, data: allocations });
});

/* ------------------------------------------
   CREATE VARIATION ORDER
--------------------------------------------- */
export const createVariationOrder = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { newValue } = req.body;

    const contract = await contractModel.findById(id);
    if (!contract) return next(new AppError("Contract not found", 404));

    const previousValue = contract.contractValue;
    const difference = newValue - previousValue;
    const type = difference < 0 ? 'decrease' : 'increase';

    const currentYear = new Date().getFullYear();
    const latestVariation = await contractModel.findOne({
        'variationOrders.memoNumber': { $regex: `^${currentYear}/` }
    }).sort({ 'variationOrders.createdAt': -1 });

    let nextMemoNumber = 1;
    if (latestVariation && latestVariation.variationOrders) {
        const latestMemo = latestVariation.variationOrders
            .filter(v => v.memoNumber && v.memoNumber.startsWith(`${currentYear}/`))
            .sort((a, b) => {
                const aNum = parseInt(a.memoNumber.split('/')[1]) || 0;
                const bNum = parseInt(b.memoNumber.split('/')[1]) || 0;
                return bNum - aNum;
            })[0];

        if (latestMemo && latestMemo.memoNumber) {
            const parts = latestMemo.memoNumber.split('/');
            if (parts.length >= 2) {
                nextMemoNumber = parseInt(parts[1]) + 1;
            }
        }
    }

    const memoNumber = `${currentYear}/${nextMemoNumber.toString().padStart(3, '0')}`;

    contract.variationOrders.push({
        type,
        previousValue,
        newValue,
        difference: Math.abs(difference),
        memoNumber,
        notes: '',
        createdBy: req.user._id
    });

    contract.contractValue = newValue;
    // remainingValue will be auto-calculated in pre-save
    await contract.save();

    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   APPROVE VARIATION MEMO (upload notification)
--------------------------------------------- */
export const approveVariationMemo = catchAsync(async (req, res, next) => {
    const { id, memoId } = req.params;
    const { approvalDate } = req.body;

    if (!approvalDate) {
        return next(new AppError("تاريخ التصديق مطلوب", 400));
    }

    const uploadedFile = req.files?.approvalFile?.[0];
    if (!uploadedFile) {
        return next(new AppError("يجب رفع ملف الإخطار", 400));
    }

    const allowedMimes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    const allowedExtensions = [".pdf", ".doc", ".docx"];
    const fileExt = path.extname(uploadedFile.originalname || "").toLowerCase();

    if (!allowedMimes.includes(uploadedFile.mimetype) || !allowedExtensions.includes(fileExt)) {
        return next(new AppError("نوع الملف غير مسموح. المسموح: PDF / DOC / DOCX", 400));
    }

    const parsedApprovalDate = new Date(approvalDate);
    if (Number.isNaN(parsedApprovalDate.getTime())) {
        return next(new AppError("صيغة تاريخ التصديق غير صحيحة", 400));
    }

    const contract = await contractModel.findById(id);
    if (!contract) return next(new AppError("Contract not found", 404));

    const memo = contract.variationOrders.id(memoId);
    if (!memo) {
        return next(new AppError("المذكرة غير موجودة", 404));
    }

    memo.approval_status = true;
    memo.approval_date = parsedApprovalDate;
    memo.approval_file = uploadedFile.relativePath;

    await contract.save();

    res.status(200).json({
        success: true,
        data: {
            memoId: memo._id,
            approval_status: memo.approval_status,
            approval_date: memo.approval_date,
            approval_file: memo.approval_file,
        },
    });
});

/* ------------------------------------------
   GET CONTRACT STATISTICS (dashboard)
--------------------------------------------- */
export const getContractStatistics = catchAsync(async (req, res, next) => {
    const query = { isDeleted: false };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const totalCount = await contractModel.countDocuments(query);
    const totalValueResult = await contractModel.aggregate([
        { $match: query },
        { $group: { _id: null, totalValue: { $sum: "$contractValue" } } }
    ]);
    const totalValue = totalValueResult.length > 0 ? totalValueResult[0].totalValue : 0;
    const activeCount = await contractModel.countDocuments({ ...query, status: 'active' });

    res.json({
        success: true,
        data: { totalCount, totalValue, activeCount }
    });
});

/* ------------------------------------------
   GET LATEST CONTRACTS (dashboard)
--------------------------------------------- */
export const getLatestContracts = catchAsync(async (req, res, next) => {
    const limit = parseInt(req.query.limit) || 5;
    const query = { isDeleted: false };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const contracts = await contractModel.find(query)
        .populate('company', 'companyName')
        .populate('project', 'name')
        .sort({ createdAt: -1 })
        .limit(limit)
        .select('contractNumber contractName contractValue projectName companyName createdAt');

    res.json({ success: true, data: contracts });
});

/* ------------------------------------------
   GET NEXT BATCH NUMBER
--------------------------------------------- */
export const getNextBatchNumber = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const contract = await contractModel.findById(id);
    if (!contract) return next(new AppError("Contract not found", 404));

    const count = await extractAdvanceModel.countDocuments({ contract: id, isDeleted: false });
    const nextBatchNumber = count + 1;

    res.json({ success: true, data: nextBatchNumber });
});

/* ------------------------------------------
   GET CONTRACT BY PROJECT AND COMPANY
--------------------------------------------- */
export const getContractByProjectAndCompany = catchAsync(async (req, res, next) => {
    const { projectId, companyId } = req.query;

    if (!projectId || !companyId) {
        return res.status(400).json({ success: false, message: 'Project ID and Company ID are required' });
    }

    const query = {
        project: projectId,
        company: companyId,
        isDeleted: false
    };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const contract = await contractModel.findOne(query)
        .populate('company', 'companyName')
        .populate('project', 'name')
        .populate('organizationalUnit', 'name type');

    if (!contract) {
        return res.status(404).json({ success: false, message: 'No contract found for this project and company' });
    }

    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   ADD MATERIAL TO CONTRACT
--------------------------------------------- */
export const addMaterialToContract = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const materialData = req.body;

    if (!materialData.name) {
        return res.status(400).json({ success: false, message: 'Material name is required' });
    }
    if (!materialData.quantity || materialData.quantity <= 0) {
        return res.status(400).json({ success: false, message: 'Valid quantity is required' });
    }
    if (!materialData.unit) {
        return res.status(400).json({ success: false, message: 'Unit is required' });
    }
    if (!materialData.unitPrice || materialData.unitPrice <= 0) {
        return res.status(400).json({ success: false, message: 'Valid unit price is required' });
    }

    const contract = await contractModel.findById(id);
    if (!contract) return next(new AppError("Contract not found", 404));

    const totalValue = materialData.quantity * materialData.unitPrice;

    const newMaterial = {
        name: materialData.name,
        quantity: materialData.quantity,
        unit: materialData.unit,
        unitPrice: materialData.unitPrice,
        totalValue: totalValue,
        settledQuantity: 0,
        remainingQuantity: materialData.quantity,
        disbursedValue: 0
    };

    const existingMaterialIndex = contract.materials.findIndex(m => m.name === materialData.name);
    
    if (existingMaterialIndex !== -1) {
        contract.materials[existingMaterialIndex].quantity += materialData.quantity;
        contract.materials[existingMaterialIndex].totalValue += totalValue;
        contract.materials[existingMaterialIndex].remainingQuantity += materialData.quantity;
    } else {
        contract.materials.push(newMaterial);
    }

    // remainingValue will be auto-calculated, but totalDisbursed unchanged
    await contract.save();

    res.json({ success: true, data: contract });
});

/* ------------------------------------------
   EXPORT CONTRACTS TO EXCEL
--------------------------------------------- */
export const exportContractsToExcel = catchAsync(async (req, res, next) => {
    const search = req.query.search || req.body?.search || "";
    const filters = parseContractFilters(req.query.filters || req.body?.filters);

    const rawColumns = req.query.columns ?? req.body?.columns;
    let selectedColumns = [];
    if (Array.isArray(rawColumns)) {
      selectedColumns = rawColumns;
    } else if (typeof rawColumns === "string" && rawColumns.trim()) {
      selectedColumns = rawColumns.split(",").map((column) => column.trim()).filter(Boolean);
    }

    const query = { isDeleted: false };
    if (req.organizationalUnitFilter) query.organizationalUnit = req.organizationalUnitFilter;

    const contracts = await contractModel.find(query)
        .populate({
            path: "billOfQuantities",
            populate: [
                { path: "project", select: "name" },
                { path: "company", select: "companyName" }
            ]
        })
        .sort({ createdAt: -1 })
        .lean();

    const rows = contracts.map((contract) => {
        const boq = contract.billOfQuantities || {};

        return {
            mainUnit: contract.mainUnit || "",
            subUnit: contract.subUnit || "",
            companyName: boq.company?.companyName || contract.companyName || "",
            projectName: boq.project?.name || contract.projectName || "",
            contractName: boq.name || contract.contractName || "",
            contractNumber: boq.contractNumber || contract.contractNumber || "",
            committeeNumber: boq.committeeNumber || contract.committeeNumber || "",
            contractValue: contract.contractValue || 0,
            consultantValue: contract.consultantValue || 0,
            totalDisbursed: contract.totalDisbursed || 0,
            status: contract.status || "",
            createdAt: contract.createdAt ? new Date(contract.createdAt).toLocaleDateString("ar-EG") : "",
        };
    });

    const transformedFilterQuery = buildContractRowFilters(filters);
    const normalizedSearch = String(search || "").trim().toLowerCase();
    const filteredRows = rows.filter((row) => {
        if (normalizedSearch) {
            const searchableValues = [
                row.mainUnit,
                row.subUnit,
                row.companyName,
                row.projectName,
                row.contractName,
                row.contractNumber,
                row.committeeNumber,
            ]
                .map((value) => String(value || "").toLowerCase());

            if (!searchableValues.some((value) => value.includes(normalizedSearch))) {
                return false;
            }
        }

        return matchesContractRowFilters(row, transformedFilterQuery);
    });

    if (!filteredRows.length) return next(new AppError("لا توجد بيانات للتصدير", 404));

    const columnConfig = {
        mainUnit: { header: "التمام الرئيسي", key: "mainUnit", width: 22 },
        subUnit: { header: "التمام الفرعي", key: "subUnit", width: 22 },
        companyName: { header: "اسم الشركة", key: "companyName", width: 25 },
        projectName: { header: "اسم المشروع", key: "projectName", width: 30 },
        contractName: { header: "اسم العقد", key: "contractName", width: 40 },
        contractNumber: { header: "رقم العقد", key: "contractNumber", width: 20 },
        committeeNumber: { header: "رقم اللجنة", key: "committeeNumber", width: 15 },
        contractValue: { header: "قيمة التعاقد", key: "contractValue", width: 15 },
        consultantValue: { header: "قيمة الاستشاري", key: "consultantValue", width: 15 },
        totalDisbursed: { header: "المنصرف الفعلي", key: "totalDisbursed", width: 15 },
        status: { header: "الحالة", key: "status", width: 15 },
        createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 20 },
    };

    const allowedColumnIds = Object.keys(columnConfig);
    const finalColumnIds = selectedColumns.length
      ? selectedColumns.filter((columnId) => allowedColumnIds.includes(columnId))
      : allowedColumnIds;

    if (!finalColumnIds.length) return next(new AppError("لا توجد أعمدة محددة للتصدير", 400));

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("العقود");
    sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

    filteredRows.forEach((row) => {
        const exportedRow = {};
        finalColumnIds.forEach((columnId) => {
            exportedRow[columnId] = row[columnId];
        });
        sheet.addRow(exportedRow);
    });

    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1f4e79" },
    };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=contracts_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
});

/* ------------------------------------------
   GET CONTRACT DASHBOARD
--------------------------------------------- */
export const getContractDashboard = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return next(new AppError("Invalid contract ID", 400));
    }

    const contract = await contractModel.findById(id)
        .populate({
            path: 'billOfQuantities',
            populate: [
                { path: 'project', select: 'name' },
                { path: 'company', select: 'companyName' },
                { path: 'organizationalUnit', select: 'name' }
            ]
        })
        .populate('variationOrders.createdBy', 'name')
        .populate('changeLogs.changedBy', 'name fullNameArabic')
        .lean();

    if (!contract) return next(new AppError("Contract not found", 404));

    const boq = contract.billOfQuantities || {};

    // 1. Review Status
    const reviewStatus = {
        battallion: contract.contractValue || 0,
        management: boq.managementValue || 0,
        entity: boq.consultantValue || 0,
        contractValue: contract.contractValue || 0
    };

    // 2. Disbursement Status
    const extracts = await extractAdvanceModel.find({ contract: id, isDeleted: false })
        .sort({ paymentDate: -1 })
        .lean();

    const paidExtracts = extracts.filter(e => e.status === 'paid');
    const unpaidExtracts = extracts.filter(e => e.status !== 'paid');

    const totalActualDisbursed = extracts.reduce((sum, e) => sum + (e.actualPayment || 0), 0);
    const contractValue = contract.contractValue || 0;
    const disbursementRate = contractValue ? ((totalActualDisbursed / contractValue) * 100).toFixed(2) : 0;
    const remainingToDisbuse = contractValue - totalActualDisbursed;

    const disbursementStatus = {
        totalActualDisbursed,
        disbursementRate,
        remainingToDisbuse,
        extractCount: extracts.length,
        paidExtracts: paidExtracts.map(e => ({
            paymentNumber: e.paymentNumber,
            paymentDate: e.paymentDate,
            actualPayment: e.actualPayment,
            extractDocument: e.attachments?.extractDocument,
            materialsCertificate: e.attachments?.materialsCertificate
        })),
        lastUnpaidExtract: unpaidExtracts.length > 0 ? {
            paymentNumber: unpaidExtracts[0].paymentNumber,
            paymentDate: unpaidExtracts[0].paymentDate,
            actualPayment: unpaidExtracts[0].actualPayment,
            extractDocument: unpaidExtracts[0].attachments?.extractDocument,
            materialsCertificate: unpaidExtracts[0].attachments?.materialsCertificate
        } : null
    };

    // 3. Materials
    const materials = Array.isArray(contract.materials) ? contract.materials : [];
    const totalSupplyValue = materials.reduce((sum, m) => sum + (m.totalValue || 0), 0);
    const totalDeductedValue = materials.reduce((sum, m) => sum + (m.disbursedValue || 0), 0);

    const materialsData = {
        totalSupplyValue,
        totalDeductedValue,
        items: materials.map(m => ({
            name: m.name,
            totalValue: m.totalValue,
            disbursedValue: m.disbursedValue,
            remainingQuantity: m.remainingQuantity
        })).filter(item => item.name)
    };

    // 4. Variation Orders
    const variationOrders = Array.isArray(contract.variationOrders) ? contract.variationOrders : [];

    // 5. Documents
    const docs = contract.attachments || {};
    const extractDocuments = extracts
        .map(e => ({
            paymentNumber: e.paymentNumber,
            extractDocument: e.attachments?.extractDocument,
            materialsCertificate: e.attachments?.materialsCertificate
        }))
        .filter(d => d.extractDocument || d.materialsCertificate);

    const documents = {
        contractDocument: docs.contractDocument,
        securityApproval: docs.securityApproval,
        boqReference: docs.boqReference,
        consultantPdf: docs.consultantPdf,
        extractDocuments
    };

    // 6. Actions Log
    const actionsLog = Array.isArray(contract.changeLogs) ? contract.changeLogs : [];

    const basicInfo = {
        contractValue: contract.contractValue || 0,
        consultantValue: contract.consultantValue || 0,
        projectName: boq.project?.name || contract.projectName || "غير محدد",
        companyName: boq.company?.companyName || contract.companyName || "غير محدد"
    };

    res.json({
        success: true,
        data: {
            basicInfo,
            reviewStatus,
            disbursementStatus,
            materials: materialsData,
            variationOrders,
            documents,
            actionsLog
        }
    });
});
