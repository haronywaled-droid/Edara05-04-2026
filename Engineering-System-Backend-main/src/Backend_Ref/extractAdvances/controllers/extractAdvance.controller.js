// ==================== extractAdvance.controller.js ====================
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import logger from "../../../utils/logger.js";
import extractAdvanceModel from "../models/extractAdvance.model.js";
import { applyColumnFilters } from "../../../utils/applyColumnFilters.js";
import { calculateTotalDeduction, toSafeNumber } from "../utils/deduction.js";


const enrichMaterialsWithDeductions = async ({ contractId, materials = [], excludeExtractId = null }) => {
    if (!contractId || !Array.isArray(materials) || materials.length === 0) {
        return { materials: [], deductedMaterials: 0 };
    }

    const contractModel = (await import('../../contract/models/contract.model.js')).default;
    const billOfQuantitiesModel = (await import('../../billOfQuantitie/models/billOfQuantitie.model.js')).default;

    const contract = await contractModel.findById(contractId).populate('billOfQuantities');
    const boq = contract?.billOfQuantities ? await billOfQuantitiesModel.findById(contract.billOfQuantities) : null;

    const previousExtractsQuery = {
        contract: contractId,
        isDeleted: false
    };

    if (excludeExtractId) previousExtractsQuery._id = { $ne: excludeExtractId };

    const previousExtracts = await extractAdvanceModel.find(previousExtractsQuery);

    const previouslyDeductedMap = {};
    previousExtracts.forEach(extract => {
        if (extract.materials) {
            extract.materials.forEach(mat => {
                const key = mat.materialId.toString();
                previouslyDeductedMap[key] = toSafeNumber(previouslyDeductedMap[key]) + toSafeNumber(mat.currentDeductionQuantity);
            });
        }
    });

    let totalDeducted = 0;

    const enrichedMaterials = materials.map(mat => {
        const contractMaterial = contract?.materials?.find(cm => cm._id.toString() === mat.materialId);
        if (!contractMaterial) return mat;

        const isSteel = contractMaterial.name.toLowerCase().includes('حديد') || contractMaterial.name.toLowerCase().includes('steel');
        const isCement = contractMaterial.name.toLowerCase().includes('اسمنت') || contractMaterial.name.toLowerCase().includes('cement');

        let category = 'متنوع';
        let rate = 0;

        if (isSteel && boq?.steelPrice) {
            category = 'حديد';
            rate = toSafeNumber(boq.steelPrice);
        } else if (isCement && boq?.cementPrice) {
            category = 'اسمنت';
            rate = toSafeNumber(boq.cementPrice);
        }

        const currentDeductionQuantity = toSafeNumber(mat.currentDeductionQuantity);
        const totalDeduction = calculateTotalDeduction(rate, currentDeductionQuantity);

        const allocation = toSafeNumber(contractMaterial.totalValue);
        const previouslyDeducted = toSafeNumber(previouslyDeductedMap[mat.materialId]);
        const remaining = allocation - previouslyDeducted;
        const totalRemaining = remaining - totalDeduction;

        totalDeducted += totalDeduction;

        return {
            materialId: mat.materialId,
            materialName: contractMaterial.name,
            category,
            rate,
            currentDeductionQuantity,
            totalDeduction,
            contractAllocation: allocation,
            previouslyDeducted,
            remaining,
            totalRemaining,
        };
    });

    return {
        materials: enrichedMaterials,
        deductedMaterials: totalDeducted
    };
};

