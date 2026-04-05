import { catchAsync } from "../../../utils/catchAsync.js";
import materialTransactionModel from "../models/materialTransaction.model.js";
import contractModel from "../../contract/models/contract.model.js";
import mongoose from "mongoose";

import projectModel from "../../project/models/project.model.js";
import companyModel from "../../company/models/company.model.js";
import organizationalUnitModel from "../../organizationalUnit/models/organizationalUnit.model.js";
import billOfQuantitieModel from "../../billOfQuantitie/models/billOfQuantitie.model.js";
import userModel from "../../User/models/user.model.js";

// NEW IMPORTS
import AuthorizationModel from "../../authorization/models/authorization.model.js";
import ProcurementModel from "../../procurements/models/procurement.model.js";

const updateContractMaterials = async (transaction) => {
    const { transactionType, materialType, project, quantity, diameter, cementType, cementGrade, miscellaneousType } = transaction;
    const materialName = materialType === 'متنوع' ? miscellaneousType : materialType;

    if (transactionType === 'تحويل داخلي') {
        // Deduct from sender
        if (transaction.fromCompany) {
            const senderContract = await contractModel.findOne({ project, company: transaction.fromCompany, isDeleted: false });
            if (senderContract) {
                const material = senderContract.materials.find(m => 
                    m.name === materialName && 
                    (materialType !== 'حديد' || m.diameter === diameter) &&
                    (materialType !== 'اسمنت' || (m.cementType === cementType && m.cementGrade === cementGrade))
                );
                if (material) {
                    material.quantity -= quantity;
                    await senderContract.save();
                }
            }
        }
        // Add to receiver
        if (transaction.toCompany) {
            const receiverContract = await contractModel.findOne({ project, company: transaction.toCompany, isDeleted: false });
            if (receiverContract) {
                const material = receiverContract.materials.find(m => 
                    m.name === materialName && 
                    (materialType !== 'حديد' || m.diameter === diameter) &&
                    (materialType !== 'اسمنت' || (m.cementType === cementType && m.cementGrade === cementGrade))
                );
                if (material) {
                    material.quantity += quantity;
                } else {
                    receiverContract.materials.push({
                        name: materialName,
                        quantity: quantity,
                        unit: transaction.unit,
                        unitPrice: 0,
                        totalValue: 0,
                        diameter,
                        cementType,
                        cementGrade
                    });
                }
                await receiverContract.save();
            }
        }
    } else if (transactionType === 'تحويل خارجي') {
        // Logic for external transfer - deduct from source project/company
        const sourceContract = await contractModel.findOne({ project, company: transaction.company, isDeleted: false });
        if (sourceContract) {
            const material = sourceContract.materials.find(m => 
                m.name === materialName && 
                (materialType !== 'حديد' || m.diameter === diameter)
            );
            if (material) {
                material.quantity -= quantity;
                await sourceContract.save();
            }
        }
        // Adding to destination project/company is more complex as it might be a different project
    }
};


// ==================== HELPER FUNCTIONS ====================

const enrichContractAllocationBillOfQuantities = async (transactions) => {
    const txList = Array.isArray(transactions) ? transactions : [transactions];
    const boqIds = new Set();

    txList.forEach((transaction) => {
        (transaction?.contractAllocations || []).forEach((allocation) => {
            if (allocation?.contractModel !== 'Contract') return;

            const boqId = allocation?.contract?.billOfQuantities;
            const normalizedBoqId = boqId?._id || boqId;

            if (normalizedBoqId) {
                boqIds.add(normalizedBoqId.toString());
            }
        });
    });

    if (boqIds.size === 0) return transactions;

    const boqs = await billOfQuantitieModel.find({
        _id: { $in: Array.from(boqIds) }
    })
        .select('_id name contractNumber')
        .lean();

    const boqMap = new Map(boqs.map((boq) => [boq._id.toString(), boq]));

    txList.forEach((transaction) => {
        (transaction?.contractAllocations || []).forEach((allocation) => {
            if (allocation?.contractModel !== 'Contract' || !allocation?.contract) return;

            const boqId = allocation.contract.billOfQuantities?._id || allocation.contract.billOfQuantities;
            if (!boqId) return;

            const populatedBoq = boqMap.get(boqId.toString());
            if (populatedBoq) {
                allocation.contract.billOfQuantities = populatedBoq;
            }
        });
    });

    return transactions;
};

// Parse JSON strings that could be either objects or arrays
const parseJSONField = (field) => {
    if (field && typeof field === 'string') {
        const trimmed = field.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            try {
                return JSON.parse(trimmed);
            } catch (e) {
                // ignore
            }
        }
    }
    return field;
};

// Helper to determine contractModel from sourceType
const getContractModelFromSourceType = (sourceType) => {
    return sourceType === 'boq' ? 'BillOfQuantities' : 'Contract';
};

const resolveAuthorizationFromStoredString = async (transaction) => {
    if (!transaction?.authorizationNumber || transaction?.authorization?.authorizationNumber) {
        return transaction;
    }

    const rawAuthorizationRef =
        typeof transaction.authorizationNumber === 'string'
            ? transaction.authorizationNumber.trim()
            : '';

    if (!rawAuthorizationRef || !mongoose.Types.ObjectId.isValid(rawAuthorizationRef)) {
        return transaction;
    }

    const authorization = await AuthorizationModel.findById(rawAuthorizationRef)
        .select('authorizationNumber  dQuantity disbursedQuantity status _id')
        .lean();

    if (!authorization) {
        return transaction;
    }

    if (typeof transaction.set === 'function') {
        transaction.set('authorization', authorization);
        transaction.set('authorizationNumber', authorization.authorizationNumber);
    } else {
        transaction.authorization = authorization;
        transaction.authorizationNumber = authorization.authorizationNumber;
    }

    return transaction;
};


// Get materials allocated to a specific contract (flattened)
export const getMaterialsByContract = catchAsync(async (req, res, next) => {
  const { contractId } = req.params;

  if (!contractId) {
    return res.status(400).json({ success: false, message: 'Contract ID is required' });
  }

  const filter = {
    transactionType: 'تسكين علي العقود',
    'contractAllocations.contract': contractId,
    isDeleted: false
  };

  const transactions = await materialTransactionModel.find(filter)
    .populate('contractAllocations.contract', 'contractNumber contractName')
    .lean();

  const materials = transactions.flatMap(t =>
    t.contractAllocations
      .filter(alloc => {
        const allocContractId = alloc.contract?._id?.toString() || alloc.contract?.toString();
        return allocContractId === contractId;
      })
      .map(alloc => ({
        _id: t._id + '-' + alloc._id, // معرف فريد للمفتاح
        materialId: t._id,
        name: t.materialType || t.name || 'مادة غير معروفة',
        materialType: t.materialType,
        category: t.category,
        unit: t.unit || 'وحدة',
        allocatedQuantity: alloc.allocatedQuantity || 0,
        allocatedValue: alloc.allocatedValue || 0,
      }))
  );

  res.json({ success: true, data: materials });
});



// ==================== CREATE (UPDATED with atomic updates) ====================

