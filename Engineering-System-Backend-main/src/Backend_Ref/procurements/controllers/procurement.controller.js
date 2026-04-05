// ==========================================
// ملف: procurement.controller.js (محدث بالكامل)
// ==========================================
import ExcelJS from "exceljs";
import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import { buildFilters } from "../../../utils/buildFilters.js";
import procurementModel from "../models/procurement.model.js";
import { SUGGESTION_REGISTRY } from "../../suggestions/registry.js";
import logger from "../../../utils/logger.js";

// ---------------------------------------------------------------------
// Helper: parse JSON fields sent from frontend selects
const parseJSONFields = (body) => {
  const parsed = { ...body };
  ['procurementType', 'project', 'company'].forEach(field => {
    if (parsed[field] && typeof parsed[field] === 'string' && parsed[field].startsWith('{')) {
      try {
        const parsedObj = JSON.parse(parsed[field]);
        parsed[field] = parsedObj.value || parsedObj;
      } catch (e) {}
    }
  });
  if (typeof parsed.organizationalUnit === 'string') {
    try {
      parsed.organizationalUnit = JSON.parse(parsed.organizationalUnit);
    } catch {
      parsed.organizationalUnit = [];
    }
  } else if (!parsed.organizationalUnit) {
    parsed.organizationalUnit = [];
  }
  return parsed;
};

// ---------------------------------------------------------------------
// Create a variation order for a procurement
export const createVariationOrder = catchAsync(async (req, res, next) => {
  console.log('🔥 Received body:', req.body);

  const procurement = await procurementModel.findById(req.params.id);
  if (!procurement || procurement.isDeleted) {
    return next(new AppError('Procurement not found', 404));
  }

  // Ensure variationOrders array exists
  if (!procurement.variationOrders) {
    procurement.variationOrders = [];
  }

  // Convert and validate numeric fields
  const previousValue = Number(req.body.previousValue);
  const newValue = Number(req.body.newValue);

  if (isNaN(previousValue) || isNaN(newValue)) {
    return next(new AppError('previousValue and newValue must be valid numbers', 400));
  }

  // Prepare the variation order data
  const variationData = {
    ...req.body,
    previousValue,
    newValue,
    difference: newValue - previousValue,
    createdBy: req.user?._id,
    createdAt: new Date()
  };

  // Validate type
  if (!variationData.type || !['increase', 'decrease'].includes(variationData.type)) {
    return next(new AppError('Invalid or missing variation type', 400));
  }

  try {
    // Add the variation order to the array
    procurement.variationOrders.push(variationData);

    // 🟢 UPDATE THE PROCUREMENT'S MAIN VALUE TO THE NEW VALUE
    procurement.value = newValue;

    // Save the document
    await procurement.save();

    res.status(201).json({ success: true, data: variationData });
  } catch (error) {
    console.error('❌ Validation error:', error.errors);
    return next(new AppError(error.message, 400));
  }
});

// ---------------------------------------------------------------------
// Get all procurements with pagination, search, filters
export const getProcurements = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const search = req.query.search || "";
  const sortBy = req.query.sortBy || "createdAt";
  const sortOrder = req.query.sortOrder || "desc";
  const materialType = req.query.materialType;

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
  if (materialType) {
    query.procurementType = materialType; // <-- إضافة فلتر نوع المادة
  }
  if (req.organizationalUnitFilter) {
    query.organizationalUnit = req.organizationalUnitFilter;
  }

  const config = SUGGESTION_REGISTRY["procurements"] || { globalFields: [] };

  if (search && config?.globalFields?.length) {
    const regex = new RegExp(escapeRegExp(search), "i");
    query.$or = config.globalFields.map(field => ({ [field]: regex }));
  }

  Object.assign(query, buildFilters(filters, config));

  const options = {
    page,
    limit,
    sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
    populate: [
      { path: "company", select: "companyName securityApprovalNumber securityApprovalCode" },
      { path: "project", select: "name code" },
      { path: "organizationalUnit", select: "name" },
      { path: "createdBy", select: "fullNameArabic" },
    ],
    lean: true,
  };

  const result = await procurementModel.paginate(query, options);
  
  // Add remainingQuantity to each document (virtual is not available in lean)
  const docsWithRemaining = result.docs.map(doc => ({
    ...doc,
    remainingQuantity: doc.quantity - (doc.disbursedQuantity || 0)
  }));

  res.status(200).json({
    success: true,
    data: docsWithRemaining,
    total: result.totalDocs,
    limit: result.limit,
    page: result.page,
    totalPages: result.totalPages,
  });
});


