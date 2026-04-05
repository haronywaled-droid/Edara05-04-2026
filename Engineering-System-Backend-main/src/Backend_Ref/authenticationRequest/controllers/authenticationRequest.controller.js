import AuthenticationRequest from "../models/authenticationRequest.model.js";
import projectModel from "../../project/models/project.model.js";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import logger from "../../../utils/logger.js";
import ExcelJS from "exceljs";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import { buildFilters } from "../../../utils/buildFilters.js";
import { SUGGESTION_REGISTRY } from "../../suggestions/registry.js";

// ----------------------------------------------------------------------
// CRUD
// ----------------------------------------------------------------------

export const createAuthenticationRequest = catchAsync(async (req, res, next) => {
  const data = { ...req.body };

  // Handle files – using relativePath as in BOQ example
  if (req.files?.requestImage?.[0]) {
    data.requestImage = req.files.requestImage[0].relativePath;
  }
  if (req.files?.requestDocuments?.length) {
    data.requestDocuments = req.files.requestDocuments.map(f => f.relativePath);
  }

  // Parse organizationalUnit if it's a JSON string
  if (data.organizationalUnit && typeof data.organizationalUnit === 'string') {
    try {
      data.organizationalUnit = JSON.parse(data.organizationalUnit);
    } catch (e) {
      // If parsing fails, maybe it's a single ID sent as string?
      data.organizationalUnit = [data.organizationalUnit];
    }
  }

  // Ensure it's an array (Mongoose expects an array)
  if (!Array.isArray(data.organizationalUnit)) {
    data.organizationalUnit = data.organizationalUnit ? [data.organizationalUnit] : [];
  }

  const request = await AuthenticationRequest.create(data);
  logger.info(`Authentication request created: ${request._id}`);
  res.status(201).json({ success: true, data: request });
});

export const getAllAuthenticationRequests = catchAsync(async (req, res, next) => {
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
        filters = parsed;
      }
    } catch (_) {
      // malformed JSON — proceed with no filters
    }
  }

  const query = { isDeleted: false };

  // Apply unit filter if present (set by unitFilter middleware)
  if (req.organizationalUnitFilter) {
    query.organizationalUnit = { $in: [req.organizationalUnitFilter] };
  }

  // Global search across defined fields
  const config = SUGGESTION_REGISTRY["authentication-requests"] || {
    globalFields: ["itemName"],
    filterFields: ["itemName", "status", "mainUnit", "subUnit"],
  };

  if (search && config.globalFields?.length) {
    const regex = new RegExp(escapeRegExp(search), "i");
    query.$or = config.globalFields.map(field => ({ [field]: regex }));
  }

  // Handle project name filter specially (search by project name, not ID)
  if (filters.projectName) {
    const matchingProjects = await projectModel.find({
      name: { $regex: filters.projectName, $options: 'i' }
    }).select('_id');
    query.projectName = { $in: matchingProjects.map(p => p._id) };
    delete filters.projectName; // remove so it's not processed by buildFilters
  }

  // Apply remaining structured filters (using buildFilters, which expects an object)
  Object.assign(query, buildFilters(filters, config));

  const options = {
    page,
    limit,
    sort: { [sortBy]: sortOrder === "desc" ? -1 : 1 },
    lean: true,
    populate: [
      { path: 'projectName', select: 'name' },
      { path: 'organizationalUnit', select: 'name' }
    ]
  };

  const result = await AuthenticationRequest.paginate(query, options);

  res.json({
    success: true,
    data: result.docs,
    total: result.totalDocs,
    limit: result.limit,
    page: result.page,
    totalPages: result.totalPages,
  });
});

export const getAuthenticationRequest = catchAsync(async (req, res, next) => {
  const request = await AuthenticationRequest.findById(req.params.id)
    .populate('projectName', 'name')
    .populate('organizationalUnit', 'name')
    .populate('changeLogs.changedBy', 'name fullNameArabic');

  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  res.json({ success: true, data: request });
});

