import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import logger from "../../../utils/logger.js";
import ExcelJS from "exceljs";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import billOfQuantitieModel from "../models/billOfQuantitie.model.js";
import contractModel from "../../contract/models/contract.model.js";
import { SUGGESTION_REGISTRY } from "../../suggestions/registry.js";
import { buildFilters } from "../../../utils/buildFilters.js";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const sanitizeBoqFilters = (filters = {}) => {
    const sanitized = {};
    const allowedKeys = new Set([
        "project",
        "company",
        "status",
        "name",
        "committeeNumber",
        "contractNumber",
        "mainUnit",
        "subUnit",
        "companyName",
        "projectName",
    ]);

    if (typeof filters !== "object" || Array.isArray(filters) || filters === null) {
        return sanitized;
    }

    Object.entries(filters).forEach(([key, value]) => {
        if (!allowedKeys.has(key) || value === undefined || value === null || value === "") return;

        if (key === "project" || key === "company") {
            if (typeof value === "string" && OBJECT_ID_REGEX.test(value)) {
                sanitized[key] = value;
            }
            return;
        }

        if (typeof value === "string" || typeof value === "number") {
            sanitized[key] = value;
            return;
        }

        if (typeof value === "object" && !Array.isArray(value) && (value.mode === "in" || value.mode === "range")) {
            sanitized[key] = value;
        }
    });

    return sanitized;
};

export const createBillOfQuantitie = catchAsync(async (req, res, next) => {
    const data = { ...req.body, disciplines: JSON.parse(req.body.disciplines), attachments: {} };
    console.log(req.files.boqExcel[0].relativePath);
    if (req.files?.boqExcel?.[0]) {
        const file = req.files.boqExcel[0];
        data.attachments.boqExcel = file.relativePath;
    }
    if (req.files?.boqPdf?.[0]) {
        const file = req.files.boqPdf[0];
        data.attachments.boqPdf = file.relativePath;
    }
    if (req.files?.priceAnalysisPdf?.[0]) {
        const file = req.files.priceAnalysisPdf[0];
        data.attachments.priceAnalysisPdf = file.relativePath;
    }
    if (req.files?.approvedDrawingsPdf?.[0]) {
        const file = req.files.approvedDrawingsPdf[0];
        data.attachments.approvedDrawingsPdf = file.relativePath;
    }
    if (req.files?.approvedDrawingsDwg?.[0]) {
        const file = req.files.approvedDrawingsDwg[0];
        data.attachments.approvedDrawingsDwg = file.relativePath;
    }
    if (req.files?.consultantApprovalPdf?.[0]) {
        const file = req.files.consultantApprovalPdf[0];
        data.attachments.consultantApprovalPdf = file.relativePath;
    }
    if (req.files?.companyProfilePdf?.[0]) {
        const file = req.files.companyProfilePdf[0];
        data.attachments.companyProfilePdf = file.relativePath;
    }
    const BillOfQuantitie = await billOfQuantitieModel.create(data);
    logger.info(`Company created: ${BillOfQuantitie._id}`);
    res.json({ success: true, data: BillOfQuantitie });
});

// get all projects
export const getAllBillOfQuantitie = catchAsync(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder || "desc";

    let filters = {};
    if (req.query.filters) {
        try {
            const parsed = JSON.parse(req.query.filters);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                filters = sanitizeBoqFilters(parsed);
            }
        } catch (_) {
            // malformed JSON — proceed with no filters
        }
    }

    const query = { isDeleted: false };
    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }
    const config = SUGGESTION_REGISTRY["bill-of-quantities"];

    // 🔹 regex search على globalFields
    if (search && config.globalFields?.length > 0) {
        const regex = new RegExp(search, "i");
        query.$or = config.globalFields.map((field) => ({
            [field]: regex
        }));
    }

    const { project, company, ...stringFilters } = filters;

    if (project) {
        query.project = project;
    }

    if (company) {
        query.company = company;
    }

    Object.assign(query, buildFilters(stringFilters, config));

    const options = {
        page,
        limit,
        sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
        lean: true,
    };

    const bills = await billOfQuantitieModel.paginate({ ...query, isDeleted: false }, options);

    // 🔹 populate virtuals manually with updated select fields
    await billOfQuantitieModel.populate(bills.docs, [
        { path: 'project', select: 'name' },
        { path: 'company', select: 'companyName securityApprovalNumber securityApprovalCode' }, // UPDATED: Added securityApprovalNumber and securityApprovalCode
        { path: 'organizationalUnit', select: 'name' }
    ]);

    res.status(200).json({
        success: true,
        data: bills.docs,
        total: bills.totalDocs,
        limit: bills.limit,
        page: bills.page,
        totalPages: bills.totalPages,
    });
});