// ---------------------------------------------------------------------
// Create a new procurement
export const createProcurement = catchAsync(async (req, res, next) => {
  try {
    const data = parseJSONFields(req.body);
    data.createdBy = req.user?._id || '507f1f77bcf86cd799439013';

    const fileFields = ['quantityApprovalFile', 'procurementRequestPdf', 'procurementRequestExcel'];
    fileFields.forEach(field => {
      if (req.files?.[field]?.[0]) {
        data[field] = req.files[field][0].relativePath;
      }
    });

    const procurement = await procurementModel.create(data);
    await procurement.populate([
      { path: "company", select: "companyName" },
      { path: "project", select: "name code" },
      { path: "organizationalUnit", select: "name" },
      { path: "createdBy", select: "fullNameArabic" },
    ]);

    logger.info(`Procurement created: ${procurement._id}`);
    res.status(201).json({ success: true, data: procurement });
  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return next(new AppError(`القيمة المدخلة موجودة مسبقاً (${field})`, 409));
    }
    return next(error);
  }
});

// ---------------------------------------------------------------------
// Get a single procurement by ID
export const getProcurement = catchAsync(async (req, res, next) => {
  try {
    const procurement = await procurementModel.findById(req.params.id)
      .populate("company", "companyName _id")
      .populate("project", "name code _id")
      .populate("organizationalUnit", "name _id")
      .populate("createdBy", "fullNameArabic")
      .populate("changeLogs.changedBy", "fullNameArabic");

    if (!procurement || procurement.isDeleted) {
      return next(new AppError("Procurement not found", 404));
    }

    // Add remainingQuantity manually if needed (though virtual would work if not lean)
    const procurementObj = procurement.toObject();
    procurementObj.remainingQuantity = procurement.quantity - (procurement.disbursedQuantity || 0);

    res.json({ success: true, data: procurementObj });
  } catch (error) {
    logger.error(`Error in getProcurement: ${error.message}`);
    return next(new AppError("حدث خطأ أثناء جلب بيانات الطلب", 500));
  }
});

// ---------------------------------------------------------------------
// Get procurement dashboard data – آمن ومتوافق مع الـ schema الحالي
export const getProcurementDashboard = catchAsync(async (req, res, next) => {
  try {
    const procurement = await procurementModel.findById(req.params.id).lean();
    if (!procurement || procurement.isDeleted) {
      return next(new AppError("Procurement not found", 404));
    }

    const basicInfo = {
      procurementType: procurement.procurementType || "",
      mainprocurementType: procurement.mainprocurementType || "",
      name: procurement.name || "",
      category: procurement.category || "",
      quantity: procurement.quantity || 0,
      value: procurement.value || 0,
      projectName: "—",
      projectCode: "—",
      companyName: "—",
      securityApprovalCode: "—",
      committeeNumber: "",
      contractNumber: "",
      supplyDuration: null,
      completionPercentage: 0,
      mainCompletion: false,
      subCompletion: false,
      isRestudy: false,
      isContracted: false,
      createdAt: procurement.createdAt,
      status: procurement.status || "",
      mainUnit: procurement.mainUnit || "",
      subUnit: procurement.subUnit || "",
      organizationalUnits: [],
      notes: "",
    };

    const documents = {
      quantityApprovalFile: procurement.quantityApprovalFile || null,
      procurementRequestPdf: procurement.procurementRequestPdf || null,
      procurementRequestExcel: procurement.procurementRequestExcel || null,
    };

    const actionsLog = [];

    res.json({
      success: true,
      data: {
        basicInfo,
        reviewStatus: {
          battallion: { value: null },
          management: { value: null, reviewFile: null },
          entity: { value: null, reviewFile: null },
          priceApprovalLetterFile: null,
        },
        disbursementStatus: {
          totalActualDisbursed: 0,
          disbursementRate: 0,
          lastUnpaidSettlement: null,
          allSettlements: [],
        },
        documents,
        actionsLog,
      },
    });
  } catch (error) {
    logger.error(`Error in getProcurementDashboard: ${error.message}`);
    console.error(error);
    return next(new AppError("حدث خطأ أثناء جلب بيانات لوحة المعلومات", 500));
  }
});

