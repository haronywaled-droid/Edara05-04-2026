import Company from "../../procurementMemos/models/Company.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import AppError from "../../../utils/AppError.js";

const toSafeNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const listCompanies = catchAsync(async (req, res) => {
  const { q, sortBy = "createdAt", order = "desc" } = req.query;
  const page = toSafeNumber(req.query.page, 1);
  const limit = Math.min(toSafeNumber(req.query.limit, 20), 100);
  const skip = (page - 1) * limit;

  const filter = {};
  if (q) {
    const safeQ = String(q).trim();
    filter.$or = [{ code: new RegExp(safeQ, "i") }, { name: new RegExp(safeQ, "i") }];
  }

  const allowedSortFields = new Set(["createdAt", "updatedAt", "code", "name"]);
  const safeSortBy = allowedSortFields.has(sortBy) ? sortBy : "createdAt";
  const safeOrder = order === "asc" ? 1 : -1;

  const [companies, total] = await Promise.all([
    Company.find(filter).sort({ [safeSortBy]: safeOrder }).skip(skip).limit(limit),
    Company.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: companies,
    total,
    page,
    pages: Math.ceil(total / limit) || 1,
    limit,
  });
});

export const getCompanyById = catchAsync(async (req, res, next) => {
  const company = await Company.findById(req.params.id);
  if (!company) {
    return next(new AppError("الشركة غير موجودة", 404));
  }
  res.json({ success: true, data: company });
});

export const createCompany = catchAsync(async (req, res) => {
  const company = await Company.create(req.body);
  res.status(201).json({ success: true, data: company });
});

export const updateCompany = catchAsync(async (req, res, next) => {
  const company = await Company.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!company) {
    return next(new AppError("الشركة غير موجودة", 404));
  }
  res.json({ success: true, data: company });
});

export const deleteCompany = catchAsync(async (req, res, next) => {
  const company = await Company.findByIdAndDelete(req.params.id);
  if (!company) {
    return next(new AppError("الشركة غير موجودة", 404));
  }
  res.json({ success: true, message: "تم حذف الشركة بنجاح" });
});