/* ------------------------------------------
   CREATE EXTRACT / ADVANCE
--------------------------------------------- */
export const createExtractAdvance = catchAsync(async (req, res, next) => {
    const data = { ...req.body };

    // Parse numeric fields
    data.contractValue = parseFloat(data.contractValue) || 0;
    data.previousDisbursed = parseFloat(data.previousDisbursed) || 0;
    data.extractValue = parseFloat(data.extractValue) || 0;
    data.advanceValue = parseFloat(data.advanceValue) || 0;
    data.advancePercentage = parseFloat(data.advancePercentage) || 0;
    data.executionPercentage = parseFloat(data.executionPercentage) || 0;

    // Handle materials array
    if (typeof data.materials === 'string') {
        try {
            data.materials = JSON.parse(data.materials);
        } catch (e) {
            data.materials = [];
        }
    } else if (!Array.isArray(data.materials)) {
        data.materials = [];
    }

    // Calculate materials fields if contract is available
    if (data.contract && data.materials.length > 0) {
        const enriched = await enrichMaterialsWithDeductions({
            contractId: data.contract,
            materials: data.materials
        });
        data.materials = enriched.materials;
        data.deductedMaterials = enriched.deductedMaterials;
    } else {
        data.deductedMaterials = 0;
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
    
    // Handle contract field – it could be either a contract or a bill of quantities
    if (data.contract && typeof data.contract === 'string' && mongoose.Types.ObjectId.isValid(data.contract)) {
        const contractModel = (await import('../../contract/models/contract.model.js')).default;
        const billOfQuantitiesModel = (await import('../../billOfQuantitie/models/billOfQuantitie.model.js')).default;
        
        // Try to find as contract first
        const contract = await contractModel.findById(data.contract);
        if (contract) {
            data.contract = new mongoose.Types.ObjectId(data.contract);
            data.billOfQuantities = null;
        } else {
            // Try to find as BOQ
            const boq = await billOfQuantitiesModel.findById(data.contract);
            if (boq) {
                data.billOfQuantities = new mongoose.Types.ObjectId(data.contract);
                data.contract = null;
            } else {
                data.contract = null;
                data.billOfQuantities = null;
            }
        }
    } else {
        data.contract = null;
        data.billOfQuantities = null;
    }

    // Handle organizationalUnit if sent as JSON string
    if (typeof data.organizationalUnit === 'string') {
        try {
            const parsed = JSON.parse(data.organizationalUnit);
            data.organizationalUnit = Array.isArray(parsed) ? parsed : [parsed];
        } catch (e) {
            data.organizationalUnit = [];
        }
    } else if (data.organizationalUnit && !Array.isArray(data.organizationalUnit)) {
        data.organizationalUnit = [data.organizationalUnit];
    } else if (!data.organizationalUnit) {
        data.organizationalUnit = [];
    }

    // Set subUnit from user's organizational unit
    if (req.user && req.user.organizationalUnit) {
        data.subUnit = req.user.organizationalUnit.name || req.user.organizationalUnit;
    }

    // Handle files
    data.attachments = {};
    if (req.files?.extractDocument?.[0]) {
        data.attachments.extractDocument = req.files.extractDocument[0].relativePath;
    }
    if (req.files?.materialsCertificate?.[0]) {
        data.attachments.materialsCertificate = req.files.materialsCertificate[0].relativePath;
    }
    if (req.files?.initialReceiptCommitteeRequest?.[0]) {
        data.attachments.initialReceiptCommitteeRequest = req.files.initialReceiptCommitteeRequest[0].relativePath;
    }
    if (req.files?.advanceDocument?.[0]) {
        data.attachments.advanceDocument = req.files.advanceDocument[0].relativePath;
    }
    if (req.files?.executionCertificate?.[0]) {
        data.attachments.executionCertificate = req.files.executionCertificate[0].relativePath;
    }

    // Calculate previousDisbursed as sum of all previous extractValues for the same contract
    if (data.contract) {
        const previousExtracts = await extractAdvanceModel.find({
            contract: data.contract,
            isDeleted: false
        });
        data.previousDisbursed = previousExtracts.reduce((sum, extract) => sum + (extract.extractValue || 0), 0);

        // Get contract details for validation
        const contractModel = (await import('../../contract/models/contract.model.js')).default;
        const contract = await contractModel.findById(data.contract);
        if (contract) {
            data.contractValue = contract.contractValue;
            data.contractName = contract.contractName;
            data.projectName = contract.projectName;
            data.companyName = contract.companyName;
            data.securityApprovalCode = contract.securityApprovalCode;
            data.subUnit = contract.organizationalUnit?.[0]?.name || data.subUnit;
        }
    }

    // Generate paymentNumber based on contract
    if (data.contract) {
        const existingExtracts = await extractAdvanceModel.find({
            contract: data.contract,
            isDeleted: false
        }).select('paymentNumber').sort({ paymentNumber: -1 }).limit(1);

        if (existingExtracts.length > 0 && existingExtracts[0].paymentNumber) {
            const lastNumber = parseInt(existingExtracts[0].paymentNumber) || 0;
            data.paymentNumber = (lastNumber + 1).toString();
        } else {
            data.paymentNumber = "1";
        }
    } else {
        data.paymentNumber = ``;
    }

    // Calculate netExtract
    data.netExtract = data.extractValue - data.deductedMaterials;
    data.totalDeductedMaterials = data.deductedMaterials;
    data.netExtractWithoutMaterials = data.extractValue;
    data.netExtractWithoutDeductions = data.extractValue;
    data.totalRemainingMaterials = data.contractValue - data.previousDisbursed - data.deductedMaterials;
    data.totalDisbursed = data.previousDisbursed + data.extractValue;
    data.nextNetExtract = data.contractValue - (data.totalRemainingMaterials + data.extractValue);

    // Calculate totalSettledMaterials
    if (data.contract) {
        const previousExtracts = await extractAdvanceModel.find({
            contract: data.contract,
            isDeleted: false
        });
        data.totalSettledMaterials = previousExtracts.reduce((sum, extract) => sum + (extract.deductedMaterials || 0), 0);
    }

    data.totalUnsettledMaterialsOnProjectContracts = Math.max(0, data.contractValue - data.previousDisbursed - data.totalSettledMaterials)||0;

    // For final/closing extracts
    if (['ختامي', 'اول ختامي'].includes(data.extractType)) {
        data.finalInsuranceForClosing = true;
    }

    // For advances
    if (data.extractType === 'سلفة') {
        if (data.advancePercentage && data.advancePercentage > 0) {
            data.advanceValue = (data.advancePercentage / 100) * data.contractValue;
        }
        if (!data.attachments.executionCertificate) {
            return next(new AppError("شهادة نسبة التنفيذ مطلوبة للسلفة", 400));
        }
    }

    if (data.netExtract < 0) {
        return next(new AppError("صافي المستخلص لا يمكن أن يكون بالسالب", 400));
    }

    if (['ختامي', 'اول ختامي'].includes(data.extractType)) {
        if (!data.receiptDate) {
            data.receiptDate = new Date();
        }
    }

    data.initialReceiptCommittee = {
        status: 'pending',
        date: null,
        members: [],
        notes: ''
    };

    data.approvalChecklist = {
        documentsComplete: false,
        extractAmountCorrect: false,
        materialsDeductionValid: false,
        committeeFulfilled: false,
        certificatesValid: false,
        checklistNotes: ''
    };

    const extractAdvance = await extractAdvanceModel.create(data);

    // Update contract's totalDisbursed and remainingValue using find + save
    if (data.contract) {
        const contractModel = (await import('../../contract/models/contract.model.js')).default;
        const contract = await contractModel.findById(data.contract);
        if (contract) {
            contract.totalDisbursed = (contract.totalDisbursed || 0) + data.extractValue;
            await contract.save();
        }
    }

    logger.info(`ExtractAdvance created: ${extractAdvance._id}`);
    res.json({ success: true, data: extractAdvance });
});

/* ------------------------------------------
   GET EXTRACTS / ADVANCES (LIST)
--------------------------------------------- */
export const getExtractAdvances = catchAsync(async (req, res, next) => {
    const { 
        page = 1, 
        limit = 10, 
        search = "", 
        searchField,
        sortBy = "createdAt", 
        sortOrder = "desc",
        filters 
    } = req.query;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, parseInt(limit));
    const query = { isDeleted: false };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    const filtersJson = typeof filters === "string" ? filters : "";

    if (search?.trim()) {
        const regexPattern = { $regex: search.trim(), $options: "i" };
        if (searchField && searchField !== "all") {
            query.$or = [{ [searchField]: regexPattern }];
        } else {
            query.$or = [
                { contractNumber: regexPattern },
                { companyName: regexPattern },
                { projectName: regexPattern },
                { extractType: regexPattern }
            ];
        }
    }

    applyColumnFilters(query, filtersJson);

    const [data, total] = await Promise.all([
        extractAdvanceModel.find(query)
            .populate('project', 'name')
            .populate('company', 'companyName securityApprovalNumber securityApprovalCode')
            .populate({
                path: 'contract',
                select: 'contractNumber contractName billOfQuantities',
                populate: {
                    path: 'billOfQuantities',
                    select: 'name'
                }
            })
            .populate('organizationalUnit', 'name')
            .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum)
            .lean(),
        extractAdvanceModel.countDocuments(query)
    ]);

    res.json({
        success: true,
        data,
        pagination: {
            total,
            page: pageNum,
            pages: Math.ceil(total / limitNum),
            limit: limitNum
        }
    });
});

