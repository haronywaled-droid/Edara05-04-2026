import mongoose from "mongoose";
import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import companyModel from "../models/company.model.js";
import contractModel from "../../contract/models/contract.model.js";
import extractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";
import billOfQuantitieModel from "../../billOfQuantitie/models/billOfQuantitie.model.js";
import projectModel from "../../project/models/Project.model.js";
import procurementModel from "../../procurements/models/procurement.model.js";
import MaterialTransaction from "../../materials/models/materialTransaction.model.js";

// ======================== Helper Functions ========================

/**
 * Get the latest extract for a contract, optionally filtered by status.
 * Returns null if none found.
 */
const getLatestExtract = (extracts, contractId, statusFilter = null) => {
  const contractExtracts = extracts.filter(
    e => e.contract?._id?.toString() === contractId.toString()
  );
  if (contractExtracts.length === 0) return null;

  const filtered = statusFilter
    ? contractExtracts.filter(e => e.status === statusFilter)
    : contractExtracts;

  if (filtered.length === 0) return null;
  return filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
};

/**
 * Calculate BOQ total value from its disciplines.
 */
const getBoqTotalValue = (boq) => {
  return (boq.disciplines || []).reduce((sum, d) => sum + (d.amount || 0), 0);
};

/**
 * Get all material transactions of type "تسكين علي العقود" and sum allocated values per contract.
 */
const getMaterialsAllocatedPerContract = async (contractIds) => {
  if (contractIds.length === 0) return new Map();

  const allocations = await MaterialTransaction.find({
    transactionType: "تسكين علي العقود",
    isDeleted: false,
    "contractAllocations.contract": { $in: contractIds },
  }).lean();

  const map = new Map();
  allocations.forEach(trans => {
    (trans.contractAllocations || []).forEach(alloc => {
      const contractId = alloc.contract.toString();
      map.set(contractId, (map.get(contractId) || 0) + (alloc.allocatedValue || 0));
    });
  });
  return map;
};

// ======================== Main Controller ========================