export const updateAuthenticationRequest = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const oldRequest = await AuthenticationRequest.findById(id);
  if (!oldRequest || oldRequest.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  const updates = { ...req.body };

  // Parse organizationalUnit if it's a JSON string
  if (updates.organizationalUnit && typeof updates.organizationalUnit === 'string') {
    try {
      updates.organizationalUnit = JSON.parse(updates.organizationalUnit);
    } catch (e) {
      updates.organizationalUnit = [updates.organizationalUnit];
    }
  }

  // Ensure it's an array
  if (updates.organizationalUnit && !Array.isArray(updates.organizationalUnit)) {
    updates.organizationalUnit = [updates.organizationalUnit];
  }

  // Handle file replacements
  if (req.files?.requestImage?.[0]) {
    updates.requestImage = req.files.requestImage[0].relativePath;
    if (oldRequest.requestImage) deleteFiles([oldRequest.requestImage]);
  }

  if (req.files?.requestDocuments?.length) {
    const newPaths = req.files.requestDocuments.map(f => f.relativePath);
    const oldPaths = oldRequest.requestDocuments || [];
    const toDelete = oldPaths.filter(p => !newPaths.includes(p));
    deleteFiles(toDelete);
    updates.requestDocuments = newPaths;
  }

  const updated = await AuthenticationRequest.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  logger.info(`Authentication request updated: ${id}`);
  res.json({ success: true, data: updated });
});

export const deleteAuthenticationRequest = catchAsync(async (req, res, next) => {
  const request = await AuthenticationRequest.findById(req.params.id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  await AuthenticationRequest.findByIdAndUpdate(req.params.id, { isDeleted: true });
  logger.info(`Authentication request soft-deleted: ${req.params.id}`);
  res.json({ success: true, message: "Deleted" });
});

export const hardDeleteAuthenticationRequest = catchAsync(async (req, res, next) => {
  const request = await AuthenticationRequest.findById(req.params.id);
  if (!request) return next(new AppError("Authentication request not found", 404));

  const filesToDelete = [];
  if (request.requestImage) filesToDelete.push(request.requestImage);
  if (request.requestDocuments) filesToDelete.push(...request.requestDocuments);
  deleteFiles(filesToDelete);

  await AuthenticationRequest.findByIdAndDelete(req.params.id);
  logger.info(`Authentication request hard-deleted: ${req.params.id}`);
  res.json({ success: true, message: "Permanently deleted" });
});

// ----------------------------------------------------------------------
// Status Progression (matches new status enum)
// ----------------------------------------------------------------------

export const registerRequest = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const request = await AuthenticationRequest.findById(id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  // Allowed transition: REVIEW -> TECHNICAL
  if (request.status !== "REVIEW") {
    return next(new AppError("Can only register requests in REVIEW status", 400));
  }

  request.status = "TECHNICAL";
  await request.save();

  logger.info(`Authentication request registered (→ TECHNICAL): ${id}`);
  res.json({ success: true, data: request });
});

export const sendToBrigade = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const request = await AuthenticationRequest.findById(id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  // Allowed transition: TECHNICAL -> GENERAL
  if (request.status !== "TECHNICAL") {
    return next(new AppError("Can only send to brigade requests in TECHNICAL status", 400));
  }

  request.status = "GENERAL";
  await request.save();

  logger.info(`Authentication request sent to brigade (→ GENERAL): ${id}`);
  res.json({ success: true, data: request });
});

export const acceptRequest = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const request = await AuthenticationRequest.findById(id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  // Allowed transition: GENERAL -> SENT
  if (request.status !== "GENERAL") {
    return next(new AppError("Can only accept requests in GENERAL status", 400));
  }

  request.status = "SENT";
  await request.save();

  logger.info(`Authentication request accepted (→ SENT): ${id}`);
  res.json({ success: true, data: request });
});

// ----------------------------------------------------------------------
// Unit Management (mainUnit / subUnit)
// ----------------------------------------------------------------------
export const updateAuthenticationRequestUnits = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { mainUnit, subUnit } = req.body;

  const request = await AuthenticationRequest.findById(id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  // Update only mainUnit and subUnit
  request.mainUnit = mainUnit;
  request.subUnit = subUnit;
  await request.save();

  logger.info(`Authentication request units updated: ${id}`);
  res.json({ success: true, data: request });
});

// ----------------------------------------------------------------------
// Utilities (Options, Export, Filter)
// ----------------------------------------------------------------------

export const getProjectsOptions = catchAsync(async (req, res, next) => {
  const { search = "", page = 1, limit = 10 } = req.query;

  const query = { isDeleted: false };
  if (search) {
    query.name = { $regex: search, $options: "i" };
  }

  const options = {
    page: Number(page),
    limit: Number(limit),
    sort: { name: 1 },
    select: "name",
    lean: true,
  };

  const result = await projectModel.paginate(query, options);

  const formatted = result.docs.map(p => ({
    value: p._id,
    label: p.name,
  }));

  res.json({
    success: true,
    results: formatted,
    hasMore: result.hasNextPage,
  });
});