/* ------------------------------------------
   GET SPECIFIC EXTRACT / ADVANCE (DETAILS)
--------------------------------------------- */
export const getSpecificExtractAdvance = catchAsync(async (req, res, next) => {
    const extractAdvance = await extractAdvanceModel.findById(req.params.id)
        .populate("organizationalUnit", "name")
        .populate("project", "name")
        .populate("company", "companyName securityApprovalNumber securityApprovalCode")
        .populate({
            path: "contract",
            select: "contractNumber contractName billOfQuantities projectName companyName securityApprovalCode contractValue",
            populate: {
                path: "billOfQuantities",
                select: "name steelPrice cementPrice"
            }
        })
        .populate("changeLogs.changedBy", "name email");

    if (!extractAdvance) return next(new AppError("ExtractAdvance not found", 404));
    res.json({ success: true, data: extractAdvance });
});

/* ------------------------------------------
   UPDATE EXTRACT / ADVANCE
--------------------------------------------- */
export const updateExtractAdvance = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const extractAdvance = await extractAdvanceModel.findById(id);
    if (!extractAdvance) return next(new AppError("ExtractAdvance not found", 404));

    const data = { ...req.body };

    // Parse numeric fields
    if (data.contractValue) data.contractValue = parseFloat(data.contractValue) || 0;
    if (data.previousDisbursed) data.previousDisbursed = parseFloat(data.previousDisbursed) || 0;
    if (data.extractValue) data.extractValue = parseFloat(data.extractValue) || 0;
    if (data.advanceValue) data.advanceValue = parseFloat(data.advanceValue) || 0;
    if (data.advancePercentage) data.advancePercentage = parseFloat(data.advancePercentage) || 0;
    if (data.executionPercentage) data.executionPercentage = parseFloat(data.executionPercentage) || 0;
    if (data.deductedMaterials) data.deductedMaterials = parseFloat(data.deductedMaterials) || 0;

    // Handle materials array
    if (typeof data.materials === 'string') {
        try {
            data.materials = JSON.parse(data.materials);
        } catch (e) {
            data.materials = extractAdvance.materials;
        }
    } else if (!Array.isArray(data.materials)) {
        data.materials = extractAdvance.materials;
    }

    const nextContractId = data.contract || extractAdvance.contract;
    if (nextContractId && Array.isArray(data.materials) && data.materials.length > 0) {
        const enriched = await enrichMaterialsWithDeductions({
            contractId: nextContractId,
            materials: data.materials,
            excludeExtractId: extractAdvance._id
        });
        data.materials = enriched.materials;
        data.deductedMaterials = enriched.deductedMaterials;
    } else if (Array.isArray(data.materials) && data.materials.length === 0) {
        data.deductedMaterials = 0;
    }

    // Convert ObjectIds
    if (data.project && typeof data.project === 'string' && mongoose.Types.ObjectId.isValid(data.project)) {
        data.project = new mongoose.Types.ObjectId(data.project);
    }
    if (data.company && typeof data.company === 'string' && mongoose.Types.ObjectId.isValid(data.company)) {
        data.company = new mongoose.Types.ObjectId(data.company);
    }
    if (data.contract && typeof data.contract === 'string' && mongoose.Types.ObjectId.isValid(data.contract)) {
        data.contract = new mongoose.Types.ObjectId(data.contract);
    }

    // Handle organizationalUnit if sent as JSON string
    if (typeof data.organizationalUnit === 'string') {
        try {
            const parsed = JSON.parse(data.organizationalUnit);
            data.organizationalUnit = Array.isArray(parsed) ? parsed : [parsed];
        } catch (e) {}
    }

    // Handle file updates
    if (req.files) {
        if (req.files.extractDocument?.[0]) {
            if (extractAdvance.attachments?.extractDocument) {
                await deleteFiles([extractAdvance.attachments.extractDocument]);
            }
            data.attachments = data.attachments || {};
            data.attachments.extractDocument = req.files.extractDocument[0].relativePath;
        }
        if (req.files.materialsCertificate?.[0]) {
            if (extractAdvance.attachments?.materialsCertificate) {
                await deleteFiles([extractAdvance.attachments.materialsCertificate]);
            }
            data.attachments = data.attachments || {};
            data.attachments.materialsCertificate = req.files.materialsCertificate[0].relativePath;
        }
        if (req.files.initialReceiptCommitteeRequest?.[0]) {
            if (extractAdvance.attachments?.initialReceiptCommitteeRequest) {
                await deleteFiles([extractAdvance.attachments.initialReceiptCommitteeRequest]);
            }
            data.attachments = data.attachments || {};
            data.attachments.initialReceiptCommitteeRequest = req.files.initialReceiptCommitteeRequest[0].relativePath;
        }
        if (req.files.advanceDocument?.[0]) {
            if (extractAdvance.attachments?.advanceDocument) {
                await deleteFiles([extractAdvance.attachments.advanceDocument]);
            }
            data.attachments = data.attachments || {};
            data.attachments.advanceDocument = req.files.advanceDocument[0].relativePath;
        }
        if (req.files.executionCertificate?.[0]) {
            if (extractAdvance.attachments?.executionCertificate) {
                await deleteFiles([extractAdvance.attachments.executionCertificate]);
            }
            data.attachments = data.attachments || {};
            data.attachments.executionCertificate = req.files.executionCertificate[0].relativePath;
        }
    }

    // Merge attachments with existing
    if (data.attachments) {
        data.attachments = { ...extractAdvance.attachments, ...data.attachments };
    }

    // Calculate netExtract if extractValue or deductedMaterials changed
    if (data.extractValue !== undefined || data.deductedMaterials !== undefined) {
        const extractVal = data.extractValue !== undefined ? data.extractValue : extractAdvance.extractValue;
        const deductedMat = data.deductedMaterials !== undefined ? data.deductedMaterials : extractAdvance.deductedMaterials;
        data.netExtract = extractVal - deductedMat;
        const contractVal = data.contractValue !== undefined ? data.contractValue : extractAdvance.contractValue;
        const totalRemainingMaterials = data.totalRemainingMaterials !== undefined
            ? data.totalRemainingMaterials
            : extractAdvance.totalRemainingMaterials;
        data.nextNetExtract = contractVal - (totalRemainingMaterials + extractVal);
    }

    // Apply updates
    Object.keys(data).forEach(key => {
        if (data[key] !== undefined) {
            extractAdvance[key] = data[key];
        }
    });

    extractAdvance.changeLogs.push({
        changedBy: req.user._id,
        fromStage: 'update',
        toStage: 'updated',
        notes: ['تم تحديث المستخلص/السلفة'],
        createdAt: new Date()
    });

    await extractAdvance.save();

    logger.info(`ExtractAdvance updated: ${extractAdvance._id}`);
    res.json({ success: true, data: extractAdvance, message: 'تم تحديث المستخلص/السلفة بنجاح' });
});

