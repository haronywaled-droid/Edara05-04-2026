import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import OfficeRecord from "../src/modules/officeRecords/models/officeRecord.model.js";
import OfficeTask from "../src/modules/officeTasks/models/officeTask.model.js";
import User from "../src/modules/User/models/user.model.js";
import { getOfficeRecordsPaginated, buildOfficeRecordFilter } from "../src/modules/officeRecords/services/officeRecord.service.js";

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const run = async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "phase1_verify" });

  const user = await User.create({
    fullNameArabic: "موظف اختبار",
    fullNameEnglish: "Test Employee",
    specialization: "CIVILIAN",
    username: "phase1_tester",
    password: "Password123",
    role: "مكتب",
    organizationalUnit: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
  });

  const created = await OfficeRecord.create({
    officeKey: "nashr",
    pageKey: "Tahsilat",
    projectCode: "PH1-PRJ-001",
    projectName: "مشروع اختبار",
    projectType: "أعمال صيانة",
    projectTypeCode: "PT-1",
    branchCode: "B1",
    branchName: "فرع الاختبار",
    status: "active",
    companyName: "شركة الاختبار",
    amount: 1000,
    supplyOrderNo: "SO-100",
    guaranteeNumber: "GL-100",
    taxRegistrationNo: "TAX-100",
    committeeType: "لجنة فنية",
    committeeStatement: "بيان لجنة",
    reportYear: 2026,
    reportMonth: "فبراير",
    officeDate: new Date("2026-02-15"),
    metadata: { notes: "ملاحظة اختبارية", employeeName: "موظف اختبار" },
    createdBy: user._id,
  });

  assert(created._id, "OfficeRecord creation failed");

  const updated = await OfficeRecord.findByIdAndUpdate(
    created._id,
    {
      status: "closed",
      taxFileNo: "TF-22",
      taxAmount: 140,
      guaranteeIssueDate: new Date("2026-02-01"),
      guaranteeRenewalDate: new Date("2026-05-01"),
    },
    { new: true, runValidators: true }
  );
  assert(updated.status === "closed", "OfficeRecord update failed");
  assert(updated.taxAmount === 140, "New numeric field validation failed");

  const pageResult = await getOfficeRecordsPaginated({
    officeKey: "nashr",
    pageKey: "Tahsilat",
    search: "PH1-PRJ-001",
    page: 1,
    limit: 10,
  });
  assert(pageResult.totalDocs === 1, "OfficeRecord search/filter failed");

  const exactFieldResult = await getOfficeRecordsPaginated({
    officeKey: "nashr",
    pageKey: "Tahsilat",
    field: "supplyOrderNo",
    value: "SO-100",
  });
  assert(exactFieldResult.totalDocs === 1, "Field filter failed");

  const complexFilter = buildOfficeRecordFilter({
    filters: JSON.stringify({
      reportYear: 2026,
      officeDate: { from: "2026-02-01", to: "2026-02-28" },
      committeeStatement: "بيان",
      "metadata.notes": "اختبارية",
    }),
  });
  const complexDocs = await OfficeRecord.find(complexFilter);
  assert(complexDocs.length === 1, "JSON filters parsing failed");

  const task = await OfficeTask.create({
    taskName: "مهمة اختبار",
    office: "مكتب النشر",
    notes: "تفاصيل",
    createdBy: user._id,
  });

  task.employee = user._id;
  task.assignedAt = new Date();
  await task.save();

  const taskFetch = await OfficeTask.findById(task._id).populate("employee");
  assert(taskFetch.employee._id.toString() === user._id.toString(), "Task assignment failed");

  await OfficeRecord.findByIdAndUpdate(created._id, { isDeleted: true });
  const remaining = await OfficeRecord.find({ isDeleted: false });
  assert(remaining.length === 0, "Soft delete verification failed");

  // eslint-disable-next-line no-console
  console.log("Phase 1 verification passed: CRUD + extended filters + task assignment.");

  await mongoose.disconnect();
  await mongod.stop();
};

run().catch(async (error) => {
  // eslint-disable-next-line no-console
  console.error("Phase 1 verification failed:", error.message);
  await mongoose.disconnect();
  process.exit(1);
});
