import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../src/config/database.js";
import OfficeRecord from "../src/modules/officeRecords/models/officeRecord.model.js";
import OfficeTask from "../src/modules/officeTasks/models/officeTask.model.js";
import Project from "../src/modules/project/models/project.model.js";
import Company from "../src/modules/procurementMemos/models/Company.js";
import User from "../src/modules/User/models/user.model.js";
import OrganizationalUnit from "../src/modules/organizationalUnit/models/organizationalUnit.model.js";

dotenv.config();

const OFFICE_NAMES = {
  nashr: "مكتب النشر",
  oqood: "مكتب العقود",
  siyana: "مكتب الصيانة",
  tawridat: "مكتب التوريدات",
  mashtarawat: "مكتب المشتريات",
  mizaniya: "مكتب الميزانية",
  hesabat: "مكتب الحسابات",
};

const PAGE_MAP = {
  nashr: ["Tahsilat", "Bay3Krassat", "Tiba3aMozakrat", "ByanatAlmashro3", "IstkmalByanat", "IdafaShorot", "ManagerTasks", "EmployeeTasks", "AssignTask"],
  oqood: ["Ejra2at", "TasjilAlMawqifAlMali", "ByanatAlmashro3Oqood", "TasjilByanAlMashro3"],
  siyana: ["SiyanaBayan"],
  tawridat: ["TasjilAlMawqifAlHali", "MutabaatAlTaswyat", "ByanAwamarTawrid", "NamozhajDaribatAlMabiaat", "MutabaatAlTaqarir"],
  mashtarawat: ["MohamatAlModirMashtarawat", "MohamatAlMowazafMashtarawat", "ByanatAlmashro3at", "MahdarEjra2at"],
  mizaniya: ["ByanAlTa3aqud", "TasjilAlMakhsamat"],
  hesabat: ["TasjilKhetabaatAlDaman", "MutabaatDukholWaKhuroojAlMustakhlasat", "AlTaqarir"],
};

const makeDate = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d;
};

