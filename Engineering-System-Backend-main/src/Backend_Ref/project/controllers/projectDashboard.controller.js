import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import ProjectModel from "../models/Project.model.js";
import ContractModel from "../../contract/models/contract.model.js";
import BillOfQuantitiesModel from "../../billOfQuantitie/models/billOfQuantitie.model.js";
import ExtractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";
import IncomingLetterModel from "../../incomingLetter/models/incomingLetterModel.js";
import OutgoingLetterModel from "../../outgoingLetter/models/outgoingLetterModel.js";
import ProtocolModel from "../../protocol/models/Protocol.model.js";
import ProjectFinancialTransferModel from "../../projectFinancialTransfer/models/projectFinancialTransfer.model.js";

/**
 * GET /api/projects/:id/dashboard
 * Returns comprehensive dashboard data for a specific project
 * Includes raw lists (contracts, boqs, extracts, etc.) to eliminate separate frontend queries
 */
export const getProjectDashboard = catchAsync(async (req, res, next) => {
    const projectId = req.params.id;

    // Fetch project with populated relations
    const project = await ProjectModel.findOne({ _id: projectId, isDeleted: false })
        .populate('organizationalUnit')
        .populate('ownerEntity')
        .lean();

    if (!project) {
        return next(new AppError("المشروع غير موجود", 404));
    }

    // ========== 1. جلب العقود مع الشركات ==========
    const contracts = await ContractModel.find({
        project: projectId,
        isDeleted: false
    })
        .populate('company', 'name companyName')
        .lean();

    const contractIds = contracts.map(c => c._id);

    // ========== 2. جلب المقايسات مع الشركات ==========
    const boqs = await BillOfQuantitiesModel.find({
        project: projectId,
        isDeleted: false
    })
        .populate('company', 'name companyName')
        .lean();

    // ========== 3. جلب المستخلصات مع العقود ==========
    const extracts = await ExtractAdvanceModel.find({
        contract: { $in: contractIds },
        isDeleted: false
    })
    .populate({
        path: 'contract',
        select: 'contractNumber billOfQuantities', // أضف أي حقول أخرى تريدها من العقد
        populate: { path: 'billOfQuantities', select: 'name' }
    })
    .lean();

    // ========== 4. إحصائيات العقود والمقايسات ==========
    const contractCount = contracts.length;
    const totalContractValue = contracts.reduce((sum, c) => sum + (c.contractValue || 0), 0);

    // Contracts with BOQ set
    const contractsWithBOQ = contracts.filter(c => c.billOfQuantities);
    const contractedBOQCount = contractsWithBOQ.length;
    const contractedBOQValue = contractsWithBOQ.reduce((sum, c) => sum + (c.contractValue || 0), 0);

    // BOQs under review
    const underReviewBOQCount = boqs.filter(b => ["REVIEW", "TECHNICAL", "GENERAL"].includes(b.status)).length;
    const underReviewBOQValue = boqs.reduce((sum, boq) => {
        const disciplineSum = (boq.disciplines || []).reduce((dSum, d) => dSum + (d.amount || 0), 0);
        return sum + disciplineSum;
    }, 0);

    const remainingToContract = totalContractValue - contractedBOQValue;

    // إحصائيات المستخلصات
    const extractCount = extracts.length;
    const totalExtractValue = extracts.reduce((sum, e) => sum + (e.extractValue || 0), 0);
    const totalActualDisbursed = extracts.reduce((sum, e) => sum + (e.netExtract || 0), 0);
    const remainingToDisbuse = totalContractValue - totalActualDisbursed;

    // تجميع الخامات (من العقود والمستخلصات)
    const materialsMap = new Map();
    contracts.forEach(contract => {
        (contract.materials || []).forEach(mat => {
            const key = mat.name;
            if (!materialsMap.has(key)) {
                materialsMap.set(key, { name: key, supplyOrderValue: 0, deductedValue: 0 });
            }
            materialsMap.get(key).supplyOrderValue += (mat.totalValue || 0);
        });
    });
    extracts.forEach(extract => {
        (extract.materials || []).forEach(mat => {
            const key = mat.materialName || mat.name;
            if (!materialsMap.has(key)) {
                materialsMap.set(key, { name: key, supplyOrderValue: 0, deductedValue: 0 });
            }
            materialsMap.get(key).deductedValue += (mat.totalDeduction || 0);
        });
    });
    const materials = Array.from(materialsMap.values());
    const materialsTotalSupply = materials.reduce((sum, m) => sum + m.supplyOrderValue, 0);
    const materialsTotalDeducted = materials.reduce((sum, m) => sum + m.deductedValue, 0);

    const contractDisburseStatus = {
        contractCount,
        totalContractValue,
        contractedBOQCount,
        contractedBOQValue,
        underReviewBOQCount,
        underReviewBOQValue,
        remainingToContract,
        totalActualDisbursed,
        extractCount,
        totalExtractValue,
        remainingToDisbuse,
        materials,
        materialsTotalSupply,
        materialsTotalDeducted
    };

    // ========== 5. الخطابات ==========
    const incomingLetters = await IncomingLetterModel.find({ projectId, isDeleted: false }).lean();
    const outgoingLetters = await OutgoingLetterModel.find({ projectId, isDeleted: false }).lean();
    const letters = { incoming: incomingLetters, outgoing: outgoingLetters };

    // ========== 6. التحويلات المالية ==========
    const transfersOut = await ProjectFinancialTransferModel.find({ from_project: projectId })
        .populate('to_project', 'name code')
        .lean();
    const transfersIn = await ProjectFinancialTransferModel.find({ to_project: projectId })
        .populate('from_project', 'name code')
        .lean();

    const totalTransferredOut = transfersOut.reduce((sum, t) => sum + (t.amount_of_transaction || 0), 0);
    const totalTransferredIn = transfersIn.reduce((sum, t) => sum + (t.amount_of_transaction || 0), 0);
    const netTransfer = totalTransferredIn - totalTransferredOut;

    const transfersArray = [
        ...transfersOut.map(t => ({
            type: "منه",
            relatedProject: t.to_project,
            value: t.amount_of_transaction || 0,
            date: t.date_of_transaction || null,
            confirmed: t.confirmed || false,
            transferId: t._id
        })),
        ...transfersIn.map(t => ({
            type: "اليه",
            relatedProject: t.from_project,
            value: t.amount_of_transaction || 0,
            date: t.date_of_transaction || null,
            confirmed: t.confirmed || false,
            transferId: t._id
        }))
    ];

    const transfers = {
        totalTransferredOut,
        totalTransferredIn,
        netTransfer,
        transfers: transfersArray
    };

    // ========== 7. السماحات (موجودة في المشروع نفسه) ==========
    const contractPermissions = project.contractPermissions || [];
    const withdrawalPermissions = project.withdrawalPermissions || [];
    const totalContractPermission = contractPermissions.reduce((sum, cp) => sum + (cp.value || 0), 0);
    const totalWithdrawalPermission = withdrawalPermissions.reduce((sum, wp) => sum + (wp.value || 0), 0);

    const permissions = {
        contractPermissions,
        withdrawalPermissions,
        totalContractPermission,
        totalWithdrawalPermission
    };

    // ========== 8. البيانات الأساسية ==========
    const basicInfo = {
        _id: project._id,
        name: project.name,
        code: project.code,
        contractingParty: project.contractingParty,
        status: project.status,
        organizationalUnit: project.organizationalUnit,
        ownerEntity: project.ownerEntity,
        startDate: project.startDate,
        location: project.location,
        landArea: project.landArea,
        coordinates: project.coordinates,
        presentationFile: project.presentationFile,
        aerialPhotographyFile: project.aerialPhotographyFile,
        fiscalYear: project.contractingParty === "BUDGET" ? project.fiscalYear : null,
        estimatedCost: ["MILITARY", "BUDGET"].includes(project.contractingParty) ? project.estimatedCost : null,
        implementationRate: null // سيُملأ لاحقاً إن وجد بروتوكول
    };

    // ========== 9. المستندات ==========
    const documents = {
        siteHandoverFile: project.siteHandoverFile,
        networkBudgetFile: project.networkBudgetFile,
        securityApprovalFile: project.securityApprovalFile,
        geologyReport: project.geologyReport,
        waterConnectionFile: project.waterConnectionFile,
        irrigationConnectionFile: project.irrigationConnectionFile,
        drainConnectionFile: project.drainConnectionFile,
        electricityConnectionFile: project.electricityConnectionFile,
    };

    // ========== 10. البيانات الخاصة حسب نوع الجهة ==========
    let civilian = null;
    let militaryBudget = null;

    if (project.contractingParty === "CIVILIAN") {
        // البروتوكولات
        const protocols = await ProtocolModel.find({ project: projectId, isDeleted: false })
            .populate('planningBudget')
            .populate('cashFlows')
            .populate('paymentOrders')
            .lean();

        const totalProtocolValue = protocols.reduce((sum, p) => sum + (p.value || 0), 0);
        const financialAllocations = project.financialAllocations || [];
        let totalCashFlowReceived = 0;
        let totalPaymentOrderValue = 0;

        protocols.forEach(protocol => {
            const cashFlows = Array.isArray(protocol.cashFlows) ? protocol.cashFlows : [protocol.cashFlows];
            totalCashFlowReceived = financialAllocations.reduce((sum, fa) => sum + (fa.value || 0), 0);

            const paymentOrders = Array.isArray(protocol.paymentOrders) ? protocol.paymentOrders : [protocol.paymentOrders];
            totalPaymentOrderValue += paymentOrders.reduce((sum, po) => sum + (po.value || 0), 0);
        });

        const availableForContract = totalProtocolValue - totalContractValue;
        const availableForDisbursement = totalCashFlowReceived - totalActualDisbursed;

        // آخر نسبة تنفيذ من أحدث بروتوكول
        if (protocols.length > 0) {
            const latestProtocol = protocols.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
            basicInfo.implementationRate = latestProtocol.currentPercentage || null;
        }

        civilian = {
            ownerEntity: project.ownerEntity,
            protocols,                   // قائمة كاملة للبروتوكولات
            totalProtocolValue,
            totalCashFlowReceived,
            totalPaymentOrderValue,
            availableForContract,
            availableForDisbursement
        };
    } else if (["MILITARY", "BUDGET"].includes(project.contractingParty)) {
        // التكاليف التقديرية والتخصيصات المالية
        const estimatedCosts = project.estimatedCosts || [];
        const financialAllocations = project.financialAllocations || [];

        const totalEstimatedCost = estimatedCosts.reduce((sum, ec) => sum + (ec.value || 0), 0);
        const totalFinancialAllocation = financialAllocations.reduce((sum, fa) => sum + (fa.value || 0), 0);
        const availableFromAllocation = totalFinancialAllocation - totalContractValue;

        // ===== مؤشرات ملخص المشروعات العسكرية =====
        const totalBOQValue = boqs.reduce((sum, boq) => {
            const disciplineSum = (boq.disciplines || []).reduce((dSum, d) => dSum + (d.amount || 0), 0);
            return sum + disciplineSum;
        }, 0);

        const totalSupplyOrdersValue = contracts.reduce((sum, contract) => {
            const contractSupplyOrdersValue = (contract.materials || []).reduce((matSum, mat) => matSum + (mat.totalValue || 0), 0);
            return sum + contractSupplyOrdersValue;
        }, 0);

        const totalMaterialsDeductedOnProject = extracts.reduce((sum, extract) => {
            const extractMaterialsValue = (extract.materials || []).reduce((matSum, mat) => matSum + (mat.totalDeduction || 0), 0);
            return sum + extractMaterialsValue;
        }, 0);

        const latestExtractByContract = (filterFn) => {
            const latestMap = new Map();

            extracts.filter(filterFn).forEach(extract => {
                const contractId = (extract.contract?._id || extract.contract)?.toString();
                if (!contractId) return;

                const previous = latestMap.get(contractId);
                if (!previous || new Date(extract.createdAt) > new Date(previous.createdAt)) {
                    latestMap.set(contractId, extract);
                }
            });

            return Array.from(latestMap.values());
        };

        const latestSentExtracts = latestExtractByContract(extract => extract.status === "SENT");
        const latestUnsentExtracts = latestExtractByContract(extract => extract.status !== "SENT");

        const totalLatestSentExtracts = latestSentExtracts.reduce((sum, extract) => sum + (extract.extractValue || 0), 0);
        const totalLatestUnsentExtracts = latestUnsentExtracts.reduce((sum, extract) => sum + (extract.extractValue || 0), 0);

        const totalActualDisbursedForMilitary = totalLatestSentExtracts - totalMaterialsDeductedOnProject;
        const totalDisbursementForms = totalLatestUnsentExtracts - totalMaterialsDeductedOnProject;

        const totalAvailableForDisbursement = totalFinancialAllocation + totalTransferredIn - totalTransferredOut;
        const totalContractingValue = totalBOQValue + totalSupplyOrdersValue;
        const totalPaymentOrdersValue = totalWithdrawalPermission;
        const remainingForContracting = totalPaymentOrdersValue + totalTransferredIn - totalTransferredOut - (totalActualDisbursedForMilitary + totalDisbursementForms);
        const remainingForDisbursement = totalPaymentOrdersValue + totalTransferredIn - totalTransferredOut - (totalActualDisbursedForMilitary + totalDisbursementForms);

        const executingCompaniesMap = new Map();
        [...contracts, ...boqs].forEach(item => {
            const company = item.company;
            if (!company) return;

            const companyId = company._id?.toString() || company.toString();
            if (!companyId || executingCompaniesMap.has(companyId)) return;

            executingCompaniesMap.set(companyId, {
                _id: company._id || null,
                name: company.name || company.companyName || null,
                companyName: company.companyName || company.name || null
            });
        });

        const executingCompanies = Array.from(executingCompaniesMap.values());

        militaryBudget = {
            estimatedCost: project.estimatedCost,            // القيمة المفردة (إن وجدت)
            estimatedCosts,                                   // القائمة الكاملة
            totalEstimatedCost,                                // مجموع التكاليف التقديرية
            financialAllocations,                              // القائمة الكاملة للتخصيصات
            totalFinancialAllocation,
            availableFromAllocation,
            // مفاتيح عربية مطلوبة في شاشة /projects/military
            "المتاح للصرف": totalAvailableForDisbursement,
            "اجمالي التعاقد": totalContractingValue,
            "اجمالي الصرف الفعلي": totalActualDisbursedForMilitary,
            "اجمالي استمارات الصرف": totalDisbursementForms,
            "اجمالي الخامات المخصمة": totalMaterialsDeductedOnProject,
            "المتبقي للتعاقد": remainingForContracting,
            "المتبقي للصرف": remainingForDisbursement,
            "الشركات المنفذة": executingCompanies,
            // مفاتيح مساعدة إضافية
            totalBOQValue,
            totalSupplyOrdersValue,
            totalPaymentOrdersValue
        };
    }

    // ========== بناء الـ response النهائي ==========
    const dashboardData = {
        basicInfo,
        documents,
        contracts,                    // قائمة العقود (مع بيانات الشركة)
        boqs,                         // قائمة المقايسات (مع بيانات الشركة)
        extracts,                     // قائمة المستخلصات
        contractDisburseStatus,
        letters,
        transfers,
        permissions,
        // الأقسام الشرطية
        ...(civilian && { civilian }),
        ...(militaryBudget && { militaryBudget })
    };

    res.status(200).json({
        success: true,
        data: dashboardData
    });
});
