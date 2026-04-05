import mongoose from "mongoose";
import Company from "../models/company.model.js";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { deleteFiles } from "../../../utils/deleteFiles.js";
import logger from "../../../utils/logger.js";
import ExcelJS from "exceljs";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import companyModel from "../models/company.model.js";
import contractModel from "../../contract/models/contract.model.js";
import extractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";
import billOfQuantitieModel from "../../billOfQuantitie/models/billOfQuantitie.model.js";
// create
export const createCompany = catchAsync(async (req, res, next) => {
    const data = { ...req.body };

    if (req.files?.securityApprovalFile?.[0]) {
        const file = req.files.securityApprovalFile[0];
        data.securityApprovalFile = `uploads/${file.filename}`;
    }
    if (req.files?.companyDocuments?.length) {
        data.companyDocuments = req.files.companyDocuments.map(
            file => `uploads/${file.filename}`
        );
    }

    const company = await Company.create(data);
    logger.info(`Company created: ${company._id}`);
    res.json({ success: true, data: company });
});
// get all
// get all companies مع أقوى بحث في التاريخ
export const getCompanies = async (req, res) => {
    try {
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

        const query = { deleted: false };

        // Handle project filter via contracts
        if (req.query.project) {
            const contractQuery = { isDeleted: false };
            
            const projId = typeof req.query.project === 'object' 
                ? req.query.project.value 
                : req.query.project;
            
            if (mongoose.Types.ObjectId.isValid(projId)) {
                contractQuery.project = new mongoose.Types.ObjectId(projId);
            } else {
                contractQuery.project = projId;
            }


            const contracts = await contractModel.find(contractQuery).select('company').lean();
            const companyIds = contracts.map(c => c.company).filter(id => id);
            query._id = { $in: companyIds };
        }

        if (search) {
            query.$text = { $search: search };
        }

        // Add support for column filters (standardized format from frontend)
        Object.entries(filters).forEach(([field, value]) => {
            if (value !== undefined && value !== null && value !== "") {
                if (typeof value === "object" && value?.mode === "in" && Array.isArray(value?.value)) {
                    const normalizedValues = value.value
                        .filter((item) => item !== null && item !== undefined && item !== "")
                        .map((item) => String(item));
                    if (normalizedValues.length) {
                        query[field] = { $in: normalizedValues };
                    }
                    return;
                }

                query[field] = { $regex: new RegExp(escapeRegExp(String(value)), "i") };
            }
        });

        const options = {
            page,
            limit,
            sort: search
                ? { score: { $meta: "textScore" } }
                : { [sortBy]: sortOrder === "desc" ? -1 : 1 },
            lean: true,
        };

        const result = await Company.paginate(query, options);

        res.json({
            success: true,
            data: result.docs,
            total: result.totalDocs,
            limit: result.limit,
            page: result.page,
            totalPages: result.totalPages,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
// get projects for select (lightweight)
export const getCompaniesOptions = catchAsync(async (req, res, next) => {
    const { search = "", page = 1, limit = 10 } = req.query;

    const query = { deleted: false };

    if (search) {
        query.companyName = { $regex: search, $options: "i" };
    }

    const options = {
        page: Number(page),
        limit: Number(limit),
        sort: { createdAt: -1 },
        select: "companyName securityApprovalNumber commercialRegister",
        lean: true,
    };

    const result = await companyModel.paginate(query, options);

    const formattedOptions = result.docs.map(item => ({
        value: item._id,
        label: item.securityApprovalNumber 
            ? `${item.companyName} - ${item.securityApprovalNumber} - ${item.commercialRegister}`
            : item.companyName,
    }));

    res.status(200).json({
        success: true,
        results: formattedOptions,
        hasMore: result.hasNextPage,
    });
});

// get one
export const getCompany = catchAsync(async (req, res, next) => {
    const company = await Company.findById(req.params.id);
    if (!company) return next(new AppError("Company not found", 404));
    res.json({ success: true, data: company });
});
// update
export const updateCompany = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const oldCompany = await Company.findById(id);
    if (!oldCompany || oldCompany.deleted) {
        return next(new AppError("Company not found", 404));
    }

    // البيانات الجديدة (بس اللي جاية في الـ body)
    const updates = { ...req.body };

    // === معالجة الملفات (زي ما كنت بتعمل) ===
    if (req.files?.securityApprovalFile) {
        updates.securityApprovalFile = req.files.securityApprovalFile[0].path;
        if (oldCompany.securityApprovalFile) {
            deleteFiles([oldCompany.securityApprovalFile]);
        }
    }

    if (req.files?.companyDocuments?.length) {
        const existingDocuments = Array.isArray(oldCompany.companyDocuments)
            ? oldCompany.companyDocuments
            : [];
        const uploadedDocuments = req.files.companyDocuments.map(f => f.path);

        updates.companyDocuments = [...existingDocuments, ...uploadedDocuments];
    }

    // === التحديث الجزئي الآمن (بس الحقول اللي جاية) ===
    const updated = await Company.findByIdAndUpdate(
        id,
        { $set: updates },  // ← الأهم: $set مش تمرير الـ object مباشرة
        { new: true, runValidators: true }
    );

    logger.info(`Company partially updated: ${id}`);
    res.json({ success: true, data: updated });
});
// soft delete
export const deleteCompany = catchAsync(async (req, res, next) => {
    const company = await Company.findById(req.params.id);
    if (!company) return next(new AppError("Company not found", 404));

    // Soft delete
    await Company.findByIdAndUpdate(req.params.id, { deleted: true });

    // // Delete files
    // const filesToDelete = [];
    // if (company.securityApprovalFile) filesToDelete.push(company.securityApprovalFile);
    // if (company.companyDocuments) filesToDelete.push(...company.companyDocuments);
    // deleteFiles(filesToDelete);

    logger.info(`Company soft-deleted: ${req.params.id}`);
    res.json({ success: true, message: "Deleted" });
});

// hard delete
export const hardDeleteCompany = catchAsync(async (req, res, next) => {
    const company = await Company.findById(req.params.id);
    if (!company) return next(new AppError("Company not found", 404));

    // Delete files
    const filesToDelete = [];
    if (company.securityApprovalFile) filesToDelete.push(company.securityApprovalFile);
    if (company.companyDocuments) filesToDelete.push(...company.companyDocuments);
    deleteFiles(filesToDelete);

    await Company.findByIdAndDelete(req.params.id);

    logger.info(`Company hard-deleted: ${req.params.id}`);
    res.json({ success: true, message: "Deleted" });
});

// دالة عامة ترجع القيم الفريدة لأي حقل
// في controller
export const getFilterOptions = async (req, res) => {
    const field = req.params.field;

    // Validate allowed fields to prevent injection
    const allowedFields = [
        "companyCode", "companyName", "commercialRegister", "securityApprovalNumber",
        "companyCategory", "companyBrand", "companyActivity", "ownerName",
        "ownerNID", "representativeName", "legalForm", "fiscalYear"
    ];

    if (!allowedFields.includes(field)) {
        return res.status(400).json({ success: false, message: "Invalid field" });
    }

    const search = req.query.search || "";

    try {
        const regex = new RegExp(escapeRegExp(search), "i");
        const results = await Company.distinct(field, {
            [field]: regex,
            deleted: false
        });

        // Sort and limit
        const sorted = results
            .filter(Boolean) // remove null/undefined
            .sort((a, b) => a.localeCompare(b, 'ar'))
            .slice(0, 20);

        res.json({ success: true, data: sorted });
    } catch (err) {
        console.error("Filter options error:", err);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
/**
* تصدير الشركات إلى Excel
*/
export const exportToExcel = catchAsync(async (req, res, next) => {
    // 1. قراءة الفلاتر من الـ body (نفس الفلاتر التي تستخدمها في GET)
    const search = req.body.search || "";
    const filters = req.body.filters ? JSON.parse(req.body.filters) : {};
    const selectedColumns = Array.isArray(req.body.columns) ? req.body.columns : [];

    const columnConfig = {
        companyCode: { header: "كود الشركة", key: "companyCode", width: 15 },
        commercialRegister: { header: "رقم السجل", key: "commercialRegister", width: 15 },
        securityApprovalNumber: { header: "رقم الموافقة الامنية", key: "securityApprovalNumber", width: 15 },
        securityApprovalDate: { header: "تاريخ الموافقة الامنية", key: "securityApprovalDate", width: 15 },
        fiscalYear: { header: "العام المالي", key: "fiscalYear", width: 15 },
        companyName: { header: "اسم الشركة", key: "companyName", width: 15 },
        companyCategory: { header: "فئة الشركة", key: "companyCategory", width: 15 },
        companyBrand: { header: "السمة التجارية للشركة", key: "companyBrand", width: 15 },
        companyActivity: { header: "نشاط الشركة", key: "companyActivity", width: 15 },
        ownerName: { header: "مالك الشركة", key: "ownerName", width: 15 },
        ownerNID: { header: "الرقم القومي لمالك الشركة", key: "ownerNID", width: 15 },
        representativeName: { header: "اسم المندوب", key: "representativeName", width: 15 },
        address: { header: "عنوان الشركة", key: "address", width: 15 },
        phones: { header: "تليفونات الشركة", key: "phones", width: 15 },
        fax: { header: "فاكس الشركة", key: "fax", width: 15 },
        email: { header: "بريد الشركة", key: "email", width: 15 },
        legalForm: { header: "الشكل القانوني", key: "legalForm", width: 15 },
        securityFileNumber: { header: "رقم الملف بمكتب الامن", key: "securityFileNumber", width: 15 },
        securityApprovalFile: { header: "ملف الموافقة الامنية", key: "securityApprovalFile", width: 15 },
        companyDocuments: { header: "اوراق الشركة", key: "companyDocuments", width: 15 },
        createdAt: { header: "تاريخ الانشاء", key: "createdAt", width: 15 },
    };

    const allowedColumnIds = Object.keys(columnConfig);
    const finalColumnIds = selectedColumns.length
        ? selectedColumns.filter((id) => allowedColumnIds.includes(id))
        : allowedColumnIds;

    // 2. بناء الـ query (نفس منطق getCompanies)
    const query = { deleted: false };

    if (search) {
        query.$text = { $search: search };
    }

    Object.keys(filters).forEach((field) => {
        if (filters[field] !== undefined && filters[field] !== null && filters[field] !== "") {
            const filterValue = filters[field];

            if (
                typeof filterValue === "object"
                && filterValue?.mode === "in"
                && Array.isArray(filterValue?.value)
            ) {
                const normalizedValues = filterValue.value
                    .filter((item) => item !== null && item !== undefined && item !== "")
                    .map((item) => String(item));
                if (normalizedValues.length) {
                    query[field] = { $in: normalizedValues };
                }
                return;
            }

            query[field] = { $regex: new RegExp(escapeRegExp(String(filterValue)), "i") };
        }
    });

    const selectFields = finalColumnIds.reduce((acc, field) => {
        acc[field] = 1;
        return acc;
    }, {});

    if (!Object.keys(selectFields).length) {
        return next(new AppError("لا توجد أعمدة محددة للتصدير", 400));
    }

    // 3. جلب البيانات (بدون pagination لأننا نريد كل النتائج)
    const companies = await Company.find(query)
        .select(selectFields)
        .sort({ createdAt: -1 })
        .lean(); // .lean() يعطي plain JS objects → أسرع

    if (!companies.length) {
        return next(new AppError("لا توجد بيانات للتصدير", 404));
    }

    // 4. إنشاء Workbook
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("الشركات");

    // 5. العناوين (بالعربي)
    sheet.columns = finalColumnIds.map((columnId) => columnConfig[columnId]);

    // 6. إضافة الصفوف
    companies.forEach(c => {
        sheet.addRow({
            ...c,
            phones: Array.isArray(c.phones) ? c.phones.join(", ") : c.phones,
            companyDocuments: Array.isArray(c.companyDocuments) ? c.companyDocuments.join(", ") : c.companyDocuments,
            securityApprovalDate: c.securityApprovalDate
                ? new Date(c.securityApprovalDate).toLocaleDateString("ar-EG")
                : "",
            createdAt: new Date(c.createdAt).toLocaleDateString("ar-EG"),
        });
    });

    // 7. تنسيق الـ Header
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1f4e79" },
    };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };

    // 8. إرسال الملف
    res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
        "Content-Disposition",
        `attachment; filename=companies_${new Date().toISOString().slice(0, 10)}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
});

// Get company position dashboard data
export const getCompanyPosition = catchAsync(async (req, res, next) => {
    const companies = await companyModel.find({ deleted: false });

    const data = await Promise.all(companies.map(async (company) => {
        // === Get all contracts for this company ===
        const contracts = await contractModel.find({ 
            company: company._id, 
            isDeleted: false 
        }).lean();
        
        const contractCount = contracts.length;
        const contractValueSum = contracts.reduce((sum, c) => sum + (c.contractValue || 0), 0);

        // === Count unique projects from contracts ===
        const uniqueProjectIds = [...new Set(contracts.map(c => c.project?.toString()).filter(Boolean))];
        const assignedProjectsCount = uniqueProjectIds.length;

        // === Count Bill of Quantities ===
        const boqs = await billOfQuantitieModel.find({
            company: company._id,
            isDeleted: false
        }).lean();
        
        const boqCount = boqs.length;
        const boqValueSum = boqs.reduce((sum, b) => {
            // Calculate BOQ value from disciplines
            const disciplineSum = (b.disciplines || []).reduce((dSum, d) => dSum + (d.amount || 0), 0);
            return sum + disciplineSum;
        }, 0);

        // === Get all extract advances for this company ===
        const extracts = await extractAdvanceModel.find({
            company: company._id,
            isDeleted: false
        }).lean();

        // === Calculate اجمالي المستحق: sum of LAST extract value per contract ===
        const lastExtractPerContract = {};
        for (const contract of contracts) {
            const contractExtracts = extracts
                .filter(e => e.contract?.toString() === contract._id.toString())
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            
            if (contractExtracts.length > 0) {
                lastExtractPerContract[contract._id.toString()] = contractExtracts[0].extractValue || 0;
            }
        }
        const totalDue = Object.values(lastExtractPerContract).reduce((sum, val) => sum + val, 0);

        // === Calculate اجمالي المنصرف خامات: sum of ALL material values across ALL extracts ===
        const totalDisbursedMaterials = extracts.reduce((sum, e) => sum + (e.deductedMaterials || 0), 0);

        // === Calculate اجمالي المنصرف مستخلصات: sum of LAST extract value per contract ===
        const totalDisbursedExtracts = totalDue; // Same as اجمالي المستحق

        // === Calculate اجمالي صافي المنصرف: (sum of last extract per contract) - (sum of all material values) ===
        const totalNetDisbursed = totalDue - totalDisbursedMaterials;

        // === Calculate اجمالي المتبقي: اجمالي المستحق - اجمالي صافي المنصرف ===
        const totalRemaining = totalDue - totalNetDisbursed;

        return {
            companyName: company.companyName || "----",
            securityApprovalNumber: company.securityApprovalNumber || "----",
            عدد_المشروعات_المسندة: assignedProjectsCount,
            عدد_المقايسات: boqCount,
            قيمة_المقايسات: boqValueSum,
            عدد_العقود: contractCount,
            قيمة_العقود: contractValueSum,
            اجمالي_المنصرف_خامات: totalDisbursedMaterials,
            اجمالي_المنصرف_مستخلصات: totalDisbursedExtracts,
            اجمالي_المستحق: totalDue,
            اجمالي_صافي_المنصرف: totalNetDisbursed,
            اجمالي_المتبقي: totalRemaining,
        };
    }));

    res.json({ success: true, data });
});
