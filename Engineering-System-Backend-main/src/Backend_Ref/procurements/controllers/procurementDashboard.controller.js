import { catchAsync } from "../../../utils/catchAsync.js";
import { AppError } from "../../../utils/AppError.js";
import procurementModel from "../models/procurement.model.js";
import contractModel from "../../contract/models/contract.model.js";
import extractAdvanceModel from "../../extractAdvances/models/extractAdvance.model.js";

export const getProcurementDashboard = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    // Fetch procurement with all necessary populations
    const procurement = await procurementModel.findById(id)
        .populate('company', 'companyName securityApprovalCode')
        .populate('project', 'name code startDate')
        .populate('organizationalUnit', 'name')
        .populate('createdBy', 'fullNameArabic')
        .populate('approvals.approvedBy', 'fullNameArabic')
        .populate('changeLogs.changedBy', 'fullNameArabic')
        .populate('fileHistory.uploadedBy', 'fullNameArabic');

    if (!procurement || procurement.isDeleted) {
        return next(new AppError('Procurement not found', 404));
    }

    // ===========================
    // 1. BASIC INFO (البيانات الأساسية)
    // ===========================
    const mainUnit = procurement.organizationalUnit?.[0] || null;
    const subUnit = procurement.organizationalUnit?.[1] || null;

    // Find linked contract
    let linkedContract = null;
    if (procurement.contractNumber || procurement.approvalCode) {
        linkedContract = await contractModel.findOne({
            $or: [
                { contractNumber: procurement.contractNumber },
                { securityApprovalCode: procurement.approvalCode }
            ],
            isDeleted: false
        }).populate('project', 'startDate');
    }

    const basicInfo = {
        _id: procurement._id,
        name: procurement.name || null,
        approvalCode: procurement.approvalCode || null,
        procurementType: procurement.procurementType || null,
        quantity: procurement.quantity || 0,
        category: procurement.category || null,
        value: procurement.value || 0,
        status: procurement.status || null,
        projectName: procurement.project?.name || null,
        projectCode: procurement.project?.code || null,
        companyName: procurement.company?.companyName || null,
        securityApprovalCode: procurement.securityApprovalCode || procurement.company?.securityApprovalCode || null,
        organizationalUnit: procurement.organizationalUnit || [],
        mainUnit: mainUnit,
        subUnit: subUnit,
        contractStartDate: linkedContract?.startDate || procurement.project?.startDate || null,
        supplyDuration: procurement.supplyDuration || null,
        committeeNumber: procurement.committeeNumber || null,
        contractNumber: procurement.contractNumber || null,
        mainCompletion: procurement.mainCompletion || false,
        subCompletion: procurement.subCompletion || false,
        isRestudy: procurement.isRestudy || false,
        isContracted: procurement.isContracted || false,
        notes: procurement.notes || null,
        completionPercentage: procurement.completionPercentage || 0,
        createdAt: procurement.createdAt || null,
        originalValue: procurement.value || 0,
        contractedValue: linkedContract?.contractValue || null
    };

    // ===========================
    // 2. REVIEW STATUS (موقف المراجعة)
    // ===========================
    const reviewStatus = {
        battallion: {
            value: procurement.value || 0
        },
        management: {
            value: procurement.managementValue || null,
            reviewFile: procurement.managementReviewFile || null
        },
        entity: {
            value: procurement.entityValue || null,
            reviewFile: procurement.entityReviewFile || null
        },
        priceApprovalLetterFile: procurement.priceApprovalLetterFile || null
    };

    // ===========================
    // 3. DISBURSEMENT STATUS (موقف الصرف — التسويات)
    // ===========================
    let disbursementStatus = null;
    
    if (linkedContract) {
        const settlements = await extractAdvanceModel.find({
            contract: linkedContract._id,
            isDeleted: false
        }).sort({ createdAt: 1 });

        const totalActualDisbursed = settlements.reduce((sum, settlement) => {
            return sum + (settlement.netExtract || 0);
        }, 0);

        const disbursementRate = linkedContract.contractValue > 0
            ? parseFloat((totalActualDisbursed / linkedContract.contractValue * 100).toFixed(2))
            : 0;

        const paidSettlements = settlements.filter(s => s.status === 'fulfilled');
        
        // Find last unpaid settlement from the end
        let lastUnpaidSettlement = null;
        for (let i = settlements.length - 1; i >= 0; i--) {
            if (settlements[i].status !== 'fulfilled') {
                lastUnpaidSettlement = settlements[i];
                break;
            }
        }

        const lastUnpaidSettlementCompleted = lastUnpaidSettlement 
            ? (lastUnpaidSettlement.status === 'fulfilled' ? true : false)
            : null;

        disbursementStatus = {
            totalActualDisbursed,
            disbursementRate,
            paidSettlements: paidSettlements.map(s => ({
                _id: s._id,
                paymentNumber: s.paymentNumber,
                extractType: s.extractType,
                extractValue: s.extractValue,
                netExtract: s.netExtract,
                status: s.status
            })),
            allSettlements: settlements.map(s => ({
                _id: s._id,
                paymentNumber: s.paymentNumber,
                extractType: s.extractType,
                extractValue: s.extractValue,
                netExtract: s.netExtract,
                status: s.status
            })),
            lastUnpaidSettlement: lastUnpaidSettlement ? {
                _id: lastUnpaidSettlement._id,
                paymentNumber: lastUnpaidSettlement.paymentNumber,
                extractType: lastUnpaidSettlement.extractType,
                extractValue: lastUnpaidSettlement.extractValue,
                netExtract: lastUnpaidSettlement.netExtract,
                status: lastUnpaidSettlement.status
            } : null,
            lastUnpaidSettlementCompleted
        };
    }

    // ===========================
    // 4. DOCUMENTS (المستندات والوثائق)
    // ===========================
    
    // Helper to filter files from fileHistory
    const getFilesByType = (fileType) => {
        return procurement.fileHistory?.filter(f => f.fileType === fileType) || [];
    };

    // Fallback for procurement files
    const getProcurementExcelFallback = () => {
        if (procurement.files && procurement.files.length > 0) {
            return procurement.files
                .filter(f => f.endsWith('.xlsx') || f.endsWith('.xls'))
                .map((f, idx) => ({
                    version: idx + 1,
                    filePath: f,
                    uploadedAt: procurement.createdAt
                }));
        }
        return [];
    };

    const getProcurementPdfFallback = () => {
        if (procurement.files && procurement.files.length > 0) {
            return procurement.files
                .filter(f => f.endsWith('.pdf'))
                .map((f, idx) => ({
                    version: idx + 1,
                    filePath: f,
                    uploadedAt: procurement.createdAt
                }));
        }
        return [];
    };

    const procurementExcel = getFilesByType('procurementExcel').length > 0 
        ? getFilesByType('procurementExcel') 
        : getProcurementExcelFallback();
    
    const procurementPdf = getFilesByType('procurementPdf').length > 0 
        ? getFilesByType('procurementPdf') 
        : getProcurementPdfFallback();

    // Get settlement documents if disbursement status exists
    let settlementDocuments = [];
    if (disbursementStatus && disbursementStatus.allSettlements) {
        settlementDocuments = disbursementStatus.allSettlements
            .map(s => ({
                settlementId: s._id,
                paymentNumber: s.paymentNumber,
                extractDocument: s.attachments?.extractDocument || null,
                materialsCertificate: s.attachments?.materialsCertificate || null
            }))
            .filter(s => s.extractDocument || s.materialsCertificate);
    }

    const documents = {
        procurementExcel,
        procurementPdf,
        priceAnalysisPdf: getFilesByType('priceAnalysisPdf'),
        consultantApproval: getFilesByType('consultantApproval'),
        entityReviewFile: procurement.entityReviewFile || null,
        priceApprovalLetterFile: procurement.priceApprovalLetterFile || null,
        supplyOrderCopyFile: procurement.supplyOrderCopyFile || linkedContract?.attachments?.contractDocument || null,
        variationMemoFile: procurement.variationMemoFile || null,
        settlementDocuments,
        fullArchive: procurement.fileHistory || []
    };

    // ===========================
    // 5. ACTIONS LOG (سجل الإجراءات)
    // ===========================
    
    // Map change logs
    const changeLogActions = procurement.changeLogs?.map(log => ({
        type: 'stage_change',
        changedBy: log.changedBy,
        fromStage: log.fromStage || null,
        toStage: log.toStage || null,
        notes: log.notes || [],
        attachments: log.attachments || {},
        _id: log._id,
        createdAt: log.createdAt
    })) || [];

    // Map approvals (exclude pending)
    const approvalActions = procurement.approvals
        ?.filter(approval => approval.status !== 'pending')
        .map(approval => ({
            type: 'approval',
            stage: approval.stage,
            status: approval.status,
            approvedBy: approval.approvedBy,
            approvedAt: approval.approvedAt,
            notes: approval.notes ? [approval.notes] : [],
            createdAt: approval.approvedAt
        })) || [];

    // Merge and sort by createdAt
    const actionsLog = [...changeLogActions, ...approvalActions]
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    // ===========================
    // RESPONSE
    // ===========================
    res.json({
        success: true,
        data: {
            basicInfo,
            reviewStatus,
            disbursementStatus,
            documents,
            actionsLog
        }
    });
});
