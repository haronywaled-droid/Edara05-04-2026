import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import BillOfQuantities from "../models/billOfQuantitie.model.js";
import Contract from "../../contract/models/contract.model.js";
import ExtractAdvance from "../../extractAdvances/models/extractAdvance.model.js";
import MaterialTransaction from "../../materials/models/materialTransaction.model.js";

export const getBOQDashboard = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  // 1. Fetch BOQ with populated relations
  const boq = await BillOfQuantities.findById(id)
    .populate("project", "name code startDate")
    .populate("company", "companyName")
    .populate("organizationalUnit", "name parent")
    .populate({
      path: "changeLogs.changedBy",
      select: "name email",
    });

  if (!boq) {
    return next(new AppError("BOQ not found", 404));
  }

  // 2. Find linked contract (if any)
  const contract = await Contract.findOne({
    billOfQuantities: id,
    isDeleted: false,
  }).populate("attachments");

  // 3. Determine target for extracts and materials
  const targetId = contract ? contract._id : boq._id;
  const targetModel = contract ? "Contract" : "BillOfQuantities";

  // 4. Fetch extracts linked to contract or BOQ
  const extracts = await ExtractAdvance.find({
    $or: [{ contract: targetId }, { billOfQuantities: targetId }],
    isDeleted: false,
  })
    .sort({ createdAt: 1 })
    .populate("attachments");

  // 5. Fetch material transactions allocated to this target
  const materialTransactions = await MaterialTransaction.find({
    "contractAllocations.contract": targetId,
    "contractAllocations.contractModel": targetModel,
    isDeleted: false,
  });

  // 6. Aggregate material allocations
  const materialsSummary = materialTransactions.reduce(
    (acc, trans) => {
      trans.contractAllocations.forEach((alloc) => {
        if (alloc.contract.toString() === targetId.toString()) {
          acc.totalAllocatedQuantity += alloc.allocatedQuantity || 0;
          acc.totalAllocatedValue += alloc.allocatedValue || 0;
          // For detailed list
          acc.items.push({
            transactionId: trans._id,
            materialType: trans.materialType,
            quantity: alloc.allocatedQuantity,
            value: alloc.allocatedValue,
            unit: trans.unit,
            transactionDate: trans.createdAt,
          });
        }
      });
      return acc;
    },
    { totalAllocatedQuantity: 0, totalAllocatedValue: 0, items: [] }
  );

  // 7. Calculate disbursement totals from extracts
  const totalActualDisbursed = extracts.reduce(
    (sum, ext) => sum + (ext.netExtract || 0),
    0
  );
  const totalExtractValue = extracts.reduce(
    (sum, ext) => sum + (ext.extractValue || 0),
    0
  );
  const totalDeductedMaterials = extracts.reduce(
    (sum, ext) => sum + (ext.totalDeductedMaterials || 0),
    0
  );

  const contractValue = contract?.contractValue || null;
  const disbursementRate =
    contractValue && contractValue > 0
      ? ((totalActualDisbursed / contractValue) * 100).toFixed(2)
      : "0.00";

  const paidExtracts = extracts.filter((ext) => ext.status === "fulfilled");
  const lastUnpaidExtract = extracts
    .filter((ext) => ext.status !== "fulfilled")
    .pop();

  // 8. Prepare response data
  const data = {
    basicInfo: {
      _id: boq._id,
      name: boq.name,
      project: boq.project
        ? {
            _id: boq.project._id,
            name: boq.project.name,
            code: boq.project.code,
            startDate: boq.project.startDate,
          }
        : null,
      company: boq.company
        ? {
            _id: boq.company._id,
            companyName: boq.company.companyName,
          }
        : null,
      organizationalUnit: boq.organizationalUnit.map((ou) => ({
        _id: ou._id,
        name: ou.name,
        parent: ou.parent,
      })),
      mainUnit: boq.organizationalUnit?.[0] || null,
      subUnit: boq.organizationalUnit?.[1] || null,
      projectDuration: boq.projectDuration,
      area: boq.area,
      pricePerMeter: boq.pricePerMeter,
      steelPrice: boq.steelPrice,
      cementPrice: boq.cementPrice,
      completionPercentage: boq.completionPercentage,
      status: boq.status,
      committeeNumber: boq.committeeNumber,
      contractNumber: boq.contractNumber,
      mainCompletion: boq.mainCompletion,
      subCompletion: boq.subCompletion,
      isRestudy: boq.isRestudy,
      notes: boq.notes,
      internalNotes: boq.internalNotes,
      createdAt: boq.createdAt,
      updatedAt: boq.updatedAt,
      // Contract related
      isContracted: !!contract,
      contract: contract
        ? {
            _id: contract._id,
            contractValue: contract.contractValue,
            totalDisbursed: contract.totalDisbursed,
            remainingValue: contract.remainingValue,
            contractDate: contract.contractDate,
          }
        : null,
    },

    reviewStatus: {
      battallion: {
        disciplines: boq.disciplines || [],
        total: (boq.disciplines || []).reduce(
          (sum, d) => sum + (d.amount || 0),
          0
        ),
        steelPrice: boq.steelPrice,
        cementPrice: boq.cementPrice,
      },
      management: {
        disciplines: boq.managementDisciplines || [],
        total:
          boq.managementValue ||
          (boq.managementDisciplines || []).reduce(
            (sum, d) => sum + (d.amount || 0),
            0
          ),
        file: boq.attachments?.managementValueFile || null,
      },
      entity: {
        disciplines: boq.entityDisciplines || [],
        total:
          boq.consultantValue ||
          (boq.entityDisciplines || []).reduce(
            (sum, d) => sum + (d.amount || 0),
            0
          ),
        file: boq.attachments?.consultantValueFile || null,
      },
      priceApprovalLetter: boq.attachments?.priceApprovalLetter || null,
    },

    documents: {
      // BOQ attachments
      boqExcel: boq.attachments?.boqExcel || null,
      boqPdf: boq.attachments?.boqPdf || null,
      priceAnalysisPdf: boq.attachments?.priceAnalysisPdf || null,
      approvedDrawingsPdf: boq.attachments?.approvedDrawingsPdf || null,
      approvedDrawingsDwg: boq.attachments?.approvedDrawingsDwg || null,
      consultantApprovalPdf: boq.attachments?.consultantApprovalPdf || null,
      companyProfilePdf: boq.attachments?.companyProfilePdf || null,
      consultantValueFile: boq.attachments?.consultantValueFile || null,
      managementValueFile: boq.attachments?.managementValueFile || null,
      priceApprovalLetter: boq.attachments?.priceApprovalLetter || null,
      contractCopy: boq.attachments?.contractCopy || null,
      variationMemo: boq.attachments?.variationMemo || null,
      // Contract attachments (if exists)
      contractDocument: contract?.attachments?.contractDocument || null,
      securityApproval: contract?.attachments?.securityApproval || null,
      // Extract documents
      extractDocuments: extracts.map((ext) => ({
        _id: ext._id,
        paymentNumber: ext.paymentNumber,
        extractDocument: ext.attachments?.extractDocument || null,
        materialsCertificate: ext.attachments?.materialsCertificate || null,
        initialReceiptCommitteeRequest:
          ext.attachments?.initialReceiptCommitteeRequest || null,
        advanceDocument: ext.attachments?.advanceDocument || null,
        executionCertificate: ext.attachments?.executionCertificate || null,
      })),
    },

    disbursementStatus: {
      totalActualDisbursed,
      totalExtractValue,
      totalDeductedMaterials,
      disbursementRate: parseFloat(disbursementRate),
      extractCount: extracts.length,
      paidExtracts: paidExtracts.map((ext) => ({
        _id: ext._id,
        paymentNumber: ext.paymentNumber,
        extractType: ext.extractType,
        extractValue: ext.extractValue,
        netExtract: ext.netExtract,
        paymentDate: ext.paymentDate || ext.updatedAt,
        status: ext.status,
      })),
      allExtracts: extracts.map((ext) => ({
        _id: ext._id,
        paymentNumber: ext.paymentNumber,
        extractType: ext.extractType,
        extractValue: ext.extractValue,
        netExtract: ext.netExtract,
        totalDeductedMaterials: ext.totalDeductedMaterials,
        status: ext.status,
        createdAt: ext.createdAt,
        updatedAt: ext.updatedAt,
      })),
      lastUnpaidExtract: lastUnpaidExtract
        ? {
            _id: lastUnpaidExtract._id,
            paymentNumber: lastUnpaidExtract.paymentNumber,
            extractValue: lastUnpaidExtract.extractValue,
            netExtract: lastUnpaidExtract.netExtract,
          }
        : null,
    },

    materials: {
      totalAllocatedQuantity: materialsSummary.totalAllocatedQuantity,
      totalAllocatedValue: materialsSummary.totalAllocatedValue,
      items: materialsSummary.items,
      // Summary from extracts
      totalDeductedFromExtracts: totalDeductedMaterials,
      remainingMaterialValue:
        materialsSummary.totalAllocatedValue - totalDeductedMaterials,
    },

    variationOrders: contract?.variationOrders || [],

    actionsLog: (boq.changeLogs || []).map((log) => ({
      changedBy: log.changedBy
        ? { _id: log.changedBy._id, name: log.changedBy.name }
        : null,
      fromStage: log.fromStage,
      toStage: log.toStage,
      notes: log.notes,
      attachments: log.attachments,
      createdAt: log.createdAt,
    })),
  };

  res.status(200).json({
    success: true,
    data,
  });
});