import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const officeTaskSchema = new mongoose.Schema(
  {
    taskName: { type: String, required: true },
    office: {
      type: String,
      enum: [
        "مكتب الصيانة",
        "مكتب العقود",
        "مكتب الحسابات",
        "مكتب المشتريات",
        "مكتب التوريدات",
        "مكتب الميزانية",
        "مكتب النشر",
      ],
      required: true,
    },
    arrivedAt: { type: Date, default: Date.now },
    assignedAt: { type: Date, default: null },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    projectCode: { type: String, trim: true, default: null, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null, index: true },
    companyName: { type: String, trim: true, default: null, index: true },
    moduleKey: { type: String, trim: true, default: null, index: true },
    pageKey: { type: String, trim: true, default: null, index: true },
    status: {
      type: String,
      enum: ["pending", "in_progress", "done", "cancelled"],
      default: "pending",
      index: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      index: true,
    },
    exitDate: { type: Date, default: null },
    notes: { type: String, default: "" },
    searchableText: { type: String, trim: true, default: "" },
    isDeleted: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

officeTaskSchema.plugin(mongoosePaginate);
officeTaskSchema.index({ office: 1, createdAt: -1 });
officeTaskSchema.index({ office: 1, employee: 1, exitDate: 1 });
officeTaskSchema.index({ office: 1, moduleKey: 1, pageKey: 1, createdAt: -1 });
officeTaskSchema.index({ taskName: "text", notes: "text", searchableText: "text", projectCode: "text", companyName: "text" });

officeTaskSchema.pre("save", function preSave(next) {
  this.searchableText = [
    this.taskName,
    this.notes,
    this.office,
    this.moduleKey,
    this.pageKey,
    this.projectCode,
    this.companyName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  next();
});

export default mongoose.model("OfficeTask", officeTaskSchema);