const run = async () => {
  await connectDB();

  // Cleanup previous phase-1 seed set only
  await OfficeRecord.deleteMany({ "metadata.seedTag": "office-phase1" });
  await OfficeTask.deleteMany({ notes: /office-phase1/i });
  await Project.deleteMany({ projectCode: /^PH1-/ });
  await Company.deleteMany({ code: /^PH1-C/ });
  await User.deleteMany({ username: /^phase1_/ });
  await OrganizationalUnit.deleteMany({ code: /^PH1-OU/ });

  const superAdmin = await User.create({
    fullNameArabic: "مدير النظام التجريبي",
    fullNameEnglish: "Phase1 Super Admin",
    username: "phase1_superadmin",
    password: "Password123",
    role: "SUPER_ADMIN",
  });

  const rootUnit = await OrganizationalUnit.create({
    name: "وحدة المرحلة الأولى",
    code: "PH1-OU-ROOT",
    createdBy: superAdmin._id,
  });

  const users = [];
  const officeUserMap = {};
  for (const [officeKey, officeName] of Object.entries(OFFICE_NAMES)) {
    officeUserMap[officeKey] = [];
    for (let i = 1; i <= 3; i += 1) {
      const user = await User.create({
        fullNameArabic: `موظف ${officeName} ${i}`,
        fullNameEnglish: `Employee ${officeKey} ${i}`,
        specialization: i % 2 ? "CIVILIAN" : "MILITARY",
        username: `phase1_${officeKey}_${i}`,
        password: "Password123",
        role: i === 1 ? "مدير" : "مكتب",
        organizationalUnit: rootUnit._id,
        createdBy: superAdmin._id,
      });
      users.push(user);
      officeUserMap[officeKey].push(user);
    }
  }

  const companies = await Company.insertMany(
    Array.from({ length: 18 }, (_, idx) => ({
      code: `PH1-C${String(idx + 1).padStart(3, "0")}`,
      name: `شركة المرحلة الأولى ${idx + 1}`,
    }))
  );

  const allProjects = [];
  for (const [officeKey] of Object.entries(OFFICE_NAMES)) {
    for (let i = 1; i <= 4; i += 1) {
      allProjects.push({
        projectCode: `PH1-${officeKey.toUpperCase()}-${String(i).padStart(3, "0")}`,
        financialYear: i % 2 ? "2026/2025" : "2025/2024",
        projectType: i % 2 ? "أعمال إنشائية" : "أعمال صيانة",
        projectTypeCode: `${officeKey.toUpperCase()}-${i}`,
        projectName: `مشروع ${OFFICE_NAMES[officeKey]} رقم ${i}`,
        contractingMethod: i % 2 ? "مناقصة عامة" : "ممارسة",
        publicationMethod: "نشر داخلي",
        issueDate: makeDate(-200 + i),
        cartArrivalDate: makeDate(-210 + i),
        actualStartDate: makeDate(-180 + i),
        actualEndDate: makeDate(120 + i),
        ownerEntity: "جهة الإسناد الرئيسية",
        estimatedCost: 1500000 + i * 55000,
        costPercentage: 5 + i,
        treasuryCode: `TR-${i}`,
        branchMemoNumber: 100 + i,
        premiumRate: 2 + i,
        responsibleBranch: `الفرع ${i}`,
        company: companies[(i - 1) % companies.length].name,
        responsibleEmployee: officeUserMap[officeKey][1].fullNameArabic,
        responsibleEmployeeId: i,
        openingDate: makeDate(-90 + i),
        actualOpeningDate: makeDate(-80 + i),
        publicationDate: makeDate(-100 + i),
        mainProject: `مشروع رئيسي ${officeKey}`,
        mainProjectCode: `MAIN-${officeKey.toUpperCase()}`,
      });
    }
  }

  const projects = await Project.insertMany(allProjects);

  const records = [];
  let serial = 1;

  for (const [officeKey, pages] of Object.entries(PAGE_MAP)) {
    for (const pageKey of pages) {
      for (let i = 0; i < 3; i += 1) {
        const project = projects[(serial + i) % projects.length];
        const company = companies[(serial + i) % companies.length];
        const employee = officeUserMap[officeKey][i % officeUserMap[officeKey].length];

        records.push({
          officeKey,
          pageKey,
          subtype: i % 2 ? "financial" : "technical",
          title: `سجل ${pageKey} - ${i + 1}`,
          status: i === 2 ? "closed" : "active",

          projectId: project._id,
          projectCode: project.projectCode,
          projectName: project.projectName,
          projectType: project.projectType,
          projectTypeCode: project.projectTypeCode,
          projectCost: Number(project.estimatedCost) + i * 1000,
          financialYear: project.financialYear,
          branchCode: `BR-${(i % 4) + 1}`,
          branchName: `الفرع ${(i % 4) + 1}`,
          ownerName: "الجهة الطالبة",

          officeDate: makeDate(-30 + i),
          dueDate: makeDate(5 + i),
          printDate: makeDate(-10 + i),
          issueDate: project.issueDate,
          cartArrivalDate: project.cartArrivalDate,
          actualStartDate: project.actualStartDate,
          actualEndDate: project.actualEndDate,
          openingDate: project.openingDate,
          publicationDate: project.publicationDate,

          amount: 50000 + serial * 100,
          disbursedAmount: 30000 + serial * 80,
          previousBalance: 200000 + serial * 120,
          currentBalance: 170000 + serial * 100,
          contractValue: 400000 + serial * 220,
          estimatedValue: 420000 + serial * 240,

          companyId: company._id,
          companyName: company.name,
          companyAddress: `عنوان ${company.name}`,
          companyManagerName: `مدير ${company.name}`,
          paymentMethod: i % 2 ? "نقدي" : "شيك",

          reportMonth: ["يناير", "فبراير", "مارس"][i],
          reportYear: 2026,
          reportTitle: `تقرير ${pageKey}`,

          beneficiary: `جهة مستفيدة ${i + 1}`,
          employeeCode: employee.username,
          employeeName: employee.fullNameArabic,

          contractingMethod: project.contractingMethod,
          publicationMethod: project.publicationMethod,
          treasuryCode: project.treasuryCode,
          branchMemoNumber: project.branchMemoNumber,
          premiumRate: project.premiumRate,
          mainProject: project.mainProject,
          mainProjectCode: project.mainProjectCode,
          budgetCode: `BG-${i + 1}`,
          itemCode: `IT-${i + 1}`,
          disbursementCode: `DS-${i + 1}`,
          deductionItemCode: `DD-${i + 1}`,

          supplyOrderNo: `SO-${officeKey}-${serial}`,
          settlementEntryDate: makeDate(-15 + i),
          settlementExitDate: makeDate(-2 + i),
          responsibleEmployeeName: employee.fullNameArabic,

          taxRegistrationNo: `TAX-REG-${serial}`,
          taxFileNo: `TAX-FILE-${serial}`,
          taxAmount: 1450 + serial,
          taxRate: 14,
          contractOrderNo: `ORD-${serial}`,
          contractDate: makeDate(-120 + i),
          advancePaymentRate: 10,
          advancePaymentValue: 5000 + serial,

          guaranteeType: i % 2 ? "ابتدائي" : "نهائي",
          guaranteeNumber: `GL-${serial}`,
          guaranteeIssueDate: makeDate(-60 + i),
          guaranteeRenewalDate: makeDate(60 + i),
          guaranteeCreationDate: makeDate(-80 + i),
          guaranteeRenewalFrom: makeDate(-1 + i),
          guaranteeRenewalTo: makeDate(90 + i),
          guaranteeCount: i + 1,
          guaranteeAuthority: "بنك مصر",

          extractionNumber: `EXT-${serial}`,
          extractionType: i % 2 ? "ختامي" : "جاري",
          archiveEntryDate: makeDate(-20 + i),
          followupDate: makeDate(-10 + i),
          payableAmount: 25000 + serial * 50,
          exitDate: makeDate(30 + i),

          committeeType: i % 2 ? "لجنة فنية" : "لجنة مالية",
          committeeDayName: ["السبت", "الأحد", "الاثنين"][i],
          committeeStatement: `بيان لجنة ${pageKey}`,
          securityApprovalNo: `SEC-${serial}`,
          paperCountTechnical: 5 + i,
          paperCountFinancial: 3 + i,
          dateFrom: makeDate(-40 + i),
          dateTo: makeDate(-5 + i),

          committeeMembers: [
            { rank: "عقيد", name: `عضو لجنة ${serial}-1`, title: "رئيس", role: "رئيس اللجنة", location: "المقر" },
            { rank: "مقدم", name: `عضو لجنة ${serial}-2`, title: "عضو", role: "مقرر", location: "المقر" },
          ],
          committeeResults: ["مطابق", "معتمد"],
          offers: [
            {
              companyName: company.name,
              companyCode: company.code,
              offerType: i % 2 ? "فني" : "مالي",
              offerStatus: i % 2 ? "مقبول" : "قيد الدراسة",
              value: 125000 + serial * 60,
              insuranceValue: 4500 + serial,
              paymentMethod: i % 2 ? "نقدي" : "شيك",
              notes: `عرض ${serial}`,
            },
          ],
          conditions: [
            {
              conditionTypeCode: `COND-${serial}`,
              conditionTypeName: "تأمين ابتدائي",
              serial: `${serial}`,
              description: "يشترط تقديم التأمين الابتدائي",
              value: 2000 + serial,
              sortOrder: 1,
            },
          ],
          workItems: [
            {
              serial: `${serial}`,
              code: `WI-${serial}`,
              description: "بند أعمال",
              unit: "م2",
              quantity: 100 + i,
              unitPrice: 50 + i,
              total: (100 + i) * (50 + i),
            },
          ],
          events: [
            {
              code: `EV-${serial}`,
              description: "تحديث موقف",
              eventDate: makeDate(-7 + i),
              responsibleUnit: OFFICE_NAMES[officeKey],
              userName: employee.fullNameArabic,
              notes: "تم التسجيل",
            },
          ],
          metadata: {
            seedTag: "office-phase1",
            printed: i,
            sold: i + 1,
            purchased: i % 2 === 0,
            taskId: `TASK-${serial}`,
            officeName: OFFICE_NAMES[officeKey],
            serial,
            notes: `ملاحظات ${pageKey}`,
            archiveEntryDate: makeDate(-20 + i),
            followupDate: makeDate(-10 + i),
            extractionType: i % 2 ? "ختامي" : "جاري",
            code: `CODE-${serial}`,
            employee: employee.fullNameArabic,
            branch: `الفرع ${(i % 4) + 1}`,
            payableAmount: 25000 + serial * 50,
          },
          printData: {
            template: pageKey,
            generatedBy: employee.fullNameArabic,
          },
          createdBy: superAdmin._id,
          updatedBy: superAdmin._id,
        });
        serial += 1;
      }
    }
  }

  await OfficeRecord.insertMany(records);

  const tasks = [];
  for (const [officeKey, officeName] of Object.entries(OFFICE_NAMES)) {
    const officeUsers = officeUserMap[officeKey];
    for (let i = 1; i <= 10; i += 1) {
      tasks.push({
        taskName: `مهمة ${officeName} ${i}`,
        office: officeName,
        arrivedAt: makeDate(-14 + i),
        assignedAt: makeDate(-13 + i),
        employee: officeUsers[i % officeUsers.length]._id,
        exitDate: i % 3 === 0 ? makeDate(-1 + i) : null,
        notes: `office-phase1: متابعة ${officeName} (${i})`,
        createdBy: superAdmin._id,
      });
    }
  }
  await OfficeTask.insertMany(tasks);

  const summary = {
    projects: await Project.countDocuments({ projectCode: /^PH1-/ }),
    companies: await Company.countDocuments({ code: /^PH1-C/ }),
    officeRecords: await OfficeRecord.countDocuments({ "metadata.seedTag": "office-phase1" }),
    officeTasks: await OfficeTask.countDocuments({ notes: /office-phase1/i }),
    users: await User.countDocuments({ username: /^phase1_/ }),
  };

  // eslint-disable-next-line no-console
  console.log("Phase 1 seed complete", summary);

  await mongoose.disconnect();
  process.exit(0);
};

run().catch(async (error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to seed phase 1 office data:", error);
  await mongoose.disconnect();
  process.exit(1);
});