export const exportToExcel = catchAsync(async (req, res, next) => {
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

  if (req.organizationalUnitFilter) {
    query.organizationalUnit = { $in: [req.organizationalUnitFilter] };
  }

  if (search) {
    query.$text = { $search: search };
  }

  // Apply filters (simplified – same as in getAll)
  Object.entries(filters || {}).forEach(([field, value]) => {
    if (value) {
      if (field === 'projectName') {
        // handled separately
      } else {
        query[field] = { $regex: new RegExp(escapeRegExp(value), "i") };
      }
    }
  });

  const requests = await AuthenticationRequest.find(query)
    .populate('projectName', 'name')
    .populate('organizationalUnit', 'name')
    .sort({ createdAt: -1 })
    .lean();

  if (!requests.length) {
    return next(new AppError("No data to export", 404));
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("طلبات التصديق");

  sheet.columns = [
    { header: "المشروع", key: "project", width: 20 },
    { header: "اسم العنصر", key: "itemName", width: 20 },
    { header: "الوحدة الرئيسية", key: "mainUnit", width: 15 },
    { header: "الوحدة الفرعية", key: "subUnit", width: 15 },
    { header: "الكمية المصدق عليها", key: "approvedQuantity", width: 15 },
    { header: "الكمية المنصرفة", key: "disbursedQuantity", width: 15 },
    { header: "كمية الحديد", key: "ironQuantity", width: 15 },
    { header: "تاريخ الإنشاء", key: "createdAt", width: 15 },
  ];

  requests.forEach(r => {
    sheet.addRow({
      project: r.projectName?.name || "",
      itemName: r.itemName,
      mainUnit: r.mainUnit || "",
      subUnit: r.subUnit || "",
      approvedQuantity: r.approvedQuantity,
      disbursedQuantity: r.disbursedQuantity,
      ironQuantity: r.ironQuantity,
      createdAt: new Date(r.createdAt).toLocaleDateString("ar-EG"),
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
    `attachment; filename=authentication_requests_${new Date().toISOString().slice(0, 10)}.xlsx`
  );

  await workbook.xlsx.write(res);
  res.end();
});

export const getFilterOptions = catchAsync(async (req, res, next) => {
  const field = req.params.field;
  const allowedFields = ["itemName", "status", "mainUnit", "subUnit"]; // add more as needed

  if (!allowedFields.includes(field)) {
    return next(new AppError("Invalid field", 400));
  }

  const search = req.query.search || "";
  const regex = new RegExp(escapeRegExp(search), "i");

  const values = await AuthenticationRequest.distinct(field, {
    [field]: regex,
    isDeleted: false,
  });

  const sorted = values
    .filter(Boolean)
    .sort((a, b) => a.toString().localeCompare(b.toString(), 'ar'))
    .slice(0, 20);

  res.json({ success: true, data: sorted });
});
// ----------------------------------------------------------------------
// Step Progression (unified next/prev with notes & attachment)
// ----------------------------------------------------------------------
export const updateStepAuthenticationRequest = catchAsync(async (req, res, next) => {
  const { id, stepName } = req.params; // stepName = "next" or "prev"
  const { notes } = req.body; // array of strings
  const attachmentFile = req.files?.requestAttachment?.[0]?.relativePath;
  const normalizedNotes = Array.isArray(notes)
    ? notes
    : notes
      ? [notes]
      : [];

  const request = await AuthenticationRequest.findById(id);
  if (!request || request.isDeleted) {
    return next(new AppError("Authentication request not found", 404));
  }

  // Define allowed transitions
  const workflow = {
    REVIEW: { next: "TECHNICAL", prev: null },
    TECHNICAL: { next: "GENERAL", prev: "REVIEW" },
    GENERAL: { next: "SENT", prev: "TECHNICAL" },
    SENT: { next: null, prev: "GENERAL" }
  };

  const currentStatus = request.status;
  let newStatus;
  if (stepName === "next") {
    newStatus = workflow[currentStatus]?.next;
    if (!newStatus) return next(new AppError("Cannot move forward from this status", 400));
  } else if (stepName === "prev") {
    newStatus = workflow[currentStatus]?.prev;
    if (!newStatus) return next(new AppError("Cannot move backward from this status", 400));
  } else {
    return next(new AppError("Invalid step direction", 400));
  }

  // Update status
  request.status = newStatus;

  // Add change log if schema supports it
  if (request.changeLogs) {
    request.changeLogs.push({
      changedBy: req.user._id,
      fromStage: currentStatus,
      toStage: newStatus,
      notes: normalizedNotes,
      attachments: attachmentFile ? { requestAttachment: attachmentFile } : {}
    });
  }

  await request.save();

  logger.info(`Authentication request step ${stepName} from ${currentStatus} to ${newStatus}: ${id}`);
  res.json({ success: true, data: request });
});
