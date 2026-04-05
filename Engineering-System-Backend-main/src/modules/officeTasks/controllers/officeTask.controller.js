import OfficeTask from "../models/officeTask.model.js";
import User from "../../User/models/user.model.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import AppError from "../../../utils/AppError.js";
import { OFFICE_NAME_MAP } from "../../officeRecords/constants/officeRecords.constants.js";

const normalizeOffice = (value) => {
  if (!value) return value;
  return OFFICE_NAME_MAP[value] || value;
};

export const getOfficeTasks = catchAsync(async (req, res) => {
  const { office, module, pageKey, status, projectCode, employeeId, q, page = 1, limit = 20, sortBy = "createdAt", order = "desc" } = req.query;
  const filter = { isDeleted: false };

  if (office) {
    filter.office = normalizeOffice(office);
  }
  if (module) filter.moduleKey = module;
  if (pageKey) filter.pageKey = pageKey;
  if (status) filter.status = status;
  if (projectCode) filter.projectCode = projectCode;
  if (employeeId && employeeId !== "me") filter.employee = employeeId;
  if (q) {
    const safeQ = String(q).trim();
    filter.$or = [
      { taskName: new RegExp(safeQ, "i") },
      { notes: new RegExp(safeQ, "i") },
      { projectCode: new RegExp(safeQ, "i") },
      { companyName: new RegExp(safeQ, "i") },
      { searchableText: new RegExp(safeQ, "i") },
    ];
  }

  const allowedSortFields = new Set(["createdAt", "updatedAt", "taskName", "status", "priority", "assignedAt", "exitDate"]);
  const safeSortBy = allowedSortFields.has(sortBy) ? sortBy : "createdAt";
  const safeOrder = order === "asc" ? 1 : -1;

  const result = await OfficeTask.paginate(filter, {
    page: Number(page),
    limit: Number(limit),
    sort: { [safeSortBy]: safeOrder },
    populate: [
      { path: "employee", select: "fullName fullNameArabic" },
      { path: "projectId", select: "projectCode projectName officeScope moduleScope" },
      { path: "companyId", select: "code name" },
    ],
  });

  res.json({
    success: true,
    data: result.docs,
    total: result.totalDocs,
    page: result.page,
    limit: result.limit,
    pages: result.totalPages,
  });
});

export const getManagerTasks = catchAsync(async (req, res) => {
  const office = normalizeOffice(req.query.office || req.query.officeName || req.query.officeId);
  const filter = { isDeleted: false };
  if (office) filter.office = office;

  const tasks = await OfficeTask.find(filter)
    .sort({ createdAt: -1 })
    .populate("employee", "fullName fullNameArabic")
    .lean();

  res.json({
    success: true,
    tasks: tasks.map((task) => ({
      ...task,
      id: task._id,
      title: task.taskName,
      description: task.notes,
      assignedEmployeeName: task.employee?.fullNameArabic || task.employee?.fullName || null,
      dueDate: task.exitDate,
    })),
  });
});

export const getAssignedTasks = catchAsync(async (req, res) => {
  const office = normalizeOffice(req.query.office || req.query.officeName || req.query.officeId);
  const employeeId = req.query.employeeId || req.user?._id;
  const filter = { isDeleted: false };
  if (office) filter.office = office;
  if (employeeId && employeeId !== "me") filter.employee = employeeId;
  if (req.query.excludeStatus === "done") filter.exitDate = null;

  const tasks = await OfficeTask.find(filter).sort({ createdAt: -1 }).lean();
  res.json({
    success: true,
    tasks: tasks.map((task) => ({
      ...task,
      id: task._id,
      title: task.taskName,
      officeName: task.office,
      dueDate: task.exitDate,
      status: task.exitDate ? "done" : "pending",
    })),
  });
});

export const createOfficeTask = catchAsync(async (req, res) => {
  const payload = {
    ...req.body,
    office: normalizeOffice(req.body.office),
    createdBy: req.user._id,
    updatedBy: req.user._id,
  };
  const task = await OfficeTask.create(payload);
  res.status(201).json({ success: true, data: task });
});

export const assignEmployee = catchAsync(async (req, res, next) => {
  const task = await OfficeTask.findById(req.params.id);

  if (!task || task.isDeleted) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  task.employee = req.body.employeeId;
  task.assignedAt = new Date();
  await task.save();

  res.json({ success: true, data: task });
});

export const assignAllEmployees = catchAsync(async (req, res, next) => {
  const task = await OfficeTask.findById(req.params.id);

  if (!task || task.isDeleted) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  const targetOffice = normalizeOffice(req.body.office || task.office);
  const employees = await User.find({ isDeleted: false }).select("_id");

  await OfficeTask.insertMany(
    employees.map((emp) => ({
      taskName: task.taskName,
      office: task.office,
      arrivedAt: task.arrivedAt,
      assignedAt: new Date(),
      employee: emp._id,
      exitDate: task.exitDate,
      notes: task.notes,
      createdBy: req.user._id,
    }))
  );

  res.json({ success: true, message: `تم التعيين لـ ${employees.length} موظف` });
});

export const getOfficeEmployees = catchAsync(async (req, res) => {
  const employees = await User.find({ isDeleted: false })
    .select("_id fullName fullNameArabic username")
    .sort({ fullNameArabic: 1 });

  res.json({
    success: true,
    employees: employees.map((emp) => ({
      id: emp._id,
      name: emp.fullNameArabic || emp.fullName,
      fullName: emp.fullName,
      fullNameArabic: emp.fullNameArabic,
      employeeCode: emp.username,
    })),
  });
});

export const createTaskAssignment = catchAsync(async (req, res, next) => {
  const { taskId, employeeId, officeId, assignedAt } = req.body;
  if (!taskId || !employeeId) {
    return next(new AppError("taskId and employeeId are required", 400));
  }

  const task = await OfficeTask.findById(taskId);
  if (!task || task.isDeleted) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  task.employee = employeeId;
  if (officeId) task.office = normalizeOffice(officeId);
  task.assignedAt = assignedAt ? new Date(assignedAt) : new Date();
  await task.save();

  res.status(201).json({ success: true, data: task });
});

export const updateOfficeTask = catchAsync(async (req, res, next) => {
  const payload = {
    ...req.body,
    updatedBy: req.user._id,
  };
  if (req.body.office) {
    payload.office = normalizeOffice(req.body.office);
  }

  const task = await OfficeTask.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    payload,
    { new: true, runValidators: true }
  );

  if (!task) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  res.json({ success: true, data: task });
});

export const getOfficeTaskById = catchAsync(async (req, res, next) => {
  const task = await OfficeTask.findOne({ _id: req.params.id, isDeleted: false })
    .populate("employee", "fullName fullNameArabic")
    .populate("projectId", "projectCode projectName officeScope moduleScope")
    .populate("companyId", "code name");

  if (!task) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  res.json({ success: true, data: task });
});

export const deleteOfficeTask = catchAsync(async (req, res, next) => {
  const task = await OfficeTask.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, updatedBy: req.user._id },
    { new: true }
  );

  if (!task) {
    return next(new AppError("المهمة غير موجودة", 404));
  }

  res.json({ success: true, data: task });
});