export const createMaterialTransaction = catchAsync(async (req, res, next) => {
    try {
        console.log('Creating material transaction with data:', req.body);
        console.log('Files:', req.files);

        const parsedData = { ...req.body };

        // Handle select fields that come as JSON strings
        const selectFields = [
            'transactionType', 'materialType', 'project', 'company', 'fromCompany', 'toCompany',
            'brickType', 'ceramicType', 'cementType', 'cementGrade', 'woodType', 'sanitaryType',
            'miscellaneousType', 'costCenter', 'isPacked'  // <-- added isPacked
        ];
        selectFields.forEach(field => {
            parsedData[field] = parseJSONField(parsedData[field]);
        });

        // Convert isPacked to packaging
        if (parsedData.isPacked !== undefined) {
            parsedData.packaging = parsedData.isPacked === 'true' ? 'معبا' : 'سائب';
            delete parsedData.isPacked;
        }

        parsedData.contractAllocations = parseJSONField(parsedData.contractAllocations);
        parsedData.companyAllocations = parseJSONField(parsedData.companyAllocations);
        parsedData.transferAllocations = parseJSONField(parsedData.transferAllocations);

        // Automatically map non-core material types to 'متنوع'
        const coreTypes = ['حديد', 'اسمنت', 'متنوع'];
        if (parsedData.materialType && !coreTypes.includes(parsedData.materialType)) {
            parsedData.miscellaneousType = parsedData.materialType;
            parsedData.materialType = 'متنوع';
        }

        // Map frontend field names to backend field names
        if (parsedData.disbursedQuantity !== undefined) {
            parsedData.quantity = parsedData.disbursedQuantity;
        }
        if (parsedData.recipientName !== undefined) {
            parsedData.receivingOfficer = parsedData.recipientName;
        }

        console.log('Parsed data:', parsedData);

        // Validate required fields based on transaction type and material type
        const errors = [];

        // Project validation - derive from company if not provided
        if (!parsedData.project) {
            // For تسكين علي الشركات, try to get project from company allocations
            if (parsedData.transactionType === 'تسكين علي الشركات' && parsedData.companyAllocations && Array.isArray(parsedData.companyAllocations) && parsedData.companyAllocations.length > 0) {
                const firstCompanyId = parsedData.companyAllocations[0].company;
                if (firstCompanyId) {
                    try {
                        const contract = await contractModel.findOne({ company: firstCompanyId, isDeleted: false }).select('project').lean();
                        if (contract?.project) {
                            parsedData.project = contract.project;
                            console.log('Auto-setting project from company contract:', parsedData.project);
                        }
                    } catch (e) {
                        console.error('Error fetching contract for project:', e);
                    }
                }
            }
            // For تحويل داخلي, try to get project from fromCompany or toCompany
            else if (parsedData.transactionType === 'تحويل داخلي') {
                const companyId = parsedData.fromCompany || parsedData.toCompany;
                if (companyId) {
                    try {
                        const contract = await contractModel.findOne({ company: companyId, isDeleted: false }).select('project').lean();
                        if (contract?.project) {
                            parsedData.project = contract.project;
                            console.log('Auto-setting project from company contract:', parsedData.project);
                        }
                    } catch (e) {
                        console.error('Error fetching contract for project:', e);
                    }
                }
            }
            // For other transaction types, try to get from company field
            else if (parsedData.company) {
                try {
                    const contract = await contractModel.findOne({ company: parsedData.company, isDeleted: false }).select('project').lean();
                    if (contract?.project) {
                        parsedData.project = contract.project;
                        console.log('Auto-setting project from company contract:', parsedData.project);
                    }
                } catch (e) {
                    console.error('Error fetching contract for project:', e);
                }
            }
        }

        // Company validation for specific transaction types
        if (['تسكين علي الشركات'].includes(parsedData.transactionType)) {
            if (parsedData.transactionType === 'تسكين علي الشركات') {
                const hasCompanyAllocations = parsedData.companyAllocations && 
                    Array.isArray(parsedData.companyAllocations) && 
                    parsedData.companyAllocations.length > 0 &&
                    parsedData.companyAllocations.some(alloc => alloc.company);
                
                if (!hasCompanyAllocations && !parsedData.company) {
                    errors.push('Company is required for this transaction type');
                }
                
                if (hasCompanyAllocations && !parsedData.company) {
                    parsedData.company = parsedData.companyAllocations[0].company;
                }
            } else if (!parsedData.company) {
                errors.push('Company is required for this transaction type');
            }
        }

        // ==================== VALIDATION FOR IRON ====================
        if (parsedData.materialType === 'حديد') {
            if (parsedData.transactionType === 'تحويل داخلي') {
                if (!parsedData.transferAllocations || !Array.isArray(parsedData.transferAllocations) || parsedData.transferAllocations.length === 0) {
                    errors.push('Transfer allocations are required for iron materials in internal transfer');
                } else {
                    const invalidAllocations = parsedData.transferAllocations.filter(alloc => !alloc.diameter || !alloc.company);
                    if (invalidAllocations.length > 0) {
                        errors.push('Diameter and receiving company are required for all transfer allocations when material type is iron');
                    }
                }
            } else if (parsedData.transactionType === 'تسكين علي الشركات') {
                if (!parsedData.companyAllocations || !Array.isArray(parsedData.companyAllocations) || parsedData.companyAllocations.length === 0) {
                    errors.push('Company allocations are required for iron materials');
                } else {
                    const invalidAllocations = parsedData.companyAllocations.filter(alloc => !alloc.diameter);
                    if (invalidAllocations.length > 0) {
                        errors.push('Diameter is required for all company allocations when material type is iron');
                    }

                    const companyDiameterMap = {};
                    for (const alloc of parsedData.companyAllocations) {
                        const companyId = alloc.company;
                        const diameter = alloc.diameter;
                        if (companyId && diameter) {
                            if (!companyDiameterMap[companyId]) {
                                companyDiameterMap[companyId] = new Set();
                            }
                            if (companyDiameterMap[companyId].has(diameter)) {
                                errors.push(`Duplicate diameter ${diameter} for the same company`);
                                break;
                            }
                            companyDiameterMap[companyId].add(diameter);
                        }
                    }
                }
            }
        }

        // Material type specific validations
        const materialTypeValidations = {
            'طوب': 'brickType',
            'سيراميك': 'ceramicType',
            'خرسانة': 'concreteGrade',
            'اخشاب': 'woodType',
            'صحي': 'sanitaryType'
        };

        if (materialTypeValidations[parsedData.materialType] && !parsedData[materialTypeValidations[parsedData.materialType]]) {
            errors.push(`${materialTypeValidations[parsedData.materialType]} is required for ${parsedData.materialType} materials`);
        }

        if (parsedData.materialType === 'متنوع' && !parsedData.miscellaneousType) {
            parsedData.miscellaneousType = 'متنوع';
            console.log('Auto-setting miscellaneousType to default value: متنوع');
        }

        // تسكين علي الشركات validation
        if (parsedData.transactionType === 'تسكين علي الشركات') {
            const isValueBasedMiscellaneous = parsedData.materialType === 'متنوع' && 
                                             parsedData.value && 
                                             parseFloat(parsedData.value) > 0 &&
                                             (!parsedData.quantity || parseFloat(parsedData.quantity) === 0);
            
            if (!isValueBasedMiscellaneous && (!parsedData.policyNumber || !parsedData.policyDate)) {
                errors.push('Policy number and policy date are required for company allocation');
            }
            
            if (!isValueBasedMiscellaneous && !parsedData.totalPolicyQuantity) {
                errors.push('Total policy quantity is required for company allocation');
            }
        }

        // Cement packed validation
        if (parsedData.materialType === 'اسمنت' && parsedData.packaging === 'معبا') {
            if (!parsedData.companyAllocations || !Array.isArray(parsedData.companyAllocations) || parsedData.companyAllocations.length === 0) {
                errors.push('Company allocations are required for packed cement (معبا)');
            } else {
                const totalCompanyQty = parsedData.companyAllocations.reduce((s, a) => s + (parseFloat(a.quantity) || 0), 0);
                if (totalCompanyQty !== parseFloat(parsedData.quantity || 0)) {
                    errors.push('Total company allocated quantity must equal transaction quantity for packed cement');
                }
            }
        }

        // Contract allocations validation (تسكين علي العقود)
        if (parsedData.transactionType === 'تسكين علي العقود') {
            if (!Array.isArray(parsedData.contractAllocations) || parsedData.contractAllocations.length === 0) {
                errors.push('Contract allocations are required for contract allocation');
            } else {
                for (const alloc of parsedData.contractAllocations) {
                    if (!alloc.sourceType) {
                        errors.push('sourceType is required for each contract allocation');
                    }
                    if (!alloc.contract) {
                        errors.push('contract ID is required for each allocation');
                    }
                }

                if (errors.length === 0) {
                    const contractAllocs = parsedData.contractAllocations.filter(a => a.sourceType !== 'boq');
                    const boqAllocs = parsedData.contractAllocations.filter(a => a.sourceType === 'boq');

                    const contractIds = contractAllocs.map(a => a.contract);
                    const boqIds = boqAllocs.map(a => a.contract);

                    const contracts = contractIds.length > 0
                        ? await contractModel.find({ _id: { $in: contractIds }, isDeleted: false }).lean()
                        : [];
                    let boqs = [];
                    if (boqIds.length > 0) {
                        boqs = await billOfQuantitieModel.find({ _id: { $in: boqIds }, isDeleted: false }).lean();
                    }

                    const foundContractIds = new Set(contracts.map(c => c._id.toString()));
                    const foundBoqIds = new Set(boqs.map(b => b._id.toString()));

                    for (const alloc of contractAllocs) {
                        if (!foundContractIds.has(alloc.contract.toString())) {
                            errors.push(`Contract ${alloc.contract} not found`);
                        }
                    }
                    for (const alloc of boqAllocs) {
                        if (!foundBoqIds.has(alloc.contract.toString())) {
                            errors.push(`Bill of Quantities ${alloc.contract} not found`);
                        }
                    }
                }
            }
        }

        if (parsedData.transactionType === 'تحويل داخلي' && (!parsedData.internalTransferPermitNumber || !parsedData.transferDate)) {
            errors.push('Internal transfer permit number and transfer date are required for internal transfers');
        }

        // ==================== EXTERNAL TRANSFER VALIDATION ====================
        // ==================== ATOMIC UPDATES (مع تحويل الرقم وتعطيل الـ validators) ====================
        if (parsedData.transactionType === 'تحويل خارجي') {
            // تأكد من أن transferQuantity رقم
            if (parsedData.transferQuantity && typeof parsedData.transferQuantity === 'string') {
                parsedData.transferQuantity = parseFloat(parsedData.transferQuantity);
            }

            // 1. تحديث التفويض (إذا وجد)
            if (parsedData.authorization) {
                const updatedAuth = await AuthorizationModel.findOneAndUpdate(
                    {
                        _id: parsedData.authorization,
                        $expr: {
                            $gte: [
                                { $subtract: ['$ dQuantity', { $ifNull: ['$disbursedQuantity', 0] }] },
                                parsedData.transferQuantity
                            ]
                        }
                    },
                    { $inc: { disbursedQuantity: parsedData.transferQuantity } },
                    { new: true, runValidators: false } // تعطيل الـ validators
                );
                if (!updatedAuth) {
                    throw new Error('فشل التحديث: التفويض غير موجود، أو غير جارٍ، أو الكمية غير كافية');
                }
            }

            // 2. تحديث أمر التوريد (إذا وجد)
            if (parsedData.procurementOrder) {
                const updatedProc = await ProcurementModel.findOneAndUpdate(
                    {
                        _id: parsedData.procurementOrder,
                        $expr: {
                            $gte: [
                                { $subtract: ['$quantity', { $ifNull: ['$disbursedQuantity', 0] }] },
                                parsedData.transferQuantity
                            ]
                        }
                    },
                    { $inc: { disbursedQuantity: parsedData.transferQuantity } },
                    { new: true, runValidators: false } // تعطيل الـ validators
                );
                if (!updatedProc) {
                    throw new Error('فشل التحديث: أمر التوريد غير موجود أو الكمية غير كافية');
                }
            }
        }

        if (errors.length > 0) {
            console.log('Validation errors:', errors);
            return res.status(400).json({ success: false, message: 'Validation failed', errors });
        }

        // Determine unit based on user
        let unitName = parsedData.unit;
        if (req.user) {
            if (req.user.role === 'SUPER_ADMIN') {
                unitName = "Main Unit A";
            } else if (req.user.organizationalUnit) {
                const unit = await organizationalUnitModel.findById(req.user.organizationalUnit);
                if (unit) unitName = unit.name;
            }
        }
        if (!unitName) unitName = "Main Unit A";

        // Prepare transaction data
        const transactionData = {
            ...parsedData,
            unit: unitName,
            createdBy: req.user?._id || '507f1f77bcf86cd799439013'
        };

        if (!transactionData.category && ['حديد', 'اسمنت'].includes(transactionData.materialType)) {
            transactionData.category = 0;
        }

        if (transactionData.contractAllocations && Array.isArray(transactionData.contractAllocations)) {
            transactionData.contractAllocations = transactionData.contractAllocations.map(alloc => ({
                contract: alloc.contract,
                contractModel: getContractModelFromSourceType(alloc.sourceType),
                allocatedQuantity: parseFloat(alloc.allocatedQuantity) || 0,
                allocatedValue: parseFloat(alloc.allocatedValue) || 0
            }));
        }

        if (parsedData.transferAllocations && Array.isArray(parsedData.transferAllocations)) {
            transactionData.transferAllocations = parsedData.transferAllocations;
        }

        // ==================== معالجة الملفات ====================
        if (req.files && req.files.length > 0) {
            const policyFile = req.files.find(f => f.fieldname === 'policyFile');
            if (policyFile) transactionData.policyFile = policyFile.relativePath || policyFile.path;

            const transferFile = req.files.find(f => f.fieldname === 'transferFile');
            if (transferFile) {
                transactionData.files = transactionData.files || [];
                transactionData.files.push(transferFile.relativePath || transferFile.path);
            }

            const otherFiles = req.files.filter(f => 
                f.fieldname === 'file' || f.fieldname === 'files'
            );
            if (otherFiles.length > 0) {
                transactionData.files = [...(transactionData.files || []), ...otherFiles.map(file => file.relativePath || file.path)];
            }

            if (transactionData.companyAllocations && Array.isArray(transactionData.companyAllocations)) {
                transactionData.companyAllocations.forEach((alloc, index) => {
                    const fileField = `companyReceiptFile_${index}`;
                    const file = req.files.find(f => f.fieldname === fileField);
                    if (file) alloc.companyReceiptFile = file.relativePath || file.path;
                });
            }
        }

        // ==================== ATOMIC UPDATES (بدون Transactions) ====================
        if (parsedData.transactionType === 'تحويل خارجي') {
            // 1. Update authorization atomically
            if (parsedData.authorization) {
                const updatedAuth = await AuthorizationModel.findOneAndUpdate(
                    {
                        _id: parsedData.authorization,
                        $expr: {
                            $gte: [
                                { $subtract: ['$ dQuantity', { $ifNull: ['$disbursedQuantity', 0] }] },
                                parsedData.transferQuantity
                            ]
                        }
                    },
                    { $inc: { disbursedQuantity: parsedData.transferQuantity } },
                    { new: true }
                );
                if (!updatedAuth) {
                    throw new Error('فشل التحديث: التفويض غير موجود، أو غير جارٍ، أو الكمية غير كافية');
                }
            }

            // 2. Update procurement order atomically
            if (parsedData.procurementOrder) {
                const updatedProc = await ProcurementModel.findOneAndUpdate(
                    {
                        _id: parsedData.procurementOrder,
                        $expr: {
                            $gte: [
                                { $subtract: ['$quantity', { $ifNull: ['$disbursedQuantity', 0] }] },
                                parsedData.transferQuantity
                            ]
                        }
                    },
                    { $inc: { disbursedQuantity: parsedData.transferQuantity } },
                    { new: true }
                );
                if (!updatedProc) throw new Error('فشل التحديث: أمر التوريد غير موجود أو الكمية غير كافية');
            }
        }

        // 3. Create material transaction
        const transaction = await materialTransactionModel.create(transactionData);

        // Populate all relevant fields
        await transaction.populate([
            { path: 'company', select: 'companyName' },
            { path: 'project', select: 'name code' },
            { path: 'createdBy', select: 'fullNameArabic' },
            { path: 'receivingOfficer', select: 'fullNameArabic' },
            { path: 'contractAllocations.contract', select: 'contractNumber contractName name code' },
            { path: 'sourceProject', select: 'name code' },
            { path: 'destinationProject', select: 'name code' },
            { path: 'destinationSubUnit', select: 'name' },
            { path: 'sourceMainUnit', select: 'name' },
            { path: 'sourceSubUnit', select: 'name' },
            { path: 'destinationMainUnit', select: 'name' },
            { path: 'authorization', select: 'authorizationNumber  dQuantity disbursedQuantity status' },
            { path: 'procurementOrder', select: 'name procurementType quantity disbursedQuantity' }
        ]);

        console.log('Material transaction created successfully:', transaction._id);
        res.status(201).json({ success: true, data: transaction });
    } catch (err) {
        console.error("Create material transaction error:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
});


// Update material transaction
export const updateMaterialTransaction = catchAsync(async (req, res, next) => {
    const transaction = await materialTransactionModel.findById(req.params.id);

    if (!transaction || transaction.isDeleted) {
        return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    const parsedData = { ...req.body };

    // If only status is being updated, bypass extensive validation for other fields
    const isStatusUpdateOnly = Object.keys(parsedData).length === 1 && parsedData.status !== undefined;

    if (isStatusUpdateOnly && parsedData.status) {
        const oldStatus = transaction.status;
        transaction.status = parsedData.status;
        await transaction.save();

        if (parsedData.status === 'approved' && oldStatus !== 'approved') {
            await updateContractMaterials(transaction);
        }

        await transaction.populate([
            { path: 'company', select: 'companyName _id' },
            { path: 'project', select: 'name code _id' },
            { path: 'createdBy', select: 'fullNameArabic' },
            { path: 'receivingOfficer', select: 'fullNameArabic' },
            { path: 'contractAllocations.contract', select: 'contractNumber contractName _id' },
            { path: 'fromCompany', select: 'companyName _id' },
            { path: 'toCompany', select: 'companyName _id' },
            { path: 'sourceMainUnit', select: 'name _id' },
            { path: 'sourceSubUnit', select: 'name _id' },
            { path: 'destinationMainUnit', select: 'name _id' },
            { path: 'authorization', select: 'authorizationNumber _id' },
            { path: 'procurementOrder', select: 'name _id' }
        ]);
        return res.json({ success: true, data: transaction });
    }

    // Handle select fields that come as JSON strings
    const selectFields = ['transactionType', 'materialType', 'project', 'company', 'fromCompany', 'toCompany', 'cementType', 'cementGrade', 'miscellaneousType', 'isPacked'];
    selectFields.forEach(field => {
        parsedData[field] = parseJSONField(parsedData[field]);
    });

    // Convert isPacked to packaging if present
    if (parsedData.isPacked !== undefined) {
        parsedData.packaging = parsedData.isPacked === 'true' ? 'معبا' : 'سائب';
        delete parsedData.isPacked;
    }

    parsedData.contractAllocations = parseJSONField(parsedData.contractAllocations);
    parsedData.companyAllocations = parseJSONField(parsedData.companyAllocations);
    parsedData.transferAllocations = parseJSONField(parsedData.transferAllocations);

    // Automatically map non-core material types to 'متنوع'
    const coreTypes = ['حديد', 'اسمنت', 'متنوع'];
    if (parsedData.materialType && !coreTypes.includes(parsedData.materialType)) {
        parsedData.miscellaneousType = parsedData.materialType;
        parsedData.materialType = 'متنوع';
    }

    // Merge parsed data with existing transaction data for validation
    const mergedData = { ...transaction.toObject(), ...parsedData };
    const errors = [];

    // Simplified validation (similar to create but can be relaxed)
    if (['تسكين علي الشركات', 'تحويل داخلي'].includes(mergedData.transactionType) && !mergedData.company) {
        errors.push('Company is required for this transaction type');
    }

    if (mergedData.materialType === 'حديد') {
        if (mergedData.transactionType === 'تحويل داخلي') {
            if (!mergedData.transferAllocations || !Array.isArray(mergedData.transferAllocations) || mergedData.transferAllocations.length === 0) {
                errors.push('Transfer allocations are required for iron materials in internal transfer');
            } else {
                const invalidAllocations = mergedData.transferAllocations.filter(alloc => !alloc.diameter || !alloc.company);
                if (invalidAllocations.length > 0) {
                    errors.push('Diameter and receiving company are required for all transfer allocations when material type is iron');
                }
            }
        } else if (mergedData.transactionType === 'تسكين علي الشركات') {
            if (!mergedData.companyAllocations || !Array.isArray(mergedData.companyAllocations) || mergedData.companyAllocations.length === 0) {
                errors.push('Company allocations are required for iron materials');
            } else {
                const invalidAllocations = mergedData.companyAllocations.filter(alloc => !alloc.diameter);
                if (invalidAllocations.length > 0) {
                    errors.push('Diameter is required for all company allocations when material type is iron');
                }
            }
        }
    }

    const materialTypeValidations = {
        'طوب': 'brickType',
        'سيراميك': 'ceramicType',
        'خرسانة': 'concreteGrade',
        'اخشاب': 'woodType',
        'صحي': 'sanitaryType'
    };

    if (materialTypeValidations[mergedData.materialType] && !mergedData[materialTypeValidations[mergedData.materialType]]) {
        errors.push(`${materialTypeValidations[mergedData.materialType]} is required for ${mergedData.materialType} materials`);
    }

    if (mergedData.materialType === 'متنوع' && !mergedData.miscellaneousType) {
        mergedData.miscellaneousType = 'متنوع';
        parsedData.miscellaneousType = 'متنوع';
        console.log('Auto-setting miscellaneousType to default value: متنوع');
    }

    if (mergedData.transactionType === 'تسكين علي الشركات' && (!mergedData.policyNumber || !mergedData.policyDate || !mergedData.totalPolicyQuantity)) {
        errors.push('Policy number, policy date, and total policy quantity are required for company allocation');
    }

    if (mergedData.materialType === 'اسمنت' && mergedData.packaging === 'معبا') {
        if (!mergedData.companyAllocations || !Array.isArray(mergedData.companyAllocations) || mergedData.companyAllocations.length === 0) {
            errors.push('Company allocations are required for packed cement (معبا)');
        } else {
            const totalCompanyQty = mergedData.companyAllocations.reduce((s, a) => s + (parseFloat(a.quantity) || 0), 0);
            if (totalCompanyQty !== parseFloat(mergedData.quantity || 0)) {
                errors.push('Total company allocated quantity must equal transaction quantity for packed cement');
            }
        }
    }

    // Validate contract allocations if they are being updated
    if (parsedData.contractAllocations && mergedData.transactionType === 'تسكين علي العقود') {
        for (const alloc of parsedData.contractAllocations) {
            if (!alloc.sourceType) {
                errors.push('sourceType is required for each contract allocation');
            }
        }
    }

    if (mergedData.transactionType === 'تحويل داخلي' && (!mergedData.internalTransferPermitNumber || !mergedData.transferDate)) {
        errors.push('Internal transfer permit number and transfer date are required for internal transfers');
    }

    if (errors.length > 0) {
        return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }

    // Update fields, adding contractModel to contractAllocations if provided
    if (parsedData.contractAllocations) {
        parsedData.contractAllocations = parsedData.contractAllocations.map(alloc => ({
            contract: alloc.contract,
            contractModel: getContractModelFromSourceType(alloc.sourceType),
            allocatedQuantity: parseFloat(alloc.allocatedQuantity) || 0,
            allocatedValue: parseFloat(alloc.allocatedValue) || 0
        }));
    }

    Object.keys(parsedData).forEach(key => {
        if (parsedData[key] !== undefined) {
            transaction[key] = parsedData[key];
        }
    });

    // Handle file uploads
    if (req.files && req.files.length > 0) {
        transaction.files = [...(transaction.files || []), ...req.files.map(file => file.path)];
    }

    await transaction.save();
    await transaction.populate([
        { path: 'company', select: 'companyName _id' },
        { path: 'project', select: 'name code _id' },
        { path: 'createdBy', select: 'fullNameArabic' },
        { path: 'receivingOfficer', select: 'fullNameArabic' },
        { path: 'contractAllocations.contract', select: 'contractNumber contractName name code _id' },
        { path: 'fromCompany', select: 'companyName _id' },
        { path: 'toCompany', select: 'companyName _id' },
        { path: 'sourceMainUnit', select: 'name _id' },
        { path: 'sourceSubUnit', select: 'name _id' },
        { path: 'destinationMainUnit', select: 'name _id' },
        { path: 'authorization', select: 'authorizationNumber _id' },
        { path: 'procurementOrder', select: 'name _id' }
    ]);

    res.json({ success: true, data: transaction });
});

// Delete material transaction (soft delete)
export const deleteMaterialTransaction = catchAsync(async (req, res, next) => {
    const transaction = await materialTransactionModel.findById(req.params.id);

    if (!transaction || transaction.isDeleted) {
        return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    transaction.isDeleted = true;
    await transaction.save();

    res.json({ success: true, message: 'Transaction deleted successfully' });
});

// Get master materials (for dropdowns) - REMOVED
export const getMaterials = catchAsync(async (req, res, next) => {
    res.json({ success: true, data: [], message: 'Master materials model removed. Use contract materials instead.' });
});

export const createMaterial = catchAsync(async (req, res, next) => {
    res.status(410).json({ success: false, message: 'Master materials model has been removed.' });
});

export const getMaterial = catchAsync(async (req, res, next) => {
    res.status(410).json({ success: false, message: 'Master materials model has been removed.' });
});

export const updateMaterial = catchAsync(async (req, res, next) => {
    res.status(410).json({ success: false, message: 'Master materials model has been removed.' });
});

// Auto-allocation by contract proportion
export const autoAllocateByContractProportion = catchAsync(async (req, res, next) => {
    const { project, materialType, contractIds, totalQuantity } = req.body;

    if (!contractIds || !Array.isArray(contractIds) || contractIds.length === 0) {
        return res.status(400).json({ success: false, message: 'No contracts provided for allocation' });
    }

    // Find contracts
    const contracts = await contractModel.find({ _id: { $in: contractIds }, project, isDeleted: false }).select('contractValue').lean();
    const contractMap = new Map(contracts.map(c => [c._id.toString(), c]));

    // Find BOQs
    const boqs = await billOfQuantitieModel.find({ _id: { $in: contractIds }, project, isDeleted: false }).lean();
    const boqMap = new Map(boqs.map(b => [b._id.toString(), b]));

    // Combine values
    let items = [];
    contractIds.forEach(id => {
        const idStr = id.toString();
        if (contractMap.has(idStr)) {
            items.push({ id, value: contractMap.get(idStr).contractValue || 0, type: 'contract' });
        } else if (boqMap.has(idStr)) {
            const boq = boqMap.get(idStr);
            const boqValue = (boq.disciplines || []).reduce((sum, d) => sum + (d.amount || 0), 0);
            items.push({ id, value: boqValue, type: 'boq' });
        }
    });

    if (items.length === 0) {
        return res.status(404).json({ success: false, message: 'No contracts or BOQs found' });
    }

    const totalValue = items.reduce((sum, item) => sum + item.value, 0);
    if (totalValue === 0) {
        return res.status(400).json({ success: false, message: 'Total value cannot be zero' });
    }

    const allocations = items.map(item => {
        const proportion = item.value / totalValue;
        const allocatedQuantity = Math.round((totalQuantity * proportion) * 100) / 100;
        return { 
            contract: item.id, 
            sourceType: item.type,
            allocatedQuantity, 
            allocatedValue: 0 
        };
    });

    res.json({
        success: true,
        data: {
            allocations,
            totalAllocatedQuantity: allocations.reduce((sum, a) => sum + a.allocatedQuantity, 0)
        }
    });
});

// Auto-allocation by remaining amounts
export const autoAllocateByRemainingAmounts = catchAsync(async (req, res, next) => {
    const { project, materialType, contractIds, totalQuantity } = req.body;

    if (!contractIds || !Array.isArray(contractIds) || contractIds.length === 0) {
        return res.status(400).json({ success: false, message: 'No contracts provided for allocation' });
    }

    // Find contracts
    const contracts = await contractModel.find({ _id: { $in: contractIds }, project, isDeleted: false }).select('contractValue').lean();
    const contractMap = new Map(contracts.map(c => [c._id.toString(), c]));

    // Find BOQs
    const boqs = await billOfQuantitieModel.find({ _id: { $in: contractIds }, project, isDeleted: false }).lean();
    const boqMap = new Map(boqs.map(b => [b._id.toString(), b]));

    // Combine values
    let items = [];
    contractIds.forEach(id => {
        const idStr = id.toString();
        if (contractMap.has(idStr)) {
            items.push({ id, value: contractMap.get(idStr).contractValue || 0, type: 'contract' });
        } else if (boqMap.has(idStr)) {
            const boq = boqMap.get(idStr);
            const boqValue = (boq.disciplines || []).reduce((sum, d) => sum + (d.amount || 0), 0);
            items.push({ id, value: boqValue, type: 'boq' });
        }
    });

    if (items.length === 0) {
        return res.status(404).json({ success: false, message: 'No contracts or BOQs found' });
    }

    const totalValue = items.reduce((sum, item) => sum + item.value, 0);
    if (totalValue === 0) {
        return res.status(400).json({ success: false, message: 'Total value cannot be zero' });
    }

    const allocations = [];
    let remainingToAllocate = totalQuantity;

    for (const item of items) {
        if (remainingToAllocate <= 0) break;
        const proportion = item.value / totalValue;
        let allocatedQuantity = Math.round((totalQuantity * proportion) * 100) / 100;
        if (allocatedQuantity > remainingToAllocate) {
            allocatedQuantity = remainingToAllocate;
        }
        allocations.push({ 
            contract: item.id, 
            sourceType: item.type,
            allocatedQuantity, 
            allocatedValue: 0 
        });
        remainingToAllocate -= allocatedQuantity;
    }

    res.json({
        success: true,
        data: {
            allocations,
            totalAllocatedQuantity: allocations.reduce((sum, a) => sum + a.allocatedQuantity, 0)
        }
    });
});


// ==================== getMaterialTransactionDashboard ====================
/**
 * Returns dashboard data for a single material transaction.
 * Includes computed totals and related summary information.
 */
export const getMaterialTransactionDashboard = catchAsync(async (req, res, next) => {
    const transaction = await materialTransactionModel.findById(req.params.id)
        .populate('company', 'companyName')
        .populate('project', 'name code')
        .populate('contractAllocations.contract', 'contractNumber contractName name code')
        .populate('companyAllocations.company', 'companyName')
        .populate('fromCompany', 'companyName')
        .populate('toCompany', 'companyName')
        .populate('authorization', 'authorizationNumber  dQuantity disbursedQuantity')
        .populate('procurementOrder', 'name quantity disbursedQuantity');

    if (!transaction || transaction.isDeleted) {
        return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    await resolveAuthorizationFromStoredString(transaction);

    // Compute additional dashboard fields
    const dashboard = {
        // Basic info
        basicInfo: {
            transactionId: transaction._id,
            transactionType: transaction.transactionType,
            materialType: transaction.materialType,
            miscellaneousType: transaction.miscellaneousType,
            quantity: transaction.quantity,
            unit: transaction.unit,
            value: transaction.value,
            status: transaction.status,
            createdAt: transaction.createdAt,
            updatedAt: transaction.updatedAt,
        },

        // Company and project info
        company: transaction.company,
        project: transaction.project,

        // Totals for allocations
        totals: {
            contractAllocations: {
                totalQuantity: (transaction.contractAllocations || []).reduce((sum, a) => sum + (a.allocatedQuantity || 0), 0),
                totalValue: (transaction.contractAllocations || []).reduce((sum, a) => sum + (a.allocatedValue || 0), 0),
                count: transaction.contractAllocations?.length || 0,
            },
            companyAllocations: {
                totalQuantity: (transaction.companyAllocations || []).reduce((sum, a) => sum + (a.quantity || 0), 0),
                totalValue: (transaction.companyAllocations || []).reduce((sum, a) => sum + (a.totalValuePerCompany || 0), 0),
                count: transaction.companyAllocations?.length || 0,
            },
        },

        // Authorization and procurement remaining (if applicable)
        remaining: {
            authorization: transaction.authorization
                ? Math.max(0, (transaction.authorization. dQuantity || 0) - (transaction.authorization.disbursedQuantity || 0))
                : null,
            procurement: transaction.procurementOrder
                ? Math.max(0, (transaction.procurementOrder.quantity || 0) - (transaction.procurementOrder.disbursedQuantity || 0))
                : null,
        },

        // Transfer details (if internal/external)
        transferDetails: transaction.fromCompany || transaction.toCompany || transaction.sourceProject || transaction.destinationProject
            ? {
                fromCompany: transaction.fromCompany,
                toCompany: transaction.toCompany,
                fromProject: transaction.sourceProject,
                toProject: transaction.destinationProject,
                transferQuantity: transaction.transferQuantity,
                transferReason: transaction.transferReason,
            }
            : null,

        // Files summary
        files: {
            policyFile: transaction.policyFile || null,
            filesCount: transaction.files?.length || 0,
            companyReceiptFiles: (transaction.companyAllocations || []).filter(a => a.companyReceiptFile).length,
        },

        // Notes
        notes: transaction.notes || null,
    };

    res.json({ success: true, data: dashboard });
});


// ==================== getMaterialTransactions (معدلة بالكامل) ====================
export const getMaterialTransactions = catchAsync(async (req, res, next) => {
    const { page = 1, limit = 10, transactionType, materialType, company, project, status, contract, filters, search, searchField } = req.query;

    let filter = { isDeleted: false };

    // دعم البحث العام
    if (search && search.trim()) {
        const searchRegex = { $regex: search, $options: 'i' };
        
        if (searchField && searchField !== 'all') {
            if (searchField === 'materialType') {
                filter.materialType = searchRegex;
            } else if (searchField === 'policyNumber') {
                filter.policyNumber = searchRegex;
            } else if (searchField === 'internalTransferPermitNumber') {
                filter.internalTransferPermitNumber = searchRegex;
            } else {
                filter[searchField] = searchRegex;
            }
        } else {
            filter.$or = [
                { materialType: searchRegex },
                { policyNumber: searchRegex },
                { internalTransferPermitNumber: searchRegex },
                { miscellaneousType: searchRegex },
                { status: searchRegex }
            ];
        }
    }

    if (transactionType) filter.transactionType = transactionType;
    if (materialType) filter.materialType = materialType;
    if (company) filter.company = company;
    if (project) filter.project = project;
    if (status) filter.status = status;
    
    // فلترة حسب العقد داخل contractAllocations
    if (contract) {
        filter['contractAllocations.contract'] = contract;
    }

    // معالجة الفلاتر الإضافية (column filters)
    if (filters) {
        try {
            const parsedFilters = JSON.parse(filters);
            const normalizedFilters = Array.isArray(parsedFilters)
                ? parsedFilters.reduce((acc, current) => {
                    if (!current?.id) return acc;
                    acc[current.id] = current.value;
                    return acc;
                }, {})
                : (parsedFilters && typeof parsedFilters === "object" ? parsedFilters : {});

            const buildRegexQuery = (value) => {
                const cleanValue = String(value ?? "").trim();
                if (!cleanValue) return null;
                return { $regex: cleanValue, $options: "i" };
            };

            for (const [fieldId, rawPayload] of Object.entries(normalizedFilters)) {
                const payload = rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload) && "value" in rawPayload
                    ? rawPayload.value
                    : rawPayload;

                const normalizedValues = Array.isArray(payload)
                    ? payload.map((item) => String(item ?? "").trim()).filter(Boolean)
                    : null;
                const normalizedValue = !Array.isArray(payload)
                    ? String(payload ?? "").trim()
                    : "";

                if ((normalizedValues && normalizedValues.length === 0) || (!normalizedValues && normalizedValue === "")) {
                    continue;
                }

                if (fieldId === "project" || fieldId === "project.name") {
                    const nameFilter = normalizedValues?.length
                        ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                        : buildRegexQuery(normalizedValue);
                    const matchingProjects = await projectModel.find({ name: nameFilter }).select("_id");
                    filter.project = { $in: matchingProjects.map((item) => item._id) };
                    continue;
                }

                if (fieldId === "company" || fieldId === "company.companyName") {
                    const companyNameFilter = normalizedValues?.length
                        ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                        : buildRegexQuery(normalizedValue);
                    const matchingCompanies = await companyModel.find({ companyName: companyNameFilter }).select("_id");
                    const ids = matchingCompanies.map((item) => item._id);
                    filter.$or = [
                        ...(filter.$or || []),
                        { company: { $in: ids } },
                        { fromCompany: { $in: ids } },
                        { toCompany: { $in: ids } },
                        { "companyAllocations.company": { $in: ids } },
                    ];
                    continue;
                }

                if (["fromProject", "fromProject.name", "sourceProject", "sourceProject.name"].includes(fieldId)) {
                    const matchingProjects = await projectModel.find({
                        name: normalizedValues?.length
                            ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                            : buildRegexQuery(normalizedValue),
                    }).select("_id");
                    const projectIds = matchingProjects.map((item) => item._id);
                    if (fieldId.startsWith("sourceProject")) {
                        filter.sourceProject = { $in: projectIds };
                    } else {
                        filter.fromProject = { $in: projectIds };
                    }
                    continue;
                }

                if (["toProject", "toProject.name", "destinationProject", "destinationProject.name"].includes(fieldId)) {
                    const matchingProjects = await projectModel.find({
                        name: normalizedValues?.length
                            ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                            : buildRegexQuery(normalizedValue),
                    }).select("_id");
                    const projectIds = matchingProjects.map((item) => item._id);
                    if (fieldId.startsWith("destinationProject")) {
                        filter.destinationProject = { $in: projectIds };
                    } else {
                        filter.toProject = { $in: projectIds };
                    }
                    continue;
                }

                if (fieldId === "destinationSubUnit" || fieldId === "destinationSubUnit.name") {
                    const matchingSubUnits = await organizationalUnitModel.find({
                        name: normalizedValues?.length
                            ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                            : buildRegexQuery(normalizedValue),
                    }).select("_id");
                    filter.destinationSubUnit = { $in: matchingSubUnits.map((item) => item._id) };
                    continue;
                }

                if (fieldId === "fromCompany" || fieldId === "fromCompany.companyName") {
                    const matchingCompanies = await companyModel.find({
                        companyName: normalizedValues?.length
                            ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                            : buildRegexQuery(normalizedValue),
                    }).select("_id");
                    filter.fromCompany = { $in: matchingCompanies.map((item) => item._id) };
                    continue;
                }

                if (fieldId === "toCompany" || fieldId === "toCompany.companyName") {
                    const matchingCompanies = await companyModel.find({
                        companyName: normalizedValues?.length
                            ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                            : buildRegexQuery(normalizedValue),
                    }).select("_id");
                    filter.toCompany = { $in: matchingCompanies.map((item) => item._id) };
                    continue;
                }

                if (fieldId === "receivingOfficer" || fieldId === "receivingOfficer.fullNameArabic") {
                    const officerQuery = normalizedValues?.length
                        ? { fullNameArabic: { $in: normalizedValues.map((value) => new RegExp(value, "i")) } }
                        : { fullNameArabic: buildRegexQuery(normalizedValue) };
                    const officers = await userModel.find(officerQuery).select("_id");
                    filter.receivingOfficer = { $in: officers.map((item) => item._id) };
                    continue;
                }

                if (["contract", "contract.contractNumber", "uniqueContracts", "uniqueCompanies"].includes(fieldId)) {
                    const contractQuery = {};

                    if (fieldId === "uniqueCompanies") {
                        const companies = await companyModel.find({
                            companyName: normalizedValues?.length
                                ? { $in: normalizedValues.map((value) => new RegExp(value, "i")) }
                                : buildRegexQuery(normalizedValue),
                        }).select("_id");
                        contractQuery.company = { $in: companies.map((item) => item._id) };
                    } else {
                        const regexValues = normalizedValues?.length
                            ? normalizedValues.map((value) => new RegExp(value, "i"))
                            : [new RegExp(normalizedValue, "i")];

                        contractQuery.$or = [
                            { contractNumber: { $in: regexValues } },
                            { contractName: { $in: regexValues } },
                            { name: { $in: regexValues } },
                            { committeeNumber: { $in: regexValues } },
                        ];
                    }

                    const matchingContracts = await contractModel.find(contractQuery).select("_id");
                    filter["contractAllocations.contract"] = { $in: matchingContracts.map((item) => item._id) };
                    continue;
                }

                if (normalizedValues?.length) {
                    filter[fieldId] = { $in: normalizedValues };
                    continue;
                }

                filter[fieldId] = buildRegexQuery(normalizedValue);
            }
        } catch (error) {
            console.error('Error parsing filters:', error);
        }
    }

    const options = {
        page: parseInt(page),
        limit: parseInt(limit),
        populate: [
            { path: 'company', select: 'companyName' },
            { path: 'project', select: 'name code' },
            { path: 'createdBy', select: 'fullNameArabic' },
            { path: 'receivingOfficer', select: 'fullNameArabic' },
            {
                path: 'contractAllocations.contract',
                select: 'contractNumber contractName name code committeeNumber company billOfQuantities', // إضافة company و committeeNumber
                strictPopulate: false,
                populate: [
                    { path: 'company', select: 'companyName', strictPopulate: false }, // جلب اسم الشركة للعقد/المقايسة
                    { path: 'billOfQuantities', select: 'name contractNumber', strictPopulate: false }
                ]
            },
            { path: 'companyAllocations.company', select: 'companyName' },
            { path: 'fromCompany', select: 'companyName' },
            { path: 'toCompany', select: 'companyName' },
            { path: 'sourceProject', select: 'name code' },
            { path: 'destinationProject', select: 'name code' },
            { path: 'destinationSubUnit', select: 'name' },
            { path: 'sourceMainUnit', select: 'name' },
            { path: 'sourceSubUnit', select: 'name' },
            { path: 'destinationMainUnit', select: 'name' },
            { path: 'authorization', select: 'authorizationNumber  dQuantity disbursedQuantity status' },
            { path: 'procurementOrder', select: 'name procurementType quantity disbursedQuantity' }
        ],
        sort: { createdAt: -1 }
    };

    const transactions = await materialTransactionModel.paginate(filter, options);
    await enrichContractAllocationBillOfQuantities(transactions.docs);

    res.json({
        success: true,
        data: transactions.docs,
        pagination: {
            total: transactions.totalDocs,
            page: transactions.page,
            pages: transactions.totalPages,
            limit: transactions.limit
        }
    });
});

// ==================== getMaterialTransaction (معدلة بالكامل) ====================
export const getMaterialTransaction = catchAsync(async (req, res, next) => {
    const transaction = await materialTransactionModel.findById(req.params.id)
        .populate('company', 'companyName _id')
        .populate('project', 'name code _id')
        .populate('createdBy', 'fullNameArabic')
        .populate('receivingOfficer', 'fullNameArabic')
        .populate({
            path: 'contractAllocations.contract',
            select: 'contractNumber contractName name code committeeNumber company billOfQuantities _id',
            strictPopulate: false,
            populate: [
                { path: 'company', select: 'companyName', strictPopulate: false },
                { path: 'billOfQuantities', select: 'name contractNumber', strictPopulate: false }
            ]
        })
        .populate('companyAllocations.company', 'companyName _id')
        .populate('fromCompany', 'companyName _id')
        .populate('toCompany', 'companyName _id')
        .populate('sourceProject', 'name code _id')
        .populate('destinationProject', 'name code _id')
        .populate('destinationSubUnit', 'name _id')
        .populate('sourceMainUnit', 'name _id')
        .populate('sourceSubUnit', 'name _id')
        .populate('destinationMainUnit', 'name _id')
        .populate('authorization', 'authorizationNumber  dQuantity disbursedQuantity status _id')
        .populate('procurementOrder', 'name procurementType quantity disbursedQuantity _id');

    await enrichContractAllocationBillOfQuantities(transaction);

    if (!transaction || transaction.isDeleted) {
        return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    await resolveAuthorizationFromStoredString(transaction);

    res.json({ success: true, data: transaction });
});

// ==================== allocateToContracts (معدلة بالكامل) ====================
export const allocateToContracts = catchAsync(async (req, res, next) => {
    try {
        let { project, materialType, allocations, category, indicativeCategory, transactionId } = req.body;

        console.log('allocateToContracts input:', { project, materialType, allocations, category, indicativeCategory, transactionId });

        const coreTypes = ['حديد', 'اسمنت', 'متنوع'];
        let miscellaneousType = null;
        if (materialType && !coreTypes.includes(materialType)) {
            miscellaneousType = materialType;
            materialType = 'متنوع';
        }

        if (!allocations || !Array.isArray(allocations) || allocations.length === 0) {
            return res.status(400).json({ success: false, message: 'No allocations provided' });
        }

        // التحقق من وجود العقود/المقايسات
        const contractAllocs = allocations.filter(a => a.sourceType !== 'boq');
        const boqAllocs = allocations.filter(a => a.sourceType === 'boq');

        const contractIds = contractAllocs.map(a => a.contract);
        const boqIds = boqAllocs.map(a => a.contract);

        const contracts = contractIds.length > 0
            ? await contractModel.find({ _id: { $in: contractIds }, isDeleted: false }).lean()
            : [];

        let boqs = [];
        if (boqIds.length > 0) {
            boqs = await billOfQuantitieModel.find({ _id: { $in: boqIds }, isDeleted: false }).lean();
        }

        const foundContractIds = new Set(contracts.map(c => c._id.toString()));
        const foundBoqIds = new Set(boqs.map(b => b._id.toString()));
        const missingContracts = contractIds.filter(id => !foundContractIds.has(id.toString()));
        const missingBoqs = boqIds.filter(id => !foundBoqIds.has(id.toString()));

        if (missingContracts.length > 0 || missingBoqs.length > 0) {
            return res.status(404).json({
                success: false,
                message: `بعض العقود أو المقايسات غير موجودة: ${[...missingContracts, ...missingBoqs].join(', ')}`
            });
        }

        const totalQuantity = allocations.reduce((sum, a) => sum + (parseFloat(a.allocatedQuantity) || 0), 0);
        const totalValue = allocations.reduce((sum, a) => sum + (parseFloat(a.allocatedValue) || 0), 0);

        console.log('Totals:', { totalQuantity, totalValue });

        // تحديد الشركة الرئيسية من أول تخصيص
        let primaryCompany = null;
        if (allocations.length > 0) {
            const firstAlloc = allocations[0];
            if (firstAlloc.sourceType === 'boq') {
                const boq = await billOfQuantitieModel.findById(firstAlloc.contract).select('company').lean();
                if (boq) primaryCompany = boq.company;
            } else {
                const contract = await contractModel.findById(firstAlloc.contract).select('company').lean();
                if (contract) primaryCompany = contract.company;
            }
        }

        // محاولة العثور على معاملة سابقة قيد الانتظار (pending) لنفس المشروع ونوع الخامة
        let transaction = null;
        let isNew = true;

        if (transactionId) {
            transaction = await materialTransactionModel.findById(transactionId);
            if (transaction && transaction.status !== 'pending') {
                return res.status(400).json({ success: false, message: 'لا يمكن تعديل معاملة معتمدة' });
            }
        } else {
            transaction = await materialTransactionModel.findOne({
                transactionType: 'تسكين علي العقود',
                project,
                materialType,
                status: 'pending',
                isDeleted: false
            }).sort({ createdAt: -1 });
        }

        if (transaction) {
            // تحديث المعاملة الموجودة
            console.log(`Updating existing transaction ${transaction._id}`);

            const oldAllocsMap = new Map();
            transaction.contractAllocations.forEach(old => {
                const contractId = old.contract.toString();
                oldAllocsMap.set(contractId, {
                    quantity: old.allocatedQuantity || 0,
                    value: old.allocatedValue || 0,
                    contractModel: old.contractModel
                });
            });

            for (const alloc of allocations) {
                const contractId = alloc.contract.toString();
                const old = oldAllocsMap.get(contractId) || { quantity: 0, value: 0, contractModel: null };
                const newValue = parseFloat(alloc.allocatedValue) || 0;
                const diffValue = newValue - old.value;

                if (diffValue !== 0 && old.contractModel === 'Contract') {
                    await contractModel.findByIdAndUpdate(contractId, { $inc: { totalSettledMaterials: diffValue } });
                    console.log(`Updated contract ${contractId} totalSettledMaterials ${diffValue > 0 ? '+' : ''}${diffValue}`);
                }
                oldAllocsMap.delete(contractId);
            }

            for (const [contractId, old] of oldAllocsMap.entries()) {
                if (old.value !== 0 && old.contractModel === 'Contract') {
                    await contractModel.findByIdAndUpdate(contractId, { $inc: { totalSettledMaterials: -old.value } });
                    console.log(`Removed contract ${contractId} totalSettledMaterials -${old.value}`);
                }
            }

            // تحديث الحقول مع إبقاء الشركة الرئيسية كما هي (لا تتغير)
            transaction.contractAllocations = allocations.map(a => ({
                contract: a.contract,
                contractModel: getContractModelFromSourceType(a.sourceType),
                allocatedQuantity: parseFloat(a.allocatedQuantity) || 0,
                allocatedValue: parseFloat(a.allocatedValue) || 0,
            }));
            transaction.quantity = totalQuantity;
            transaction.value = totalValue;
            if (category !== undefined) transaction.category = parseFloat(category);
            if (indicativeCategory !== undefined) transaction.indicativeCategory = parseFloat(indicativeCategory);

            await transaction.save();
            isNew = false;
        } else {
            // إنشاء معاملة جديدة
            console.log('Creating new transaction');

            for (const alloc of allocations) {
                const allocatedValue = parseFloat(alloc.allocatedValue) || 0;
                if (allocatedValue > 0 && alloc.sourceType !== 'boq') {
                    await contractModel.findByIdAndUpdate(alloc.contract, { $inc: { totalSettledMaterials: allocatedValue } });
                    console.log(`Updated contract ${alloc.contract} totalSettledMaterials +${allocatedValue}`);
                }
            }

            const transactionData = {
                transactionType: 'تسكين علي العقود',
                project,
                company: primaryCompany, // تعيين الشركة الرئيسية
                materialType,
                miscellaneousType,
                quantity: totalQuantity,
                value: totalValue,
                unit: req.body.unit || (materialType === 'حديد' ? 'طن' : materialType === 'اسمنت' ? 'طن' : 'وحدة'),
                contractAllocations: allocations.map(a => ({
                    contract: a.contract,
                    contractModel: getContractModelFromSourceType(a.sourceType),
                    allocatedQuantity: parseFloat(a.allocatedQuantity) || 0,
                    allocatedValue: parseFloat(a.allocatedValue) || 0,
                })),
                category: category ? parseFloat(category) : undefined,
                indicativeCategory: indicativeCategory ? parseFloat(indicativeCategory) : undefined,
                createdBy: req.user?._id,
                status: 'pending',
            };

            transaction = await materialTransactionModel.create(transactionData);
        }

        // إعادة populate لعرض البيانات بشكل كامل
        await transaction.populate([
            { path: 'company', select: 'companyName' },
            { path: 'project', select: 'name code' },
            { path: 'createdBy', select: 'fullNameArabic' },
            { 
                path: 'contractAllocations.contract', 
                select: 'contractNumber contractName name code committeeNumber company',
                populate: { path: 'company', select: 'companyName' }
            }
        ]);

        console.log(`Transaction ${isNew ? 'created' : 'updated'} successfully:`, transaction._id);
        res.status(isNew ? 201 : 200).json({ success: true, data: transaction });
    } catch (err) {
        console.error('Error in allocateToContracts:', err);
        console.error(err.stack);
        return res.status(500).json({ success: false, message: err.message });
    }
});
