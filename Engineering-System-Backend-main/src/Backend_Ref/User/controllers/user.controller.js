import User from "../models/user.model.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import { escapeRegExp } from "../../../utils/escapeRegExp.js";
import logger from "../../../utils/logger.js";
import { normalizePermissions, hasPermission } from "../../../utils/permission.utils.js";
import ExcelJS from "exceljs";
import { populate } from "dotenv";

const parseFiltersPayload = (rawFilters) => {
    if (!rawFilters) return {};
    if (typeof rawFilters === "object") return rawFilters;
    try {
        const parsed = JSON.parse(rawFilters);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
};

const applyUserFiltersToQuery = (query, filters, organizationalUnitFilter) => {
    Object.entries(filters || {}).forEach(([field, rawValue]) => {
        if (rawValue === undefined || rawValue === null || rawValue === "") return;

        const isModeIn =
            typeof rawValue === "object"
            && rawValue?.mode === "in"
            && Array.isArray(rawValue?.value);

        const values = isModeIn
            ? rawValue.value
                .filter((item) => item !== undefined && item !== null && String(item).trim() !== "")
                .map((item) => String(item).trim())
            : [];

        if (field === "organizationalUnit") {
            if (isModeIn) return;
            if (organizationalUnitFilter?.$in) {
                const allowed = organizationalUnitFilter.$in.map(String);
                if (!allowed.includes(String(rawValue))) return;
            }
            query.organizationalUnit = rawValue;
            return;
        }

        if (field === "role") {
            if (isModeIn) {
                if (values.length) query.role = { $in: values };
                return;
            }
            query.role = rawValue;
            return;
        }

        if (field === "permissions") {
            if (isModeIn) {
                if (values.length) query["permissions.action"] = { $in: values };
                return;
            }
            query["permissions.action"] = { $regex: new RegExp(escapeRegExp(String(rawValue)), "i") };
            return;
        }

        if (field === "phones") {
            if (isModeIn) {
                if (values.length) query.phones = { $in: values };
                return;
            }
            query.phones = { $elemMatch: { $regex: new RegExp(escapeRegExp(String(rawValue)), "i") } };
            return;
        }

        if (isModeIn) {
            if (values.length) query[field] = { $in: values };
            return;
        }

        query[field] = { $regex: new RegExp(escapeRegExp(String(rawValue)), "i") };
    });
};
export const createUser = catchAsync(async (req, res, next) => {
    const currentUser = req.user;
    const { role, organizationalUnit, ...rest } = req.body;

    // سوبر أدمن فقط من ينشئ سوبر أدمن
    if (role === "SUPER_ADMIN" && currentUser.role !== "SUPER_ADMIN") {
        return next(new AppError("غير مسموح بإنشاء سوبر أدمن", 403));
    }

    // جلب صلاحية الـ create
    const createPerm = currentUser.permissions.find(p => p.action === "users:create");

    let finalUnit = organizationalUnit;

    if (createPerm && createPerm.scope !== "ALL") {
        if (createPerm.scope === "OWN_UNIT") {
            finalUnit = currentUser.organizationalUnit;
        } else if (createPerm.scope === "CUSTOM_UNITS") {
            if (!createPerm.units.includes(organizationalUnit)) {
                return next(new AppError("لا يمكنك إنشاء مستخدم في وحدة غير مسموحة لك", 403));
            }
        }

        // اجبار الوحدة إذا كانت OWN_UNIT
        if (createPerm.scope === "OWN_UNIT" && organizationalUnit && organizationalUnit !== currentUser.organizationalUnit.toString()) {
            return next(new AppError("لا يمكنك إنشاء مستخدم خارج وحدتك", 403));
        }
    }

    const newUser = await User.create({
        ...rest,
        role: role || "USER",
        organizationalUnit: finalUnit || currentUser.organizationalUnit, // fallback
        createdBy: currentUser._id,
    });

    res.status(201).json({ success: true, data: newUser });
});


export const getUsers = async (req, res) => {
    console.log(req.organizationalUnitFilter);
    const currentUser = req.user;
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || "";
        const sortBy = req.query.sortBy || "createdAt";
        const sortOrder = req.query.sortOrder || "desc";
        const filters = parseFiltersPayload(req.query.filters);

        const query = {
            isDeleted: false,
            _id: { $ne: currentUser._id },
        };
        // === الجديد: إضافة فلتر الوحدة التنظيمية تلقائيًا ===
        if (req.organizationalUnitFilter) {
            query.organizationalUnit = req.organizationalUnitFilter;
        }

        if (search) {
            query.$text = { $search: search };
        }

        applyUserFiltersToQuery(query, filters, req.organizationalUnitFilter);


        const options = {
            page,
            limit,
            sort: search
                ? { score: { $meta: "textScore" } }
                : { [sortBy]: sortOrder === "desc" ? -1 : 1 },
            lean: true,
            populate: "organizationalUnit",
        };

        const result = await User.paginate(query, options);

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
        res.status(500).json({ success: false, message: "Internal Server Error" });
    }
};

