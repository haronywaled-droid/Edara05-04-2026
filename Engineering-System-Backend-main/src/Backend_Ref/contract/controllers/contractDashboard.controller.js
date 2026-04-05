import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import Contract from "../models/contract.model.js";
import BillOfQuantities from "../../billOfQuantitie/models/billOfQuantitie.model.js";
import ExtractAdvance from "../../extractAdvances/models/extractAdvance.model.js";
import MaterialTransaction from "../../materials/models/materialTransaction.model.js";

export const getContractDashboard = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  // 1. Fetch contract with populated relations
  const contract = await Contract.findById(id)
    .populate("project", "name code startDate")
    .populate("company", "companyName")
    .populate("organizationalUnit", "name parent")
    .populate({
      path: "changeLogs.changedBy",
      select: "name fullNameArabic email",
    });

  if (!contract) {
    return next(new AppError("Contract not found", 404));
  }

  // 2. Fetch linked BOQ (if any)
  const boq = contract.billOfQuantities
    ? await BillOfQuantities.findById(contract.billOfQuantities)
        .populate("project", "name code startDate")
        .populate("company", "companyName")
        .populate("organizationalUnit", "name parent")
    : null;

  // 3. Determine target for extracts and materials (contract is the target)
  const targetId = contract._id;
  const targetModel = "Contract";

  // 4. Fetch extracts linked to this contract
  const extracts = await ExtractAdvance.find({
    contract: targetId,
    isDeleted: false,
  })
    .sort({ createdAt: 1 })
    .populate("attachments");

  // 5. Fetch material transactions allocated to this contract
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

  const contractValue = contract.contractValue || 0;
  const disbursementRate =
    contractValue > 0
      ? ((totalActualDisbursed / contractValue) * 100).toFixed(2)
      : "0.00";

  const paidExtracts = extracts.filter((ext) => ext.status === "fulfilled");
  const lastUnpaidExtract = extracts
    .filter((ext) => ext.status !== "fulfilled")
    .pop();

  // 8. Prepare review status from BOQ (if available) with full structure
  let reviewStatus = {
    battallion: {
      disciplines: [],
      total: 0,
      steelPrice: null,
      cementPrice: null,
    },
    management: {
      disciplines: [],
      total: 0,
      file: null,
    },
    entity: {
      disciplines: [],
      total: 0,
      file: null,
    },
    priceApprovalLetter: null,
  };

  if (boq) {
    reviewStatus = {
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
    };
  }

  // 9. Prepare basic info combining contract and BOQ data
  const basicInfo = {
    _id: contract._id,
    // Contract core fields
    contractNumber: contract.committeeNumber, // or contract.contractNumber if exists
    contractName: boq?.name || `عقد ${contract.committeeNumber}`,
    committeeNumber: contract.committeeNumber,
    contractDate: contract.contractDate,
    isContracted: true,
    status: contract.status,
    contractValue: contract.contractValue,
    totalDisbursed: contract.totalDisbursed,
    remainingValue: contract.remainingValue,
    createdAt: contract.createdAt,
    updatedAt: contract.updatedAt,
    // Project info (prioritize from BOQ, fallback to contract)
    project: boq?.project
      ? {
          _id: boq.project._id,
          name: boq.project.name,
          code: boq.project.code,
          startDate: boq.project.startDate,
        }
      : contract.project
      ? {
          _id: contract.project._id,
          name: contract.project.name,
          code: contract.project.code,
          startDate: contract.project.startDate,
        }
      : null,
    // Company info
    company: boq?.company
      ? {
          _id: boq.company._id,
          companyName: boq.company.companyName,
        }
      : contract.company
      ? {
          _id: contract.company._id,
          companyName: contract.company.companyName,
        }
      : null,
    // Organizational units
    organizationalUnit: contract.organizationalUnit.map((ou) => ({
      _id: ou._id,
      name: ou.name,
      parent: ou.parent,
    })),
    mainUnit: contract.organizationalUnit?.[0] || null,
    subUnit: contract.organizationalUnit?.[1] || null,
    // BOQ specific fields (optional)
    projectDuration: boq?.projectDuration,
    area: boq?.area,
    pricePerMeter: boq?.pricePerMeter,
    steelPrice: boq?.steelPrice,
    cementPrice: boq?.cementPrice,
    completionPercentage: boq?.completionPercentage,
    mainCompletion: boq?.mainCompletion,
    subCompletion: boq?.subCompletion,
    isRestudy: boq?.isRestudy,
    notes: boq?.notes,
    internalNotes: boq?.internalNotes,
    // Reference to BOQ
    billOfQuantities: boq
      ? {
          _id: boq._id,
          name: boq.name,
        }
      : null,
  };

  // 10. Documents: combine contract attachments, BOQ attachments, and extract docs
  const documents = {
    // Contract attachments
    contractDocument: contract.attachments?.contractDocument || null,
    securityApproval: contract.attachments?.securityApproval || null,
    boqReference: contract.attachments?.boqReference || null,
    consultantPdf: contract.attachments?.consultantPdf || null,
    // BOQ attachments
    boqExcel: boq?.attachments?.boqExcel || null,
    boqPdf: boq?.attachments?.boqPdf || null,
    priceAnalysisPdf: boq?.attachments?.priceAnalysisPdf || null,
    approvedDrawingsPdf: boq?.attachments?.approvedDrawingsPdf || null,
    approvedDrawingsDwg: boq?.attachments?.approvedDrawingsDwg || null,
    consultantApprovalPdf: boq?.attachments?.consultantApprovalPdf || null,
    companyProfilePdf: boq?.attachments?.companyProfilePdf || null,
    consultantValueFile: boq?.attachments?.consultantValueFile || null,
    managementValueFile: boq?.attachments?.managementValueFile || null,
    priceApprovalLetter: boq?.attachments?.priceApprovalLetter || null,
    contractCopy: boq?.attachments?.contractCopy || null,
    variationMemo: boq?.attachments?.variationMemo || null,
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
    memoApprovalDocuments: (contract.variationOrders || [])
      .filter((memo) => memo.approval_file)
      .map((memo) => ({
        _id: memo._id,
        memoNumber: memo.memoNumber,
        type: memo.type,
        approvalDate: memo.approval_date,
        approvalFile: memo.approval_file,
      })),
  };

  // 11. Disbursement status (same structure as BOQ)
  const disbursementStatus = {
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
  };

  // 12. Materials summary
  const materials = {
    totalAllocatedQuantity: materialsSummary.totalAllocatedQuantity,
    totalAllocatedValue: materialsSummary.totalAllocatedValue,
    items: materialsSummary.items,
    totalDeductedFromExtracts: totalDeductedMaterials,
    remainingMaterialValue:
      materialsSummary.totalAllocatedValue - totalDeductedMaterials,
  };

  // 13. Variation orders from contract
  const variationOrders = contract.variationOrders || [];

  // 14. Actions log from contract changeLogs
  const actionsLog = (contract.changeLogs || []).map((log) => ({
    changedBy: log.changedBy
      ? {
          _id: log.changedBy._id,
          name: log.changedBy.name,
          fullNameArabic: log.changedBy.fullNameArabic,
        }
      : null,
    fromStage: log.fromStage || null,
    toStage: log.toStage || null,
    notes: log.notes,
    attachments: log.attachments || {},
    _id: log._id,
    createdAt: log.createdAt,
  }));

  // 15. Assemble final response
  const data = {
    basicInfo,
    reviewStatus,
    documents,
    disbursementStatus,
    materials,
    variationOrders,
    actionsLog,
  };

  res.status(200).json({
    success: true,
    data,
  });
});