// ---------------------------------------------------------------------
// Update a procurement
export const updateProcurement = catchAsync(async (req, res, next) => {
  const procurement = await procurementModel.findById(req.params.id);
  if (!procurement || procurement.isDeleted) {
    return next(new AppError("Procurement not found", 404));
  }

  const updates = parseJSONFields(req.body);

  const fileFields = ['quantityApprovalFile', 'procurementRequestPdf', 'procurementRequestExcel'];
  fileFields.forEach(field => {
    if (req.files?.[field]?.[0]) {
      if (procurement[field]) {
        deleteFiles([procurement[field]]);
      }
      updates[field] = req.files[field][0].relativePath;
    }
  });

  Object.keys(updates).forEach(key => {
    if (updates[key] !== undefined) {
      procurement[key] = updates[key];
    }
  });

  await procurement.save();

  await procurement.populate([
    { path: "company", select: "companyName _id" },
    { path: "project", select: "name code _id" },
    { path: "organizationalUnit", select: "name _id" },
    { path: "createdBy", select: "fullNameArabic" },
  ]);

  res.json({ success: true, data: procurement });
});

// ---------------------------------------------------------------------
// Soft delete a procurement
export const deleteProcurement = catchAsync(async (req, res, next) => {
  const procurement = await procurementModel.findById(req.params.id);
  if (!procurement || procurement.isDeleted) {
    return next(new AppError("Procurement not found", 404));
  }

  procurement.isDeleted = true;
  await procurement.save();

  res.json({ success: true, message: "Procurement deleted successfully" });
});

// ---------------------------------------------------------------------
// Update procurement status (with change log)
export const updateProcurementStatus = catchAsync(async (req, res, next) => {
  const { id, stepName } = req.params;
  const { notes } = req.body;
  const attachmentFile = req.files?.attachment?.[0]?.relativePath;

  const procurement = await procurementModel.findById(id);
  if (!procurement || procurement.isDeleted) {
    return next(new AppError("Procurement not found", 404));
  }

  // Define workflow transitions (match schema enum)
  const workflow = {
    REVIEW: ["TECHNICAL", null],
    TECHNICAL: ["GENERAL", "REVIEW"],
    GENERAL: ["SENT", "TECHNICAL"],
    SENT: [null, "GENERAL"]
  };

  const current = procurement.status;
  let nextStatus;
  if (stepName === "next") {
    nextStatus = workflow[current]?.[0];
  } else if (stepName === "prev") {
    nextStatus = workflow[current]?.[1];
  } else {
    return next(new AppError("stepName must be 'next' or 'prev'", 400));
  }

  if (!nextStatus) {
    return next(new AppError("لا يمكن تحديث الحالة في هذا الاتجاه", 400));
  }

  const normalizedNotes = Array.isArray(notes)
    ? notes
    : notes
      ? [notes]
      : [];

  if (!procurement.changeLogs) procurement.changeLogs = [];
  procurement.changeLogs.push({
    changedBy: req.user._id,
    fromStage: current,
    toStage: nextStatus,
    notes: normalizedNotes,
    attachments: attachmentFile ? { attachment: attachmentFile } : {},
  });

  procurement.status = nextStatus;
  await procurement.save();

  res.status(200).json({ success: true, data: procurement });
});