export const getUser = catchAsync(async (req, res, next) => {
    const user = await User.findById(req.params.id)
        .populate({
            path: "organizationalUnit",
            select: "name path",
            populate: {
                path: "path",
                select: "name",
            },
        })
        .populate("createdBy", "name")
        .populate("permissions.units", "name");

    if (!user) return next(new AppError("User not found", 404));

    res.json({ success: true, data: user });
});

export const updateUser = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    // ممنوع تعديل الصلاحيات من هذا الراوت نهائيًا
    if (req.body.permissions !== undefined) {
        return next(new AppError("لا يمكن تعديل الصلاحيات من هنا. استخدم المسار /permissions", 403));
    }

    // ممنوع تغيير الـ role إلا للسوبر أدمن
    if (req.body.role && req.user.role !== "super_admin") {
        return next(new AppError("غير مسموح بتغيير نوع المستخدم", 403));
    }

    const oldUser = await User.findById(id);
    if (!oldUser || oldUser.isDeleted) {
        return next(new AppError("المستخدم غير موجود", 404));
    }
    if (req.body.organizationalUnit) {
        const updatePerm = currentUser.permissions.find(p => p.action === "users:update");

        if (updatePerm && updatePerm.scope !== "ALL") {
            const newUnit = req.body.organizationalUnit;
            const oldUnit = oldUser.organizationalUnit.toString();

            if (updatePerm.scope === "OWN_UNIT") {
                if (newUnit !== currentUser.organizationalUnit.toString()) {
                    return next(new AppError("لا يمكنك نقل المستخدم لوحدة خارج وحدتك", 403));
                }
            } else if (updatePerm.scope === "CUSTOM_UNITS") {
                if (!updatePerm.units.some(u => u.toString() === newUnit)) {
                    return next(new AppError("لا يمكنك نقل المستخدم لوحدة غير مسموحة لك", 403));
                }
            }
        }
    }
    const updated = await User.findByIdAndUpdate(
        id,
        { $set: req.body },
        { new: true, runValidators: true }
    );

    res.json({ success: true, data: updated });
});

export const deleteUser = catchAsync(async (req, res, next) => {
    const currentUser = req.user;
    // svae delete user super admin
    const user = await User.findById(req.params.id);
    if (!user || user.isDeleted) return next(new AppError("User not found", 404));
    if (user.role === "super_admin") {
        if (currentUser.role !== "super_admin") {
            return next(new AppError("لا يمكنك حذف سوبر ادمن الا السوبر ادمن", 403));
        }
    }
    // Soft delete
    await User.findByIdAndUpdate(req.params.id, { isDeleted: true });

    logger.info(`User soft-deleted: ${req.params.id}`);
    res.json({ success: true, message: "Deleted" });
});

export const hardDeleteUser = catchAsync(async (req, res, next) => {
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError("User not found", 404));

    // Delete files
    // const filesToDelete = [];
    // if (company.securityApprovalFile) filesToDelete.push(company.securityApprovalFile);
    // if (company.companyDocuments) filesToDelete.push(...company.companyDocuments);
    // deleteFiles(filesToDelete);

    await User.findByIdAndDelete(req.params.id);

    logger.info(`User hard-deleted: ${req.params.id}`);
    res.json({ success: true, message: "Deleted" });
});


export const getFilterOptions = async (req, res) => {
    const field = req.params.field;

    // Validate allowed fields to prevent injection
    const allowedFields = [
        "fullName", "mainUnit", "commercialRegister", "subUnit",
        "specialization", "office", "username", "role",
        "permissions"];

    if (!allowedFields.includes(field)) {
        return res.status(400).json({ success: false, message: "Invalid field" });
    }

    const search = req.query.search || "";

    try {
        const regex = new RegExp(escapeRegExp(search), "i");
        const results = await User.distinct(field, {
            [field]: regex,
            isDeleted: false
        });

        // Sort and limit
        const sorted = results
            .filter(Boolean) // remove null/undefined
            .sort((a, b) => a.localeCompare(b, 'ar'))
            .slice(0, 20);

        res.json({ success: true, data: sorted });
    } catch (err) {
        console.error("Filter options error:", err);
        // use AppError to handle errors
        throw new AppError("Internal Server Error", 500);
    }
};

