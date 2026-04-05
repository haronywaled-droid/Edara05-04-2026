import Project from "../modules/project/models/project.model.js";
import Company from "../modules/procurementMemos/models/Company.js";
import OfficeRecord from "../modules/officeRecords/models/officeRecord.model.js";
import OfficeTask from "../modules/officeTasks/models/officeTask.model.js";
import User from "../modules/User/models/user.model.js";
import { OFFICE_KEYS, PAGE_KEYS } from "../modules/officeRecords/constants/officeRecords.constants.js";
import logger from "../utils/logger.js";

const OFFICE_MODULES = {
  nashr: "publication",
  oqood: "contracts",
  siyana: "maintenance",
  tawridat: "supplies",
  mashtarawat: "procurement",
  mizaniya: "budget",
  hesabat: "accounts",
};

export const seedOfficeMigrationPhase1 = async () => {
  const [projectCount, officeRecordCount, officeTaskCount] = await Promise.all([
    Project.countDocuments(),
    OfficeRecord.countDocuments(),
    OfficeTask.countDocuments(),
  ]);

  if (projectCount > 0 && officeRecordCount > 0 && officeTaskCount > 0) {
    logger.info("Office migration phase 1 seed data already exists. Skipping.");
    return;
  }

  const ownerUser = await User.findOne({ role: { $in: ["SUPER_ADMIN", "مدير", "مكتب"] } }).lean();
  const companiesSeed = [
    { code: "CMP-001", name: "شركة البناء الحديثة" },
    { code: "CMP-002", name: "شركة الكهرباء الوطنية" },
    { code: "CMP-003", name: "شركة الإنشاءات العامة" },
    { code: "CMP-004", name: "شركة أطلس للمقاولات" },
  ];

  for (const company of companiesSeed) {
    await Company.findOneAndUpdate({ code: company.code }, company, { upsert: true, new: true });
  }

  let projects = await Project.find().limit(12);
  if (!projects.length) {
    const generated = [];
    for (let i = 0; i < 12; i += 1) {
      const officeKey = OFFICE_KEYS[i % OFFICE_KEYS.length];
      generated.push({
        projectCode: `PRJ-${String(i + 1).padStart(3, "0")}`,
        projectName: `مشروع ترحيل المكتب ${officeKey} ${i + 1}`,
        financialYear: i % 2 === 0 ? "2025" : "2026",
        projectType: i % 2 === 0 ? "إنشاء" : "صيانة",
        projectTypeCode: i % 2 === 0 ? "NEW" : "MNT",
        officeScope: officeKey,
        moduleScope: OFFICE_MODULES[officeKey],
        responsibleBranch: `فرع ${officeKey}`,
        branchCode: `BR-${String((i % 7) + 1).padStart(3, "0")}`,
        branchName: `فرع ${officeKey}`,
        estimatedCost: 500000 + (i + 1) * 100000,
        ownerEntity: "الإدارة العامة",
        issueDate: new Date(`2025-${String((i % 12) + 1).padStart(2, "0")}-01`),
        publicationDate: new Date(`2025-${String((i % 12) + 1).padStart(2, "0")}-10`),
        isActive: true,
      });
    }
    projects = await Project.insertMany(generated);
  }

  const companies = await Company.find().limit(4).lean();

  if (officeRecordCount === 0) {
    const officeRecords = PAGE_KEYS.map((pageKey, idx) => {
      const officeKey = OFFICE_KEYS[idx % OFFICE_KEYS.length];
      const project = projects[idx % projects.length];
      const company = companies[idx % companies.length];
      const date = new Date(`2026-01-${String((idx % 28) + 1).padStart(2, "0")}`);

      return {
        officeKey,
        pageKey,
        moduleKey: OFFICE_MODULES[officeKey],
        tabKey: pageKey,
        subtype: idx % 2 === 0 ? "primary" : "secondary",
        title: `سجل ${pageKey}`,
        status: idx % 3 === 0 ? "pending" : "completed",
        projectId: project._id,
        projectCode: project.projectCode,
        projectName: project.projectName,
        projectType: project.projectType,
        projectTypeCode: project.projectTypeCode,
        projectCost: project.estimatedCost || 0,
        financialYear: project.financialYear,
        branchCode: project.branchCode || `BR-${idx}`,
        branchName: project.branchName || project.responsibleBranch || "فرع عام",
        issueDate: date,
        officeDate: date,
        companyId: company?._id,
        companyName: company?.name,
        paymentMethod: idx % 2 === 0 ? "تحويل بنكي" : "شيك",
        reportMonth: `${(idx % 12) + 1}`,
        reportYear: 2026,
        extractionNumber: `EXT-${String(idx + 1).padStart(3, "0")}`,
        guaranteeNumber: `GUA-${String(idx + 1).padStart(3, "0")}`,
        supplyOrderNo: `SO-${String(idx + 1).padStart(3, "0")}`,
        employeeName: ownerUser?.fullNameArabic || "مستخدم النظام",
        createdBy: ownerUser?._id,
        updatedBy: ownerUser?._id,
        metadata: { source: "seedOfficeMigrationPhase1", tab: pageKey },
      };
    });
    await OfficeRecord.insertMany(officeRecords);
  }

  if (officeTaskCount === 0) {
    const officeTasks = PAGE_KEYS.map((pageKey, idx) => {
      const officeKey = OFFICE_KEYS[idx % OFFICE_KEYS.length];
      const project = projects[idx % projects.length];
      const company = companies[idx % companies.length];
      return {
        taskName: `مهمة ${pageKey}`,
        office: officeKey === "nashr" ? "مكتب النشر" :
          officeKey === "oqood" ? "مكتب العقود" :
          officeKey === "siyana" ? "مكتب الصيانة" :
          officeKey === "tawridat" ? "مكتب التوريدات" :
          officeKey === "mashtarawat" ? "مكتب المشتريات" :
          officeKey === "mizaniya" ? "مكتب الميزانية" : "مكتب الحسابات",
        projectId: project._id,
        projectCode: project.projectCode,
        companyId: company?._id,
        companyName: company?.name || null,
        moduleKey: OFFICE_MODULES[officeKey],
        pageKey,
        status: idx % 4 === 0 ? "done" : idx % 3 === 0 ? "in_progress" : "pending",
        priority: idx % 5 === 0 ? "high" : "medium",
        notes: `مهمة مترابطة مع التبويب ${pageKey}`,
        employee: ownerUser?._id || null,
        assignedAt: new Date(),
        createdBy: ownerUser?._id,
        updatedBy: ownerUser?._id,
      };
    });
    await OfficeTask.insertMany(officeTasks);
  }

  logger.info("Office migration phase 1 seed completed.");
};

