import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";
import { OFFICE_KEYS, PAGE_KEYS } from "../constants/officeRecords.constants.js";

const committeeMemberSchema = new mongoose.Schema(
  {
    rank: { type: String, trim: true },
    name: { type: String, trim: true },
    title: { type: String, trim: true },
    role: { type: String, trim: true },
    location: { type: String, trim: true },
  },
  { _id: false }
);

const offerSchema = new mongoose.Schema(
  {
    companyName: { type: String, trim: true },
    companyCode: { type: String, trim: true },
    offerType: { type: String, trim: true },
    offerStatus: { type: String, trim: true },
    value: { type: Number, min: 0, default: 0 },
    insuranceValue: { type: Number, min: 0, default: 0 },
    paymentMethod: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false }
);

const conditionSchema = new mongoose.Schema(
  {
    conditionTypeCode: { type: String, trim: true },
    conditionTypeName: { type: String, trim: true },
    serial: { type: String, trim: true },
    description: { type: String, trim: true },
    value: { type: Number, min: 0, default: 0 },
    sortOrder: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const workItemSchema = new mongoose.Schema(
  {
    serial: { type: String, trim: true },
    code: { type: String, trim: true },
    description: { type: String, trim: true },
    unit: { type: String, trim: true },
    quantity: { type: Number, min: 0, default: 0 },
    unitPrice: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true },
    description: { type: String, trim: true },
    eventDate: Date,
    responsibleUnit: { type: String, trim: true },
    userName: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false }
);

const officeRecordSchema = new mongoose.Schema(
  {
    officeKey: { type: String, enum: OFFICE_KEYS, required: true, index: true },
    pageKey: { type: String, enum: PAGE_KEYS, required: true, index: true },
    subtype: { type: String, trim: true, index: true },
    moduleKey: { type: String, trim: true, index: true },
    tabKey: { type: String, trim: true, index: true },
    title: { type: String, trim: true },
    status: { type: String, trim: true, index: true },

    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", index: true },
    projectCode: { type: String, trim: true, index: true },
    projectName: { type: String, trim: true, index: true },
    projectType: { type: String, trim: true },
    projectTypeCode: { type: String, trim: true, index: true },
    projectCost: { type: Number, min: 0, default: 0 },
    financialYear: { type: String, trim: true, index: true },
    branchCode: { type: String, trim: true, index: true },
    branchName: { type: String, trim: true, index: true },
    ownerName: { type: String, trim: true },

    officeDate: Date,
    dueDate: Date,
    printDate: Date,
    issueDate: Date,
    cartArrivalDate: Date,
    actualStartDate: Date,
    actualEndDate: Date,
    openingDate: Date,
    publicationDate: Date,

    amount: { type: Number, min: 0, default: 0 },
    disbursedAmount: { type: Number, min: 0, default: 0 },
    previousBalance: { type: Number, min: 0, default: 0 },
    currentBalance: { type: Number, min: 0, default: 0 },
    contractValue: { type: Number, min: 0, default: 0 },
    estimatedValue: { type: Number, min: 0, default: 0 },

    companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", index: true },
    companyName: { type: String, trim: true, index: true },
    companyAddress: { type: String, trim: true },
    companyManagerName: { type: String, trim: true },

    paymentMethod: { type: String, trim: true },
    reportMonth: { type: String, trim: true, index: true },
    reportYear: { type: Number, min: 1900, index: true },
    reportTitle: { type: String, trim: true },

    beneficiary: { type: String, trim: true, index: true },
    employeeCode: { type: String, trim: true, index: true },
    employeeName: { type: String, trim: true, index: true },

    contractingMethod: { type: String, trim: true },
    publicationMethod: { type: String, trim: true },
    treasuryCode: { type: String, trim: true, index: true },
    branchMemoNumber: { type: Number, min: 0 },
    premiumRate: { type: Number, min: 0 },
    mainProject: { type: String, trim: true },
    mainProjectCode: { type: String, trim: true, index: true },
    budgetCode: { type: String, trim: true, index: true },
    itemCode: { type: String, trim: true, index: true },
    disbursementCode: { type: String, trim: true, index: true },
    deductionItemCode: { type: String, trim: true, index: true },

    supplyOrderNo: { type: String, trim: true, index: true },
    settlementEntryDate: Date,
    settlementExitDate: Date,
    responsibleEmployeeName: { type: String, trim: true },

    taxRegistrationNo: { type: String, trim: true, index: true },
    taxFileNo: { type: String, trim: true, index: true },
    taxAmount: { type: Number, min: 0, default: 0 },
    taxRate: { type: Number, min: 0, max: 100 },
    contractOrderNo: { type: String, trim: true },
    contractDate: Date,
    advancePaymentRate: { type: Number, min: 0, max: 100 },
    advancePaymentValue: { type: Number, min: 0, default: 0 },

    guaranteeType: { type: String, trim: true },
    guaranteeNumber: { type: String, trim: true, index: true },
    guaranteeIssueDate: Date,
    guaranteeRenewalDate: Date,
    guaranteeCreationDate: Date,
    guaranteeRenewalFrom: Date,
    guaranteeRenewalTo: Date,
    guaranteeCount: { type: Number, min: 0, default: 0 },
    guaranteeAuthority: { type: String, trim: true },

    extractionNumber: { type: String, trim: true, index: true },
    extractionType: { type: String, trim: true },
    archiveEntryDate: Date,
    followupDate: Date,
    payableAmount: { type: Number, min: 0, default: 0 },
    exitDate: Date,

    committeeType: { type: String, trim: true },
    committeeDayName: { type: String, trim: true },
    committeeStatement: { type: String, trim: true },
    securityApprovalNo: { type: String, trim: true },
    paperCountTechnical: { type: Number, min: 0, default: 0 },
    paperCountFinancial: { type: Number, min: 0, default: 0 },

    dateFrom: Date,
    dateTo: Date,

    committeeMembers: { type: [committeeMemberSchema], default: [] },
    committeeResults: { type: [String], default: [] },
    offers: { type: [offerSchema], default: [] },
    conditions: { type: [conditionSchema], default: [] },
    workItems: { type: [workItemSchema], default: [] },
    events: { type: [eventSchema], default: [] },

    searchableText: { type: String, trim: true, default: "", index: true },
    metadata: { type: Object, default: {} },
    printData: { type: Object, default: {} },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

officeRecordSchema.index({ officeKey: 1, pageKey: 1, createdAt: -1 });
officeRecordSchema.index({ officeKey: 1, moduleKey: 1, tabKey: 1, createdAt: -1 });
officeRecordSchema.index({ officeKey: 1, projectCode: 1, pageKey: 1 });
officeRecordSchema.index({ pageKey: 1, status: 1, officeDate: -1 });
officeRecordSchema.index({ companyName: 1, guaranteeNumber: 1, extractionNumber: 1 });
officeRecordSchema.index({ officeKey: 1, pageKey: 1, financialYear: 1, projectCode: 1 });
officeRecordSchema.index({ officeKey: 1, pageKey: 1, companyName: 1, officeDate: -1 });
officeRecordSchema.index({ reportYear: 1, reportMonth: 1, officeKey: 1, pageKey: 1 });
officeRecordSchema.index({ supplyOrderNo: 1, settlementEntryDate: -1, settlementExitDate: -1 });
officeRecordSchema.index({ guaranteeIssueDate: -1, guaranteeRenewalDate: -1, guaranteeNumber: 1 });
officeRecordSchema.index({ taxRegistrationNo: 1, taxFileNo: 1, contractOrderNo: 1 });
officeRecordSchema.index({ committeeType: 1, committeeDayName: 1, securityApprovalNo: 1 });
officeRecordSchema.index({
  title: "text",
  projectCode: "text",
  projectName: "text",
  branchName: "text",
  companyName: "text",
  searchableText: "text",
});

officeRecordSchema.pre("save", function preSave(next) {
  this.searchableText = [
    this.title,
    this.projectCode,
    this.projectName,
    this.branchCode,
    this.branchName,
    this.companyName,
    this.guaranteeNumber,
    this.extractionNumber,
    this.taxRegistrationNo,
    this.supplyOrderNo,
    this.contractOrderNo,
    this.employeeName,
    this.employeeCode,
    this.beneficiary,
    this.committeeStatement,
    this.reportTitle,
    this.metadata?.employeeName,
    this.metadata?.notes,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
  next();
});

officeRecordSchema.plugin(mongoosePaginate);

export default mongoose.model("OfficeRecord", officeRecordSchema);
