// Updated validation logic for material transactions
// This should be added/updated in the material.controller.js file

/**
 * Enhanced validation for material transactions
 * Fixes the validation issues mentioned in the requirements
 */

function validateMaterialTransaction(parsedData, isUpdate = false, existingTransaction = null) {
    const errors = [];
    
    console.log('Validation checks starting...');
    console.log('Transaction type:', parsedData.transactionType);
    console.log('Material type:', parsedData.materialType);
    console.log('Company:', parsedData.company);
    console.log('From Company:', parsedData.fromCompany);
    console.log('To Company:', parsedData.toCompany);

    // For update operations, merge with existing data
    const mergedData = isUpdate && existingTransaction 
        ? { ...existingTransaction.toObject(), ...parsedData }
        : parsedData;

    // ===== Transaction Type Validations =====
    
    // Company validation for specific transaction types
    if (['تسكين علي الشركات', 'تحويل داخلي'].includes(mergedData.transactionType)) {
        // For تحويل داخلي, validate fromCompany and toCompany instead of company
        if (mergedData.transactionType === 'تحويل داخلي') {
            if (!mergedData.fromCompany) {
                errors.push('From company is required for internal transfer');
            }
            if (!mergedData.toCompany) {
                errors.push('To company is required for internal transfer');
            }
            // Set company to toCompany for consistency
            if (!mergedData.company && mergedData.toCompany) {
                mergedData.company = mergedData.toCompany;
            }
        } else if (!mergedData.company) {
            errors.push('Company is required for this transaction type');
        }
    }

    // ===== Material Type Validations =====
    
    // Iron materials - validate diameter in company allocations
    if (mergedData.materialType === 'حديد') {
        if (!mergedData.companyAllocations || !Array.isArray(mergedData.companyAllocations) || mergedData.companyAllocations.length === 0) {
            // For تحويل داخلي, check transferAllocations instead
            if (mergedData.transactionType === 'تحويل داخلي') {
                if (!mergedData.transferAllocations || !Array.isArray(mergedData.transferAllocations) || mergedData.transferAllocations.length === 0) {
                    errors.push('Transfer allocations are required for iron materials in internal transfer');
                } else {
                    const invalidAllocations = mergedData.transferAllocations.filter((alloc) => {
                        const diameter = alloc.diameter;
                        return !diameter || diameter === '' || diameter === null || diameter === undefined;
                    });
                    
                    if (invalidAllocations.length > 0) {
                        errors.push('Diameter is required for all transfer allocations when material type is iron');
                    }
                }
            } else {
                errors.push('Company allocations are required for iron materials');
            }
        } else {
            const invalidAllocations = mergedData.companyAllocations.filter((alloc) => {
                const diameter = alloc.diameter;
                return !diameter || diameter === '' || diameter === null || diameter === undefined;
            });
            
            if (invalidAllocations.length > 0) {
                errors.push('Diameter is required for all company allocations when material type is iron');
            }
        }
    }

    // Cement materials
    if (mergedData.materialType === 'اسمنت') {
        if (!mergedData.cementType || !mergedData.cementGrade) {
            errors.push('Cement type and grade are required for cement materials');
        }
    }

    // Other material type validations
    if (mergedData.materialType === 'طوب' && !mergedData.brickType) {
        errors.push('Brick type is required for brick materials');
    }
    if (mergedData.materialType === 'سيراميك' && !mergedData.ceramicType) {
        errors.push('Ceramic type is required for ceramic materials');
    }
    if (mergedData.materialType === 'خرسانة' && !mergedData.concreteGrade) {
        errors.push('Concrete grade is required for concrete materials');
    }
    if (mergedData.materialType === 'اخشاب' && !mergedData.woodType) {
        errors.push('Wood type is required for wood materials');
    }
    if (mergedData.materialType === 'صحي' && !mergedData.sanitaryType) {
        errors.push('Sanitary type is required for sanitary materials');
    }
    if (mergedData.materialType === 'متنوع' && !mergedData.miscellaneousType) {
        errors.push('Miscellaneous type is required for miscellaneous materials');
    }

    // ===== Transaction-Specific Validations =====
    
    // تسكين علي الشركات
    if (mergedData.transactionType === 'تسكين علي الشركات') {
        if (!mergedData.policyNumber || !mergedData.policyDate || !mergedData.totalPolicyQuantity) {
            errors.push('Policy number, policy date, and total policy quantity are required for company allocation');
        }

        // Cement packed (معبا) - require company allocations
        if (mergedData.materialType === 'اسمنت' && mergedData.isPacked === 'true') {
            if (!mergedData.companyAllocations || !Array.isArray(mergedData.companyAllocations) || mergedData.companyAllocations.length === 0) {
                errors.push('Company allocations are required for packed cement');
            }
        }
    }

    // تحويل داخلي
    if (mergedData.transactionType === 'تحويل داخلي') {
        if (!mergedData.fromCompany || !mergedData.toCompany) {
            errors.push('From company and to company are required for internal transfer');
        }
        if (!mergedData.internalTransferPermitNumber) {
            errors.push('Internal transfer permit number is required');
        }
    }

    // تحويل خارجي
    if (mergedData.transactionType === 'تحويل خارجي') {
        if (!mergedData.toProjectName) {
            errors.push('To project name is required for external transfer');
        }
    }

    // تسكين علي العقود
    if (mergedData.transactionType === 'تسكين علي العقود') {
        if (!mergedData.contractAllocations || !Array.isArray(mergedData.contractAllocations) || mergedData.contractAllocations.length === 0) {
            errors.push('Contract allocations are required for contract assignment');
        }
    }

    console.log('Validation completed. Errors:', errors);
    return errors;
}

// Export for use in controller
module.exports = {
    validateMaterialTransaction
};

/**
 * Usage in createMaterialTransaction:
 * 
 * const errors = validateMaterialTransaction(parsedData, false, null);
 * if (errors.length > 0) {
 *     console.log('Validation errors:', errors);
 *     return res.status(400).json({ 
 *         success: false, 
 *         message: 'Validation failed', 
 *         errors 
 *     });
 * }
 */

/**
 * Usage in updateMaterialTransaction:
 * 
 * const errors = validateMaterialTransaction(parsedData, true, transaction);
 * if (errors.length > 0) {
 *     console.log('Validation errors:', errors);
 *     return res.status(400).json({ 
 *         success: false, 
 *         message: 'Validation failed', 
 *         errors 
 *     });
 * }
 */