export const exportBillOfQuantitiesToExcel = catchAsync(async (req, res, next) => {
    const search = req.body.search || "";
    let parsedFilters = {};
    if (typeof req.body.filters === "string" && req.body.filters.trim()) {
        try {
            parsedFilters = JSON.parse(req.body.filters);
        } catch (_) {
            parsedFilters = {};
        }
    } else if (req.body.filters && typeof req.body.filters === "object" && !Array.isArray(req.body.filters)) {
        parsedFilters = req.body.filters;
    }
    const selectedColumns = Array.isArray(req.body.columns) ? req.body.columns : [];

    const filters = sanitizeBoqFilters(parsedFilters);
    const columnConfig = {
        name: { header: "اسم المقايسة", key: "name", width: 25 },
        companyName: { header: "اسم الشركة", key: "companyName", width: 25 },
        projectName: { header: "اسم المشروع", key: "projectName", width: 25 },
        projectDuration: { header: "مدة المشروع", key: "projectDuration", width: 15 },
        area: { header: "مساحة المسطح", key: "area", width: 15 },
        completionPercentage: { header: "نسبة التنفيذ", key: "completionPercentage", width: 15 },
        mainUnit: { header: "التمام الرئيسي", key: "mainUnit", width: 20 },
        subUnit: { header: "التمام الفرعي", key: "subUnit", width: 20 },
        committeeNumber: { header: "رقم اللجنة", key: "committeeNumber", width: 20 },
        contractNumber: { header: "رقم العقد", key: "contractNumber", width: 20 },
        consultantValue: { header: "قيمة الاستشاري", key: "consultantValue", width: 20 },
        managementValue: { header: "قيمة الإدارة", key: "managementValue", width: 20 },
        status: { header: "الحالة", key: "status", width: 20 },
        createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 20 },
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

    if (search) {
        query.$or = [
            { name: { $regex: new RegExp(escapeRegExp(search), "i") } },
            { committeeNumber: { $regex: new RegExp(escapeRegExp(search), "i") } },
            { contractNumber: { $regex: new RegExp(escapeRegExp(search), "i") } },
        ];
    }

    const { project, company, ...stringFilters } = filters;
    if (project) query.project = project;
    if (company) query.company = company;

    const config = SUGGESTION_REGISTRY["bill-of-quantities"];
    Object.assign(query, buildFilters(stringFilters, config));

    const boqs = await billOfQuantitieModel.find(query)
        .populate("company", "companyName")
        .populate("project", "name")
        .sort({ createdAt: -1 })
        .lean();

    const normalizedExtraFilters = {
        companyName: stringFilters.companyName,
        projectName: stringFilters.projectName,
    };

    const filteredBoqs = boqs.filter((boq) => {
        if (normalizedExtraFilters.companyName) {
            const value = boq.company?.companyName || "";
            if (!String(value).toLowerCase().includes(String(normalizedExtraFilters.companyName).toLowerCase())) return false;
        }
        if (normalizedExtraFilters.projectName) {
            const value = boq.project?.name || "";
            if (!String(value).toLowerCase().includes(String(normalizedExtraFilters.projectName).toLowerCase())) return false;
        }
        return true;
    });

    if (!filteredBoqs.length) {
        return next(new AppError("لا توجد بيانات للتصدير", 404));
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("المقايسات");
    sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

    filteredBoqs.forEach((boq) => {
        sheet.addRow({
            name: boq.name || "",
            companyName: boq.company?.companyName || "",
            projectName: boq.project?.name || "",
            projectDuration: boq.projectDuration || "",
            area: boq.area || "",
            completionPercentage: boq.completionPercentage || "",
            mainUnit: boq.mainUnit || "",
            subUnit: boq.subUnit || "",
            committeeNumber: boq.committeeNumber || "",
            contractNumber: boq.contractNumber || "",
            consultantValue: boq.consultantValue || 0,
            managementValue: boq.managementValue || 0,
            status: boq.status || "",
            createdAt: boq.createdAt ? new Date(boq.createdAt).toLocaleDateString("ar-EG") : "",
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
        `attachment; filename=bill_of_quantities_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    await workbook.xlsx.write(res);
    res.end();
});

export const getSpecificBillOfQuantitie = catchAsync(async (req, res, next) => {
    try {
        const bill = await billOfQuantitieModel.findById(req.params.id)
            .populate({
                path: "organizationalUnit",
            })
            .populate({
                path: "project",
            })
            .populate({
                path: "company",
            })
            .populate({
                path: "changeLogs.changedBy",
            });

        if (!bill) return next(new AppError("bill not found", 404));

        res.json({ success: true, data: bill });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

export const deleteBillOfQuantitie = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const boq = await billOfQuantitieModel.findById(id);

    if (!boq || boq.isDeleted) {
        return next(new AppError("المقايسة غير موجودة", 404));
    }

    boq.isDeleted = true;
    await boq.save();

    res.status(200).json({
        success: true,
        message: "تم حذف المقايسة بنجاح",
    });
});

export const getBOQsByCompanies = (companyIds, projectId) => {
  return apiClient.get('/boqs/by-companies', {
    params: { companies: companyIds.join(','), project: projectId }
  });
};

export const updateBOQ = (boqId, updateData) => {
  return apiClient.patch(`/boqs/${boqId}`, updateData);
};

export const updateStepOfBillOfQuantitie = catchAsync(async (req, res, next) => {
    /*
     * body {
    notes : ["comment1","comment2"]
        } 
     * files {
        boqPdf : file
        }
    * params {
        id : id
        stepName : stepName //next | prev
        }
     */

    const { id, stepName } = req.params;
    const { notes } = req.body;
    const boqPdf = req.files?.boqPdf?.[0]?.relativePath;
    const boq = req.boq || await billOfQuantitieModel.findById(id);
    if (!boq) return next(new AppError("BOQ not found", 404));

    const workflow = {
        REVIEW: ["TECHNICAL"],
        TECHNICAL: ["GENERAL", "REVIEW"],
        GENERAL: ["SENT", "REVIEW"]
    };
    const currentStatus = boq.status;
    let nextStatus;
    if (stepName === "next") {
        nextStatus = workflow[currentStatus]?.[0];
        if (!boqPdf) return next(new AppError("يجب رفع المستند ممضي", 400));
    } else if (stepName === "prev") {
        nextStatus = workflow[currentStatus]?.[1];
    } else {
        return next(new AppError("Invalid stepName", 400));
    }
    if (!nextStatus) return next(new AppError("لا يمكن تحديث الحالة", 400));
    // تحديث status
    boq.status = nextStatus;
    // إضافة التعديلات في changeLogs
    if (!boq.changeLogs) {
        boq.changeLogs = [];

    }
    const normalizedNotes = Array.isArray(notes)
        ? notes
        : notes
            ? [notes]
            : [];

    boq.changeLogs.push({
        changedBy: req.user._id,
        fromStage: currentStatus,
        toStage: nextStatus,
        notes: normalizedNotes,
        attachments: boqPdf ? { boqPdf } : {}
    });
    console.log(boq.changeLogs);

    await boq.save();
    res.status(200).json({ status: "success", data: boq });
});

export const confirmBillOfQuantitie = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const confirmationFile = req.files?.confirmationFile?.[0]?.relativePath;

  // Fetch BOQ with required references
  const billOfQuantities = await billOfQuantitieModel
    .findById(id)
    .populate("project company");

  // Validate BOQ existence
  if (!billOfQuantities) {
    return next(new AppError("Bill of Quantities not found", 404));
  }

  // Check if BOQ is already processed
  if (billOfQuantities.isDeleted) {
    return next(new AppError("This Bill of Quantities has already been processed", 400));
  }

  // Verify all prerequisite data is complete
  const incompleteSections = [];
  
  if (!billOfQuantities.managementValue || !billOfQuantities.attachments?.managementValueFile) {
    incompleteSections.push("Management Value section");
  }
  
  if (!billOfQuantities.consultantValue || !billOfQuantities.attachments?.consultantValueFile) {
    incompleteSections.push("Consultant Value section");
  }
  
  if (!billOfQuantities.committeeNumber || !billOfQuantities.contractNumber) {
    incompleteSections.push("Committee and Contract Numbers");
  }

  if (incompleteSections.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Cannot process confirmation. Please complete: ${incompleteSections.join(", ")}`
    });
  }

  // Calculate total contract value from disciplines
  const totalContractValue = billOfQuantities.disciplines?.reduce(
    (sum, discipline) => sum + (discipline.amount || 0), 
    0
  ) || 0;

  // Prepare contract data (only fields present in schema)
  const contractData = {
    billOfQuantities: billOfQuantities._id,
    contractDate: new Date(), // Current date as contract date
    status: 'REVIEW', // Initial status as per schema
    project: billOfQuantities.project._id,
    company: billOfQuantities.company._id,
    organizationalUnit: billOfQuantities.organizationalUnit,
    committeeNumber: billOfQuantities.committeeNumber,
    contractValue: totalContractValue, // Sum of discipline amounts
    contractName: billOfQuantities.name,
  };

  // Create the contract
  const newContract = await contractModel.create(contractData);

  // Mark BOQ as processed
  billOfQuantities.isDeleted = true;
  billOfQuantities.isContracted = true;
  await billOfQuantities.save();

  // Return success response
  res.status(201).json({
    success: true,
    data: newContract
  });
});
// Add consultant value and file to BOQ
export const addConsultantValue = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { consultantValue } = req.body;
    const consultantValueFile = req.files?.consultantValueFile?.[0]?.relativePath;

    const boq = await billOfQuantitieModel.findById(id);
    if (!boq) return next(new AppError("BOQ not found", 404));

    if (boq.isDeleted) return next(new AppError("Cannot add consultant value to a confirmed BOQ", 400));

    // Update consultant value and file
    if (consultantValue !== undefined) {
        boq.consultantValue = parseFloat(consultantValue);
    }
    
    if (consultantValueFile) {
        // Delete old file if exists
        if (boq.attachments?.consultantValueFile) {
            deleteFiles([boq.attachments.consultantValueFile]);
        }
        boq.attachments.consultantValueFile = consultantValueFile;
    }

    await boq.save();

    res.status(200).json({ success: true, data: boq });
});

