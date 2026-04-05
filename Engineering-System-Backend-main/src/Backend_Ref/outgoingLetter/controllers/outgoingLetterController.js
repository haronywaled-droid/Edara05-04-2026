import ExcelJS from "exceljs";
import OutgoingLetter from "../models/outgoingLetterModel.js";
import Project from "../../project/models/Project.model.js";
import { applyColumnFilters } from "../../../utils/applyColumnFilters.js";

const parseColumnFilters = (filtersJson) => {
    if (!filtersJson) return [];
    try {
        const parsed = JSON.parse(filtersJson);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const buildProjectNameRegex = (value) => {
    if (Array.isArray(value)) {
        const values = value.filter(Boolean).map((item) => String(item).trim()).filter(Boolean);
        if (!values.length) return null;
        return { $in: values.map((item) => new RegExp(item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")) };
    }

    const normalized = String(value ?? "").trim();
    if (!normalized) return null;
    return { $regex: normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
};

const applyProjectNameFilter = async (query, filters) => {
    const projectFilter = filters.find((filter) => filter.id === "projectName");
    if (!projectFilter) return;

    const nameQuery = buildProjectNameRegex(projectFilter.value);
    if (!nameQuery) return;

    const projects = await Project.find({ name: nameQuery }).select("_id").lean();
    const projectIds = projects.map((project) => project._id);
    query.projectId = { $in: projectIds };
};

const removeProjectNameFilter = (filters) =>
    filters.filter((filter) => filter.id !== "projectName");

export const createOutgoingLetter = async (req, res, next) => {
    try {
        const { registrationNumber, projectId, subject } = req.body;

        const filePDF = req.files.filePDF ? req.files.filePDF[0].path : null;
        const fileWord = req.files.fileWord ? req.files.fileWord[0].path : null;

        const newLetter = await OutgoingLetter.create({
            registrationNumber,
            projectId,
            subject,
            filePDF,
            fileWord,
            createdBy: req.user?._id,
            updateHistory: [{
                updatedBy: req.user?._id,
                changes: [{ action: "اضافة", field: "all", newValue: "Initial Creation" }],
            }],
        });

        res.status(201).json({ status: "success", data: newLetter });
    } catch (error) {
        res.status(400).json({ status: "fail", message: error.message });
    }
};

export const getAllOutgoingLetters = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = "",
            searchField,
            sortBy = "createdAt",
            sortOrder = "desc",
            filters,
        } = req.query;

        const pageNum = Math.max(1, parseInt(page));
        const limitNum = Math.min(100, parseInt(limit));
        const query = { isDeleted: false };

        if (search?.trim()) {
            const regexPattern = { $regex: search.trim(), $options: "i" };
            if (searchField && searchField !== "all") {
                query.$or = [{ [searchField]: regexPattern }];
            } else {
                query.$or = [
                    { registrationNumber: regexPattern },
                    { subject: regexPattern },
                ];
            }
        }

        const parsedFilters = parseColumnFilters(filters);
        await applyProjectNameFilter(query, parsedFilters);
        applyColumnFilters(query, JSON.stringify(removeProjectNameFilter(parsedFilters)));

        const [data, total] = await Promise.all([
            OutgoingLetter.find(query)
                .populate("projectId", "name")
                .populate("createdBy", "name fullNameArabic")
                .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
                .skip((pageNum - 1) * limitNum)
                .limit(limitNum)
                .lean(),
            OutgoingLetter.countDocuments(query),
        ]);

        res.json({
            success: true,
            data,
            total,
            totalPages: Math.ceil(total / limitNum),
            page: pageNum,
            limit: limitNum,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const exportOutgoingLettersToExcel = async (req, res) => {
    try {
        const search = req.body?.search || req.query?.search || "";
        const filtersJson = req.body?.filters || req.query?.filters || "";
        const selectedColumns = Array.isArray(req.query?.columns)
            ? req.query.columns
            : Array.isArray(req.body?.columns)
                ? req.body.columns
                : [];

        const query = { isDeleted: false };

        if (search?.trim()) {
            const regexPattern = { $regex: search.trim(), $options: "i" };
            query.$or = [
                { registrationNumber: regexPattern },
                { subject: regexPattern },
            ];
        }

        const parsedFilters = parseColumnFilters(filtersJson);
        await applyProjectNameFilter(query, parsedFilters);
        applyColumnFilters(query, JSON.stringify(removeProjectNameFilter(parsedFilters)));

        const rows = await OutgoingLetter.find(query)
            .populate("projectId", "name")
            .sort({ createdAt: -1 })
            .lean();

        if (!rows.length) {
            return res.status(404).json({ message: "No data to export" });
        }

        const columnConfig = {
            registrationNumber: { header: "رقم القيد", key: "registrationNumber", width: 20 },
            projectName: { header: "اسم المشروع", key: "projectName", width: 35 },
            subject: { header: "الموضوع", key: "subject", width: 45 },
            createdAt: { header: "تاريخ الإنشاء", key: "createdAt", width: 20 },
        };
        const allowedColumnIds = Object.keys(columnConfig);
        const finalColumnIds = selectedColumns.length
            ? selectedColumns.filter((columnId) => allowedColumnIds.includes(columnId))
            : allowedColumnIds;

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("الخطابات الصادرة");
        sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

        rows.forEach((row) => {
            const rowData = {
                registrationNumber: row.registrationNumber || "",
                projectName: row.projectId?.name || "-",
                subject: row.subject || "",
                createdAt: row.createdAt ? new Date(row.createdAt).toLocaleDateString("ar-EG") : "",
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

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="outgoing_letters_${new Date().toISOString().slice(0, 10)}.xlsx"`,
        );

        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const getOutgoingLetterById = async (req, res) => {
    try {
        const letter = await OutgoingLetter.findById(req.params.id)
            .populate("projectId", "name");

        if (!letter || letter.isDeleted) {
            return res.status(404).json({ status: "fail", message: "Letter not found" });
        }

        res.status(200).json({ status: "success", data: letter });
    } catch (error) {
        res.status(500).json({ status: "error", message: error.message });
    }
};

export const deleteOutgoingLetter = async (req, res) => {
    try {
        const { id } = req.params;

        const letter = await OutgoingLetter.findById(id);
        if (!letter || letter.isDeleted) {
            return res.status(404).json({
                status: "fail",
                message: "الخطاب الصادر غير موجود",
            });
        }

        letter.isDeleted = true;
        letter.deletedAt = new Date();
        letter.deletedBy = req.user?._id;
        await letter.save();

        res.status(200).json({
            status: "success",
            message: "تم حذف الخطاب الصادر بنجاح",
        });
    } catch (error) {
        res.status(500).json({
            status: "error",
            message: error.message,
        });
    }
};

export const updateOutgoingLetter = async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        if (req.files) {
            if (req.files.filePDF) updates.filePDF = req.files.filePDF[0].path;
            if (req.files.fileWord) updates.fileWord = req.files.fileWord[0].path;
        }

        const updatedLetter = await OutgoingLetter.findByIdAndUpdate(id, updates, {
            new: true,
            runValidators: true,
        });

        if (!updatedLetter) {
            return res.status(404).json({ status: "fail", message: "Letter not found" });
        }

        res.status(200).json({ status: "success", data: updatedLetter });
    } catch (error) {
        res.status(400).json({ status: "fail", message: error.message });
    }
};