export const getCompanyDashboard = catchAsync(async (req, res, next) => {
  const companyId = req.params.id;

  if (!mongoose.Types.ObjectId.isValid(companyId)) {
    return next(new AppError("معرف الشركة غير صحيح", 400));
  }

  // 1. Basic company info
  const company = await companyModel.findOne({ _id: companyId, deleted: false }).lean();
  if (!company) {
    return next(new AppError("الشركة غير موجودة", 404));
  }

  // 2. Fetch all related data (contracts, BOQs, extracts, procurements, material transactions)
  const [contracts, boqs, extracts, procurements, materialTransactions] = await Promise.all([
    contractModel
      .find({ company: companyId, isDeleted: false })
      .populate({ path: "project", select: "name code organizationalUnit" })
      .populate("billOfQuantities", "name disciplines consultantValue subCompletion contractNumber")
      .lean(),
    billOfQuantitieModel
      .find({ company: companyId, isDeleted: false })
      .populate("project", "name code organizationalUnit contractNumber")
      .lean(),
    extractAdvanceModel
      .find({ company: companyId, isDeleted: false })
      .populate({ path: "contract", select: "contractNumber project billOfQuantities" })
      .lean(),
    procurementModel
      .find({ company: companyId, isDeleted: false })
      .populate("project", "name code organizationalUnit")
      .lean(),
    MaterialTransaction.find({
      company: companyId,
      transactionType: "تسكين علي الشركات",
      isDeleted: false,
    }).lean(),
  ]);

  // 3. Collect unique project IDs
  const projectIds = new Set();
  contracts.forEach(c => c.project && projectIds.add(c.project._id.toString()));
  boqs.forEach(b => b.project && projectIds.add(b.project._id.toString()));
  procurements.forEach(p => p.project && projectIds.add(p.project._id.toString()));

  // 4. Fetch project details
  const projects = await projectModel
    .find({ _id: { $in: [...projectIds] }, isDeleted: false })
    .populate("organizationalUnit", "name")
    .lean();

  // 5. Materials summary (from materialTransactions "تسكين علي الشركات" and extracts deductions)
  const materialsMap = new Map(); // key: materialType
  materialTransactions.forEach(trans => {
    const key = trans.materialType || "غير محدد";
    if (!materialsMap.has(key)) {
      materialsMap.set(key, { name: key, totalSupply: 0, deducted: 0 });
    }
    materialsMap.get(key).totalSupply += trans.value || 0;
  });
  extracts.forEach(ext => {
    (ext.materials || []).forEach(mat => {
      const key = mat.materialName || "غير محدد";
      if (!materialsMap.has(key)) {
        materialsMap.set(key, { name: key, totalSupply: 0, deducted: 0 });
      }
      materialsMap.get(key).deducted += mat.totalDeduction || 0;
    });
  });
  const materialsItems = Array.from(materialsMap.values()).map(m => ({
    ...m,
    remaining: m.totalSupply - m.deducted,
  }));
  const materialsTotals = {
    totalSupply: materialsItems.reduce((sum, m) => sum + m.totalSupply, 0),
    totalDeducted: materialsItems.reduce((sum, m) => sum + m.deducted, 0),
    totalRemaining: materialsItems.reduce((sum, m) => sum + m.remaining, 0),
  };

  // 6. Compute global statistics
  const contractsCount = contracts.length;
  const boqsCount = boqs.length;
  const extractsCount = extracts.length;

  // Total contract value
  const totalContractValue = contracts.reduce((sum, c) => sum + (c.contractValue || 0), 0);

  // Total BOQ value (sum of disciplines)
  const totalBoqsValue = boqs.reduce((sum, b) => sum + getBoqTotalValue(b), 0);

  // Under contract value = BOQs without consultantValue
  const underContractValue = boqs
    .filter(b => !b.consultantValue)
    .reduce((sum, b) => sum + getBoqTotalValue(b), 0);

  // Total work value = contracts + all BOQs
  const totalWorkValue = totalContractValue + totalBoqsValue;

  // Actual disbursed: sum of last done extract's netExtract per contract
  let totalActualDisbursed = 0;
  contracts.forEach(c => {
    const lastDone = getLatestExtract(extracts, c._id, "SENT");
    if (lastDone) {
      totalActualDisbursed += lastDone.netExtract || 0;
    }
  });

  // Extracts not done (status != SENT)
  const notDoneExtracts = extracts.filter(e => e.status !== "SENT");
  const notDoneExtractsCount = notDoneExtracts.length;
  const totalNotDoneExtractValue = notDoneExtracts.reduce((sum, e) => sum + (e.extractValue || 0), 0);

  // 7. Projects summary
  const projectsSummary = projects.map(proj => {
    const projId = proj._id.toString();

    // Related BOQs
    const projBoqs = boqs.filter(b => b.project?._id?.toString() === projId);
    const projBoqsWithoutConsultant = projBoqs.filter(b => !b.consultantValue);
    const projBoqsWithConsultant = projBoqs.filter(b => b.consultantValue);

    // Related contracts
    const projContracts = contracts.filter(c => c.project?._id?.toString() === projId);
    const projContractIds = projContracts.map(c => c._id.toString());

    // BOQ values
    const boqsUnderReviewCount = projBoqsWithoutConsultant.length;
    const boqsUnderReviewValue = projBoqsWithoutConsultant.reduce((sum, b) => sum + getBoqTotalValue(b), 0);

    // Contracted value = consultant values of BOQs + contract values
    const consultantValueSum = projBoqsWithConsultant.reduce((sum, b) => sum + (b.consultantValue || 0), 0);
    const contractValueSum = projContracts.reduce((sum, c) => sum + (c.contractValue || 0), 0);
    const contractedValue = consultantValueSum + contractValueSum;

    // Under contract value for project = BOQ values without consultant
    const underContractValueForProj = boqsUnderReviewValue;

    // Total contract value (only contracts)
    const totalContractValueForProj = contractValueSum;

    // Total work value = all BOQs + all contracts
    const allBoqsValue = projBoqs.reduce((sum, b) => sum + getBoqTotalValue(b), 0);
    const totalWorkValueForProj = totalContractValueForProj + allBoqsValue;

    // Actual disbursed per project: sum of last done extract's netExtract for each contract
    let actualDisbursedForProj = 0;
    projContracts.forEach(c => {
      const lastDone = getLatestExtract(extracts, c._id, "SENT");
      if (lastDone) actualDisbursedForProj += lastDone.netExtract || 0;
    });

    // Total extract value (not done) per project: sum of last not done extract's extractValue for each contract
    let totalExtractValueForProj = 0;
    projContracts.forEach(c => {
      const notDoneExtractsForContract = extracts.filter(
        e => e.contract?._id?.toString() === c._id.toString() && e.status !== "SENT"
      );
      if (notDoneExtractsForContract.length > 0) {
        const latest = notDoneExtractsForContract.sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        )[0];
        totalExtractValueForProj += latest.extractValue || 0;
      }
    });

    // Executing unit
    const executingUnit = proj.organizationalUnit?.[0]?.name || "---";

    // Materials allocated and deducted for this project (to compute totalUndeductedMaterials)
    // Will be filled later
    const totalUndeductedMaterials = 0;

    return {
      projectId: proj._id,
      projectName: proj.name,
      projectCode: proj.code,
      executingUnit,
      boqsUnderReviewCount,
      boqsUnderReviewValue,
      contractsCount: projContracts.length,
      contractValue: contractedValue,               // تعاقد
      underContractValue: underContractValueForProj, // تحت التعاقد
      totalContractValue: totalContractValueForProj, // اجمالي التعاقد
      totalWorkValue: totalWorkValueForProj,        // جملة الأعمال
      actualDisbursed: actualDisbursedForProj,      // المنصرف الفعلي
      totalUndeductedMaterials,                      // اجمالي الخامات الغير مخصمة (سيتم حسابه لاحقاً)
      totalExtractValue: totalExtractValueForProj,   // اجمالي استمارات الصرف
    };
  });

  // 8. Contracts breakdown (unified: contracts + BOQs + procurements)
  // First, get materials allocated per contract from "تسكين علي العقود"
  const contractIds = contracts.map(c => c._id);
  const materialsAllocatedMap = await getMaterialsAllocatedPerContract(contractIds);

  const finalBreakdown = [];

  // Process contracts
  contracts.forEach(c => {
    const contractId = c._id.toString();
    const lastExtract = getLatestExtract(extracts, contractId);
    const lastDoneExtract = getLatestExtract(extracts, contractId, "SENT");

    const materialsAllocated = materialsAllocatedMap.get(contractId) || 0;
    const materialsDeducted = extracts
      .filter(e => e.contract?._id?.toString() === contractId)
      .reduce((sum, e) => sum + (e.totalDeductedMaterials || 0), 0);

    const linkedBoq = c.billOfQuantities;
    const boqValue = linkedBoq ? getBoqTotalValue(linkedBoq) : 0;

    finalBreakdown.push({
      id: c._id, // معرف فريد للعقد
      type: "contract",
      projectName: c.project?.name || "---",
      committeeNumber: c.committeeNumber || "---",
      contractNumber: c.contractNumber || linkedBoq?.contractNumber || "---",
      name: linkedBoq ? linkedBoq.name : c.contractNumber || "---",
      boqValue,
      contractValue: c.contractValue || 0,
      totalDisbursed: lastDoneExtract ? lastDoneExtract.netExtract || 0 : 0,
      actualDisbursed: lastDoneExtract ? lastDoneExtract.netExtract || 0 : 0,
      extractValue: lastExtract ? lastExtract.extractValue || 0 : 0,
      extractComplete: lastExtract && lastExtract.status === "SENT" ? "نعم" : "لا",
      materialsAllocated,
      materialsDeducted,
      boqComplete: linkedBoq ? (linkedBoq.subCompletion ? "نعم" : "لا") : "لا",
      subUnit : c.subUnit,
    });
  });

  // Process BOQs (only those not linked to a contract)
  boqs.forEach(b => {
    const alreadyInContracts = contracts.some(c => c.billOfQuantities?._id?.toString() === b._id.toString());
    if (alreadyInContracts) return;

    finalBreakdown.push({
      id: b._id, // معرف فريد للمقايسة
      type: "boq",
      projectName: b.project?.name || "---",
      committeeNumber: b.committeeNumber || "---",
      contractNumber: b.contractNumber || "---",
      name: b.name || "---",
      boqValue: getBoqTotalValue(b),
      contractValue: b.consultantValue || 0,
      totalDisbursed: 0,
      actualDisbursed: 0,
      extractValue: 0,
      extractComplete: "لا",
      materialsAllocated: 0,
      materialsDeducted: 0,
      boqComplete: b.subCompletion ? "نعم" : "لا",
      subUnit : b.subUnit,
    });
  });

  // Process procurements
  procurements.forEach(p => {
    finalBreakdown.push({
      id: p._id, // معرف فريد لأمر التوريد
      type: "procurement",
      projectName: p.project?.name || "---",
      committeeNumber: "---",
      contractNumber: "---",
      name: p.name || "---",
      boqValue: p.value || 0,
      contractValue: p.value || 0,
      totalDisbursed: 0,
      actualDisbursed: 0,
      extractValue: 0,
      extractComplete: "لا",
      materialsAllocated: 0,
      materialsDeducted: 0,
      boqComplete: "لا",
      subUnit : p.subUnit,
    });
  });

  // 9. Now compute totalUndeductedMaterials per project
  const contractToProjectMap = new Map();
  contracts.forEach(c => {
    if (c.project) {
      contractToProjectMap.set(c._id.toString(), c.project._id.toString());
    }
  });

  const projectUndeductedMap = new Map();
  contracts.forEach(c => {
    const projectId = contractToProjectMap.get(c._id.toString());
    if (!projectId) return;
    const allocated = materialsAllocatedMap.get(c._id.toString()) || 0;
    const deducted = extracts
      .filter(e => e.contract?._id?.toString() === c._id.toString())
      .reduce((sum, e) => sum + (e.totalDeductedMaterials || 0), 0);
    const undeducted = allocated - deducted;
    const current = projectUndeductedMap.get(projectId) || 0;
    projectUndeductedMap.set(projectId, current + undeducted);
  });

  // Update projectsSummary with totalUndeductedMaterials
  projectsSummary.forEach(p => {
    p.totalUndeductedMaterials = projectUndeductedMap.get(p.projectId.toString()) || 0;
  });

  // 10. Build final response
  const dashboardData = {
    basicInfo: {
      _id: company._id,
      companyCode: company.companyCode,
      companyName: company.companyName,
      commercialRegister: company.commercialRegister,
      securityApprovalNumber: company.securityApprovalNumber,
      securityApprovalDate: company.securityApprovalDate,
      fiscalYear: company.fiscalYear,
      companyCategory: company.companyCategory,
      companyBrand: company.companyBrand,
      companyActivity: company.companyActivity,
      ownerName: company.ownerName,
      ownerNID: company.ownerNID,
      representativeName: company.representativeName,
      address: company.address,
      phones: company.phones || [],
      fax: company.fax,
      email: company.email,
      legalForm: company.legalForm,
      securityFileNumber: company.securityFileNumber,
      securitySuspension: company.securitySuspension || { isSuspended: false },
      securityApprovalFile: company.securityApprovalFile,
      companyDocuments: company.companyDocuments || [],
    },
    overview: {
      projectsCount: projectIds.size,
      contractsCount,
      totalWorkValue,
      totalContractValue,
      underContractValue,
      boqsCount,
      boqsValue: totalBoqsValue,
      totalActualDisbursed,
      extractsCount: notDoneExtractsCount,
      totalExtractValue: totalNotDoneExtractValue,
    },
    contractsStatus: {
      totalContracts: contractsCount,
      totalContractValue,
      underContractValue,
      boqsCount,
      boqsValue: totalBoqsValue,
    },
    disbursementStatus: {
      totalActualDisbursed,
      extractsCount: notDoneExtractsCount,
      totalExtractValue: totalNotDoneExtractValue,
      remainingForDisbursement: totalContractValue - totalActualDisbursed,
    },
    materials: {
      items: materialsItems,
      totals: materialsTotals,
    },
    projects: projectsSummary,
    contractsBreakdown: finalBreakdown,
  };

  res.status(200).json({
    success: true,
    data: dashboardData,
  });
});