// Add management value and file to BOQ
export const addManagementValue = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { managementValue } = req.body;
    const managementValueFile = req.files?.managementValueFile?.[0]?.relativePath;

    const boq = await billOfQuantitieModel.findById(id);
    if (!boq) return next(new AppError("BOQ not found", 404));

    if (boq.isDeleted) return next(new AppError("Cannot add management value to a confirmed BOQ", 400));

    // Update management value and file
    if (managementValue !== undefined) {
        boq.managementValue = parseFloat(managementValue);
    }
    
    if (managementValueFile) {
        // Delete old file if exists
        if (boq.attachments?.managementValueFile) {
            deleteFiles([boq.attachments.managementValueFile]);
        }
        boq.attachments.managementValueFile = managementValueFile;
    }

    await boq.save();

    res.status(200).json({ success: true, data: boq });
});

// Add numbers to BOQ
export const addNumbers = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { committeeNumber, contractNumber } = req.body;

    const boq = await billOfQuantitieModel.findById(id);
    if (!boq) return next(new AppError("BOQ not found", 404));

    if (boq.isDeleted) return next(new AppError("Cannot add numbers to a confirmed BOQ", 400));

    // Update committee number and contract number
    if (committeeNumber !== undefined) {
        boq.committeeNumber = committeeNumber;
    }
    
    if (contractNumber !== undefined) {
        boq.contractNumber = contractNumber;
    }

    await boq.save();

    res.status(200).json({ success: true, data: boq });
});