// ---------------------------------------------------------------------
// Export procurements to Excel
export const exportProcurementsToExcel = catchAsync(async (req, res, next) => {
  const search = req.body.search || "";
  const filters = (() => {
    if (!req.body.filters) return {};
    if (typeof req.body.filters === "string") {
      try {
        return JSON.parse(req.body.filters);
      } catch {
        return {};
      }
    }
    if (typeof req.body.filters === "object" && !Array.isArray(req.body.filters)) {
      return req.body.filters;
    }
    return {};
  })();
  const selectedColumns = Array.isArray(req.body.columns) ? req.body.columns : [];

  const columnConfig = {
    procurementType: { header: "نوع التوريد", key: "procurementType", width: 20 },
    name: { header: "الاسم", key: "name", width: 30 },
    quantity: { header: "الكمية", key: "quantity", width: 15 },
    category: { header: "الفئة", key: "category", width: 15 },
    value: { header: "القيمة", key: "value", width: 15 },
    company: { header: "الشركة", key: "companyName", width: 25 },
    project: { header: "المشروع", key: "projectName", width: 25 },
    organizationalUnit: { header: "الوحدات التابعة", key: "organizationalUnit", width: 35 },
    status: { header: "الحالة", key: "status", width: 15 },
    createdBy: { header: "مقدم الطلب", key: "createdByName", width: 20 },
    createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 20 },
    mainUnit: { header: "الوحدة الرئيسية", key: "mainUnit", width: 15 },
    subUnit: { header: "الوحدة الفرعية", key: "subUnit", width: 15 },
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

  const config = SUGGESTION_REGISTRY["procurements"] || { globalFields: [] };

  if (search && config?.globalFields?.length) {
    const regex = new RegExp(escapeRegExp(search), "i");
    query.$or = config.globalFields.map((field) => ({ [field]: regex }));
  }

  Object.assign(query, buildFilters(filters, config));

  const items = await procurementModel.find(query)
    .populate("project", "name")
    .populate("company", "companyName")
    .populate("organizationalUnit", "name")
    .populate("createdBy", "fullNameArabic")
    .sort({ createdAt: -1 })
    .lean();

  if (!items.length) {
    return next(new AppError("لا توجد بيانات للتصدير", 404));
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("طلبات التدبير");

  sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

  items.forEach(item => {
    const rowData = {
      procurementType: item.procurementType || "",
      name: item.name || "",
      quantity: item.quantity || 0,
      category: item.category || "",
      value: item.value || 0,
      companyName: item.company?.companyName || "",
      projectName: item.project?.name || "",
      organizationalUnit: Array.isArray(item.organizationalUnit)
        ? item.organizationalUnit.map((unit) => unit?.name).filter(Boolean).join("، ")
        : "",
      status: item.status || "",
      createdByName: item.createdBy?.fullNameArabic || "",
      createdAt: item.createdAt ? new Date(item.createdAt).toLocaleDateString("ar-EG") : "",
      mainUnit: item.mainUnit || "",
      subUnit: item.subUnit || "",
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
  res.setHeader("Content-Disposition", `attachment; filename=procurements_${new Date().toISOString().slice(0, 10)}.xlsx`);
  await workbook.xlsx.write(res);
  res.end();
});

// ---------------------------------------------------------------------
// Get procurement options for dropdowns
export const getProcurementOptions = catchAsync(async (req, res, next) => {
  const search = req.query.search || "";
  const limit = parseInt(req.query.limit) || 20;
  const company = req.query.company;
  const project = req.query.project;

  const query = { isDeleted: false };

  if (company) query.company = company;
  if (project) query.project = project;
  if (req.organizationalUnitFilter) {
    query.organizationalUnit = req.organizationalUnitFilter;
  }

  if (search.trim()) {
    const regex = new RegExp(escapeRegExp(search.trim()), "i");
    query.$or = [
      { name: regex },
      { procurementType: regex },
    ];
  }

  const procurements = await procurementModel
    .find(query)
    .populate("project", "name")
    .populate("company", "companyName")
    .select("_id name procurementType company project quantity disbursedQuantity")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  const options = procurements.map(p => ({
    value: p._id,
    label: `${p.name || p.procurementType || 'بدون اسم'} - ${p.company?.companyName || ''} (المتبقي: ${p.quantity - (p.disbursedQuantity || 0)})`,
    data: {
      ...p,
      remainingQuantity: p.quantity - (p.disbursedQuantity || 0)
    },
  }));

  res.status(200).json({ success: true, data: options });
});

// ---------------------------------------------------------------------
// NEW: Get ongoing procurements (for external transfer form)
// Returns procurements with remaining quantity, filtered by project if provided.
export const getOngoingProcurements = catchAsync(async (req, res, next) => {
  const { project } = req.query;

  const filter = { isDeleted: false };
  if (project) filter.project = project;

  const procurements = await procurementModel.find(filter)
    .populate('project', 'name code')
    .populate('company', 'companyName')
    .sort({ createdAt: -1 })
    .lean();

  const result = procurements.map(p => ({
    ...p,
    remainingQuantity: p.quantity - (p.disbursedQuantity || 0)
  }));

  res.json({ success: true, data: result });
});

// ---------------------------------------------------------------------
// NEW: Internal function to disburse from a procurement (used by materialTransaction)
// This is exposed as an endpoint but primarily intended for internal use.
export const disburseFromProcurement = catchAsync(async (req, res, next) => {
  const { procurementId, quantity } = req.body;

  const procurement = await procurementModel.findById(procurementId);

  if (!procurement || procurement.isDeleted) {
    return next(new AppError('أمر التوريد غير موجود', 404));
  }

  const qty = parseFloat(quantity);
  const remaining = procurement.quantity - (procurement.disbursedQuantity || 0);

  if (qty > remaining) {
    return next(
      new AppError(
        `لا يمكن صرف كمية (${qty}) تتجاوز الكمية المتبقية (${remaining}) في أمر التوريد`,
        400
      )
    );
  }

  procurement.disbursedQuantity = (procurement.disbursedQuantity || 0) + qty;
  await procurement.save();

  res.json({
    success: true,
    data: procurement,
    remainingQuantity: procurement.quantity - procurement.disbursedQuantity,
  });
});