/* ------------------------------------------
   DELETE EXTRACT / ADVANCE (SOFT DELETE)
--------------------------------------------- */
export const deleteExtractAdvance = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const extractAdvance = await extractAdvanceModel.findById(id);
    if (!extractAdvance) return next(new AppError("ExtractAdvance not found", 404));

    extractAdvance.isDeleted = true;
    extractAdvance.changeLogs.push({
        changedBy: req.user._id,
        fromStage: extractAdvance.status,
        toStage: 'deleted',
        notes: ['تم حذف المستخلص/السلفة'],
        createdAt: new Date()
    });
    await extractAdvance.save();

    // Update contract's totalDisbursed (decrement)
    if (extractAdvance.contract) {
        const contractModel = (await import('../../contract/models/contract.model.js')).default;
        const contract = await contractModel.findById(extractAdvance.contract);
        if (contract) {
            contract.totalDisbursed = Math.max(0, (contract.totalDisbursed || 0) - extractAdvance.extractValue);
            await contract.save();
        }
    }

    logger.info(`ExtractAdvance deleted: ${extractAdvance._id}`);
    res.json({ success: true, message: 'تم حذف المستخلص/السلفة بنجاح' });
});

/* ------------------------------------------
   EXPORT EXTRACTS / ADVANCES TO EXCEL
--------------------------------------------- */
export const exportExtractAdvancesToExcel = catchAsync(async (req, res, next) => {
    const search = req.body?.search || req.query?.search || "";
    const filtersJson = req.body?.filters || req.query?.filters || "";
    const selectedColumns = (() => {
        const requestColumns = req.body?.columns ?? req.query?.columns;
        if (Array.isArray(requestColumns)) return requestColumns;
        if (typeof requestColumns === "string") {
            try {
                const parsed = JSON.parse(requestColumns);
                return Array.isArray(parsed) ? parsed : [];
            } catch {
                return [];
            }
        }
        return [];
    })();

    const columnConfig = {
        committeeNumber: { header: "رقم اللجنة", key: "committeeNumber", width: 15 },
        contractNumber: { header: "اسم العقد", key: "contractNumber", width: 20 },
        extractNumber: { header: "رقم المستخلص", key: "extractNumber", width: 15 },
        extractType: { header: "نوع المستخلص", key: "extractType", width: 18 },
        companyName: { header: "الشركة", key: "companyName", width: 25 },
        projectName: { header: "المشروع", key: "projectName", width: 30 },
        mainUnit: { header: "الوحدة الرئيسية", key: "mainUnit", width: 20 },
        subUnit: { header: "الوحدة الفرعية", key: "subUnit", width: 20 },
        extractValue: { header: "قيمة المستخلص", key: "extractValue", width: 15 },
        totalDeductedMaterials: { header: "اجمالي الخامات المخصمة", key: "totalDeductedMaterials", width: 20 },
        netExtract: { header: "صافي المستخلص", key: "netExtract", width: 18 },
        status: { header: "الحالة", key: "status", width: 15 },
        createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 20 },
    };
    const allowedColumnIds = Object.keys(columnConfig);
    const finalColumnIds = selectedColumns.length
        ? selectedColumns.filter((id) => allowedColumnIds.includes(id))
        : allowedColumnIds;

    if (!finalColumnIds.length) {
        return next(new AppError("لا توجد أعمدة محددة للتصدير", 400));
    }

    const query = { isDeleted: { $ne: true } };
    if (search?.trim()) {
        const regexPattern = { $regex: search.trim(), $options: "i" };
        query.$or = [
            { contractNumber: regexPattern },
            { companyName: regexPattern },
            { projectName: regexPattern },
            { extractType: regexPattern }
        ];
    }

    applyColumnFilters(query, filtersJson);

    if (req.organizationalUnitFilter) query.organizationalUnit = req.organizationalUnitFilter;

    const items = await extractAdvanceModel.find(query)
        .populate('contract', 'contractNumber contractName')
        .populate('company', 'companyName')
        .populate('project', 'name')
        .sort({ createdAt: -1 })
        .lean();

    if (!items.length) return next(new AppError("لا توجد بيانات للتصدير", 404));

    const billOfQuantityIds = [...new Set(
        items
            .map((item) => item.billOfQuantities?.toString?.() || item.billOfQuantities)
            .filter(Boolean)
    )];

    let billOfQuantityMap = new Map();
    if (billOfQuantityIds.length) {
        const billOfQuantitiesModel = (await import('../../billOfQuantitie/models/billOfQuantitie.model.js')).default;
        const billOfQuantities = await billOfQuantitiesModel.find({ _id: { $in: billOfQuantityIds } })
            .select('contractNumber committeeNumber')
            .lean();

        billOfQuantityMap = new Map(
            billOfQuantities.map((boq) => [boq._id.toString(), boq])
        );
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("المستخلصات");
    sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

    items.forEach((item) => {
        const boqData = item.billOfQuantities
            ? billOfQuantityMap.get(item.billOfQuantities.toString())
            : null;

        const rowData = {
            committeeNumber: item.committeeNumber || boqData?.committeeNumber || "",
            contractNumber: item.contract?.contractName || boqData?.contractName || item.contractName || "",
            extractNumber: item.paymentNumber || item.extractNumber || "",
            extractType: item.extractType || "",
            companyName: item.company?.companyName || item.companyName || "",
            projectName: item.project?.name || item.projectName || "",
            mainUnit: item.mainUnit || "",
            subUnit: item.subUnit || "",
            extractValue: item.extractType === "سلفة" ? (item.advanceValue || 0) : (item.extractValue || item.totalValue || 0),
            totalDeductedMaterials: item.totalDeductedMaterials || 0,
            netExtract: item.netExtract || 0,
            status: item.status || "",
            createdAt: item.createdAt ? new Date(item.createdAt).toLocaleDateString("ar-EG") : "",
        };

        const filteredRowData = finalColumnIds.reduce((acc, columnId) => {
            const key = columnConfig[columnId].key;
            acc[key] = rowData[key];
            return acc;
        }, {});

        sheet.addRow(filteredRowData);
    });

    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1f4e79" },
    };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=extract_advances_${new Date().toISOString().slice(0, 10)}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
});

