import { AppError } from "../../../utils/AppError.js";
import projectModel from "../models/project.model.js";
import FinancialStatus from "../../financialStatus/models/financialStatus.model.js";
import mongoose from "mongoose";

const toSafeNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const buildProjectFilter = (query = {}) => {
    const filter = {};
    const {
        q,
        office,
        module,
        financialYear,
        projectType,
        isActive,
    } = query;

    if (q) {
        const safeQ = String(q).trim();
        filter.$or = [
            { projectCode: new RegExp(safeQ, "i") },
            { projectName: new RegExp(safeQ, "i") },
        ];
    }

    if (office) {
        filter.officeScope = String(office).trim();
    }

    if (module) {
        filter.moduleScope = String(module).trim();
    }

    if (financialYear) {
        filter.financialYear = String(financialYear).trim();
    }

    if (projectType) {
        filter.projectType = String(projectType).trim();
    }

    if (isActive !== undefined) {
        filter.isActive = String(isActive) === "true";
    }

    return filter;
};

const buildSort = (query = {}) => {
    const allowedSortFields = new Set([
        "createdAt",
        "updatedAt",
        "projectCode",
        "projectName",
        "financialYear",
        "officeScope",
        "moduleScope",
    ]);
    const sortBy = allowedSortFields.has(query.sortBy) ? query.sortBy : "createdAt";
    const order = query.order === "asc" ? 1 : -1;
    return { [sortBy]: order };
};

export const createProject = async (req, res, next) => {
    try {
        const project = await projectModel.create(req.body);
        res.status(201).json({ success: true, data: project });
    } catch (error) {
        if (error.code === 11000) {
            return next(new AppError("كود المشروع مكرر", 400));
        }
        return next(new AppError(error.message, 500));
    }
};

export const getAllProjects = async (req, res, next) => {
    try {
        const page = toSafeNumber(req.query.page, 1);
        const limit = toSafeNumber(req.query.limit, 20);
        const skip = (page - 1) * limit;
        const filter = buildProjectFilter(req.query);
        const sort = buildSort(req.query);

        const [projects, total] = await Promise.all([
            projectModel.find(filter).sort(sort).skip(skip).limit(limit),
            projectModel.countDocuments(filter),
        ]);

        res.json({
            success: true,
            data: projects,
            total,
            page,
            pages: Math.ceil(total / limit) || 1,
            limit,
        });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const lookupProjects = async (req, res, next) => {
    try {
        const page = toSafeNumber(req.query.page, 1);
        const limit = Math.min(toSafeNumber(req.query.limit, 20), 100);
        const skip = (page - 1) * limit;
        const filter = buildProjectFilter(req.query);
        const sort = buildSort(req.query);

        const [projects, total] = await Promise.all([
            projectModel
                .find(filter)
                .select("_id projectCode projectName financialYear projectType projectTypeCode officeScope moduleScope branchCode branchName isActive")
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .lean(),
            projectModel.countDocuments(filter),
        ]);

        res.json({
            success: true,
            data: projects.map((project) => ({
                id: project._id,
                ...project,
            })),
            pagination: {
                total,
                page,
                limit,
                pages: Math.ceil(total / limit) || 1,
                hasNextPage: skip + projects.length < total,
                hasPrevPage: page > 1,
            },
        });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const getProjectById = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(new AppError("ID غير صحيح", 400));
        }
        const project = await projectModel.findById(id);
        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }
        res.json({ success: true, data: project });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const updateProject = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(new AppError("ID غير صحيح", 400));
        }
        const project = await projectModel.findByIdAndUpdate(id, req.body, {
            new: true,
            runValidators: true
        });
        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }
        res.json({ success: true, data: project });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const deleteProject = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(new AppError("ID غير صحيح", 400));
        }
        const project = await projectModel.findByIdAndDelete(id);
        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }
        res.json({ success: true, message: "تم حذف المشروع بنجاح" });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

const resolveProjectByCode = async (projectCode) => {
    return projectModel.findOne({ projectCode });
};

export const getFinancialStatusByProjectCode = async (req, res, next) => {
    try {
        const { code } = req.params;
        const project = await resolveProjectByCode(code);

        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }

        const status = await FinancialStatus.findOne({ project: project._id })
            .sort({ createdAt: -1 })
            .populate("project", "projectCode projectName");

        res.json({
            success: true,
            data: status,
        });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const upsertFinancialStatusByProjectCode = async (req, res, next) => {
    try {
        const { code } = req.params;
        const project = await resolveProjectByCode(code);

        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }

        const payload = {
            ...req.body,
            project: project._id,
            projectNumber: req.body.projectNumber ?? project.projectCode,
            projectType: req.body.projectType ?? project.projectType,
            financialYear: req.body.financialYear ?? project.financialYear,
        };

        const status = await FinancialStatus.findOneAndUpdate(
            { project: project._id },
            payload,
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true,
            }
        ).populate("project", "projectCode projectName");

        res.status(201).json({ success: true, data: status });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};

export const getFinancialStatusHistoryByProjectCode = async (req, res, next) => {
    try {
        const { code } = req.params;
        const project = await resolveProjectByCode(code);

        if (!project) {
            return next(new AppError("المشروع غير موجود", 404));
        }

        const status = await FinancialStatus.findOne({ project: project._id })
            .sort({ createdAt: -1 })
            .select("events updatedAt createdAt");

        res.json({
            success: true,
            data: status?.events || [],
            meta: {
                projectCode: code,
                lastUpdatedAt: status?.updatedAt || null,
            },
        });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
};
