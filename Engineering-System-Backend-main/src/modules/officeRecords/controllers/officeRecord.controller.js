import { z } from "zod";
import OfficeRecord from "../models/officeRecord.model.js";
import { getOfficeRecordsPaginated } from "../services/officeRecord.service.js";
import { PAGE_KEYS } from "../constants/officeRecords.constants.js";

const optionalDate = z
  .union([z.string(), z.date()])
  .optional()
  .transform((value) => {
    if (!value) return undefined;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  });

const optionalNumber = z.coerce.number().optional();
const optionalNonNegativeNumber = z.coerce.number().min(0).optional();

const officeRecordPayloadSchema = z.object({
  officeKey: z.string().min(1),
  pageKey: z.enum(PAGE_KEYS),
  subtype: z.string().optional(),
  moduleKey: z.string().optional(),
  tabKey: z.string().optional(),
  title: z.string().optional(),
  status: z.string().optional(),

  projectId: z.string().optional(),
  projectCode: z.string().optional(),
  projectName: z.string().optional(),
  projectType: z.string().optional(),
  projectTypeCode: z.string().optional(),
  projectCost: optionalNonNegativeNumber,
  financialYear: z.string().optional(),
  branchCode: z.string().optional(),
  branchName: z.string().optional(),
  ownerName: z.string().optional(),

  officeDate: optionalDate,
  dueDate: optionalDate,
  printDate: optionalDate,
  issueDate: optionalDate,
  cartArrivalDate: optionalDate,
  actualStartDate: optionalDate,
  actualEndDate: optionalDate,
  openingDate: optionalDate,
  publicationDate: optionalDate,

  amount: optionalNonNegativeNumber,
  disbursedAmount: optionalNonNegativeNumber,
  previousBalance: optionalNonNegativeNumber,
  currentBalance: optionalNonNegativeNumber,
  contractValue: optionalNonNegativeNumber,
  estimatedValue: optionalNonNegativeNumber,

  companyId: z.string().optional(),
  companyName: z.string().optional(),
  companyAddress: z.string().optional(),
  companyManagerName: z.string().optional(),

  paymentMethod: z.string().optional(),
  reportMonth: z.string().optional(),
  reportYear: z.coerce.number().min(1900).optional(),
  reportTitle: z.string().optional(),

  beneficiary: z.string().optional(),
  employeeCode: z.string().optional(),
  employeeName: z.string().optional(),

  contractingMethod: z.string().optional(),
  publicationMethod: z.string().optional(),
  treasuryCode: z.string().optional(),
  branchMemoNumber: optionalNonNegativeNumber,
  premiumRate: optionalNonNegativeNumber,
  mainProject: z.string().optional(),
  mainProjectCode: z.string().optional(),
  budgetCode: z.string().optional(),
  itemCode: z.string().optional(),
  disbursementCode: z.string().optional(),
  deductionItemCode: z.string().optional(),

  supplyOrderNo: z.string().optional(),
  settlementEntryDate: optionalDate,
  settlementExitDate: optionalDate,
  responsibleEmployeeName: z.string().optional(),

  taxRegistrationNo: z.string().optional(),
  taxFileNo: z.string().optional(),
  taxAmount: optionalNonNegativeNumber,
  taxRate: z.coerce.number().min(0).max(100).optional(),
  contractOrderNo: z.string().optional(),
  contractDate: optionalDate,
  advancePaymentRate: z.coerce.number().min(0).max(100).optional(),
  advancePaymentValue: optionalNonNegativeNumber,

  guaranteeType: z.string().optional(),
  guaranteeNumber: z.string().optional(),
  guaranteeIssueDate: optionalDate,
  guaranteeRenewalDate: optionalDate,
  guaranteeCreationDate: optionalDate,
  guaranteeRenewalFrom: optionalDate,
  guaranteeRenewalTo: optionalDate,
  guaranteeCount: optionalNonNegativeNumber,
  guaranteeAuthority: z.string().optional(),

  extractionNumber: z.string().optional(),
  extractionType: z.string().optional(),
  archiveEntryDate: optionalDate,
  followupDate: optionalDate,
  payableAmount: optionalNonNegativeNumber,
  exitDate: optionalDate,

  committeeType: z.string().optional(),
  committeeDayName: z.string().optional(),
  committeeStatement: z.string().optional(),
  securityApprovalNo: z.string().optional(),
  paperCountTechnical: optionalNonNegativeNumber,
  paperCountFinancial: optionalNonNegativeNumber,

  dateFrom: optionalDate,
  dateTo: optionalDate,

  committeeMembers: z.array(z.any()).optional(),
  committeeResults: z.array(z.string()).optional(),
  offers: z.array(z.any()).optional(),
  conditions: z.array(z.any()).optional(),
  workItems: z.array(z.any()).optional(),
  events: z.array(z.any()).optional(),

  metadata: z.record(z.any()).optional(),
  printData: z.record(z.any()).optional(),

  filters: z.any().optional(),
  field: z.string().optional(),
  value: z.any().optional(),
  min: optionalNumber,
  max: optionalNumber,
});

const parsePayload = (body) => officeRecordPayloadSchema.parse(body);

export const listOfficeRecords = async (req, res) => {
  const records = await getOfficeRecordsPaginated(req.query);
  res.json({
    success: true,
    data: records.docs,
    total: records.totalDocs,
    page: records.page,
    pages: records.totalPages,
  });
};

export const getOfficeRecordById = async (req, res) => {
  const record = await OfficeRecord.findOne({ _id: req.params.id, isDeleted: false })
    .populate("projectId", "projectCode projectName projectType financialYear")
    .populate("companyId", "code name");

  if (!record) {
    return res.status(404).json({ success: false, message: "Office record not found" });
  }

  res.json({ success: true, data: record });
};

export const createOfficeRecord = async (req, res) => {
  const payload = parsePayload(req.body);
  const created = await OfficeRecord.create({
    ...payload,
    createdBy: req.user?._id,
    updatedBy: req.user?._id,
  });
  res.status(201).json({ success: true, data: created });
};

export const updateOfficeRecord = async (req, res) => {
  const payload = parsePayload(req.body);
  const updated = await OfficeRecord.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { ...payload, updatedBy: req.user?._id },
    { new: true, runValidators: true }
  );

  if (!updated) {
    return res.status(404).json({ success: false, message: "Office record not found" });
  }
  res.json({ success: true, data: updated });
};

export const deleteOfficeRecord = async (req, res) => {
  const deleted = await OfficeRecord.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { isDeleted: true, updatedBy: req.user?._id },
    { new: true }
  );

  if (!deleted) {
    return res.status(404).json({ success: false, message: "Office record not found" });
  }
  res.json({ success: true, data: deleted });
};

export const upsertByPageProject = async (req, res) => {
  const payload = parsePayload(req.body);
  const { officeKey, pageKey, projectCode } = payload;
  const updated = await OfficeRecord.findOneAndUpdate(
    { officeKey, pageKey, projectCode, isDeleted: false },
    { ...payload, updatedBy: req.user?._id, createdBy: req.user?._id },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ success: true, data: updated });
};