export const updateExtractAdvanceStatus = catchAsync(async (req, res, next) => {
    const { id, stepName } = req.params;

    const extractAdvance = req.extractAdvance || await extractAdvanceModel.findById(id);
    if (!extractAdvance || extractAdvance.isDeleted) {
        return next(new AppError("Extract advance not found", 404));
    }

    const workflow = {
        REVIEW: ["TECHNICAL", null],
        TECHNICAL: ["GENERAL", "REVIEW"],
        GENERAL: ["SENT", "TECHNICAL"],
        SENT: [null, "GENERAL"]
    };

    const current = extractAdvance.status;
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
    const normalizedNotes = Array.isArray(notes)
        ? notes
        : notes
            ? [notes]
            : [];

    const uploadedAttachment = req.files?.attachment?.[0]?.relativePath;

    if (!extractAdvance.changeLogs) extractAdvance.changeLogs = [];
    extractAdvance.changeLogs.push({
        changedBy: req.user._id,
        fromStage: current,
        toStage: nextStatus,
        notes: normalizedNotes,
        attachments: uploadedAttachment ? { boqPdf: uploadedAttachment } : undefined,
    });

    extractAdvance.status = nextStatus;
    await extractAdvance.save();

    res.status(200).json({ success: true, data: extractAdvance });
});