export const exportUsersToExcel = catchAsync(async (req, res, next) => {
    // 1. قراءة الفلاتر من الـ body (نفس الفلاتر التي تستخدمها في GET)
    const search = req.body.search || "";
    const filters = parseFiltersPayload(req.body.filters);

    // 2. بناء الـ query (نفس منطق getCompanies)
    const query = { isDeleted: false, _id: { $ne: req.user?._id } };

    if (req.organizationalUnitFilter) {
        query.organizationalUnit = req.organizationalUnitFilter;
    }

    if (search) {
        query.$text = { $search: search };
    }

    applyUserFiltersToQuery(query, filters, req.organizationalUnitFilter);

    // 3. جلب البيانات (بدون pagination لأننا نريد كل النتائج)
    const users = await User.find(query)
        .select({
            fullNameArabic: 1,
            fullNameEnglish: 1,
            specialization: 1,
            phones: 1,
            organizationalUnit: 1,
            username: 1,
            role: 1,
            permissions: 1,
            createdAt: 1,
        })
        .populate("organizationalUnit", "name")
        .sort({ createdAt: -1 })
        .lean(); // .lean() يعطي plain JS objects → أسرع

    if (!users.length) {
        return next(new AppError("لا توجد بيانات للتصدير", 404));
    }

    // 4. إنشاء Workbook
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Users");

    // 5. العناوين (بالعربي)
    sheet.columns = [
        { header: "اسم المستخدم عربي", key: "fullNameArabic", width: 25 },
        { header: "اسم المستخدم انجليزي", key: "fullNameEnglish", width: 25 },
        { header: "التخصص", key: "specialization", width: 15 },
        { header: "رقم الهاتف", key: "phones", width: 20 },
        { header: "الوحدة التابع لها", key: "organizationalUnit", width: 30 },
        { header: "اسم المستخدم في تسجيل الدخول", key: "username", width: 15 },
        { header: "نوع المستخدم", key: "role", width: 15 },
        { header: "الصلاحيات", key: "permissions", width: 15 },
        { header: "تاريخ الانشاء", key: "createdAt", width: 15 },
    ];

    // 6. إضافة الصفوف
    users.forEach(c => {
        sheet.addRow({
            ...c,
            phones: Array.isArray(c.phones) ? c.phones.join(", ") : c.phones,
            organizationalUnit: c.organizationalUnit?.name || "",
            permissions: Array.isArray(c.permissions) ? c.permissions.map((permission) => permission?.action).filter(Boolean).join(", ") : "",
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

export const updateUserPermissions = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const currentUser = req.user;

    const targetUser = await User.findOne({
        _id: id,
        isDeleted: false
    });

    if (!targetUser) {
        return next(new AppError("المستخدم غير موجود أو تم حذفه", 404));
    }

    if (targetUser.role === "SUPER_ADMIN" && currentUser.role !== "SUPER_ADMIN") {
        return next(new AppError("لا يمكن تعديل صلاحيات السوبر أدمن إلا من سوبر أدمن آخر", 403));
    }

    if (targetUser._id.toString() === currentUser._id.toString()) {
        return next(new AppError("لا يمكنك تعديل صلاحيات حسابك الشخصي", 403));
    }

    let { permissions } = req.body;

    if (!Array.isArray(permissions)) {
        return next(new AppError("حقل permissions يجب أن يكون مصفوفة", 400));
    }

    if (permissions.length === 0) {
        permissions = []; // مسموح فاضي
    }

    // تحويل الـ strings إلى objects إذا كانت strings (للتوافق مع الكود القديم)
    const processedPermissions = permissions.map(perm => {
        if (typeof perm === "string") {
            return {
                action: perm,
                scope: "ALL",
                units: []
            };
        }
        // لو كائن، نتأكد من الحقول الأساسية
        if (typeof perm === "object" && perm.action) {
            return {
                action: perm.action,
                scope: perm.scope || "ALL",
                units: perm.scope === "CUSTOM_UNITS" ? (perm.units || []) : []
            };
        }
        throw new AppError("صيغة صلاحية غير صالحة", 400);
    });

    // التحقق من الأمان: لا يمكن منح صلاحية لا تملكها (إلا للسوبر أدمن)
    if (currentUser.role !== "SUPER_ADMIN") {
        // جلب صلاحيات المستخدم الحالي مع الـ permissions
        const currentUserWithPerms = await User.findById(currentUser._id);

        for (const perm of processedPermissions) {
            if (!hasPermission(currentUserWithPerms, perm)) {
                return next(new AppError("لا يمكنك منح صلاحية لا تملكها بنفسك", 403));
            }
        }
    }

    // تطبيع الصلاحيات (إضافة :read تلقائيًا إلخ)
    const finalPermissions = normalizePermissions(processedPermissions);

    // تحديث المستخدم
    const updatedUser = await User.findByIdAndUpdate(
        id,
        { permissions: finalPermissions },
        { new: true, runValidators: true }
    )
        .select("fullNameArabic fullNameEnglish username role permissions avatar organizationalUnit")
        .populate("organizationalUnit", "nameArabic nameEnglish");

    logger.info(`Permissions updated for user ${targetUser.username} (${id}) by ${currentUser.username}`);

    res.json({
        success: true,
        message: "تم تحديث الصلاحيات بنجاح",
        data: updatedUser
    });
});