export const updateBillOfQuantitie = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const boq = await billOfQuantitieModel.findById(id);
    if (!boq) return next(new AppError("BOQ not found", 404));

    const data = { ...req.body };

    if (req.body.disciplines) {
        data.disciplines = JSON.parse(req.body.disciplines);
    }

    if (!data.attachments) data.attachments = { ...boq.attachments };

    const fileFields = [
        "boqExcel",
        "boqPdf",
        "priceAnalysisPdf",
        "approvedDrawingsPdf",
        "approvedDrawingsDwg",
        "consultantApprovalPdf",
        "companyProfilePdf"
    ];

    fileFields.forEach(field => {
        if (req.files?.[field]?.[0]) {
            // Delete old file if exists
            if (boq.attachments?.[field]) {
                deleteFiles([boq.attachments[field]]);
            }
            data.attachments[field] = req.files[field][0].relativePath;
        }
    });

    const updatedBoq = await billOfQuantitieModel.findByIdAndUpdate(id, data, {
        new: true,
        runValidators: true
    });

    res.status(200).json({ success: true, data: updatedBoq });
});
export const addUnits = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { mainUnit, subUnit } = req.body;

        if (!mainUnit || !subUnit) {
            return res.status(400).json({
                status: 'error',
                message: 'Main unit and sub unit are required'
            });
        }

        const boq = await billOfQuantitieModel.findByIdAndUpdate(
            id,
            { mainUnit, subUnit },
            { new: true, runValidators: true }
        );

        if (!boq) {
            return res.status(404).json({
                status: 'error',
                message: 'Bill of quantity not found'
            });
        }

        res.status(200).json({ success: true, data: boq });
    } catch (error) {
        console.error('Error adding units:', error);
        res.status(500).json({
            status: 'error',
            message: error.message
        });
    }
};
// Get bill of quantities options for selection dropdown
export const getBillOfQuantitiesOptions = catchAsync(async (req, res, next) => {
    const search = req.query.search || "";
    const limit = parseInt(req.query.limit) || 20;
    const company = req.query.company;
    const project = req.query.project;

    const query = { isDeleted: false };
    
    // Add company filter if provided
    if (company) {
        query.company = company;
    }

    // Add project filter if provided
    if (project) {
        query.project = project;
    }
    
    // Apply organizational unit filter if exists
    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    // Apply search filter
    if (search.trim()) {
        const regex = new RegExp(escapeRegExp(search.trim()), "i");
        query.$or = [
            { name: regex },
            { committeeNumber: regex },
            { contractNumber: regex }
        ];
    }

    const boqs = await billOfQuantitieModel
        .find(query)
        .populate('project', 'name')
        .populate('company', 'companyName')
        .select('_id name committeeNumber contractNumber project company disciplines')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

    // Format for select dropdown
    const options = boqs.map(boq => ({
        value: boq._id,
        label: `${boq.name || boq.committeeNumber || boq.contractNumber || 'بدون اسم'}`,
        data: boq // Include full data for reference
    }));

    res.status(200).json({ success: true, data: options });
});
