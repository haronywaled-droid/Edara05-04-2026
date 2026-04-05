export const toSafeNumber = (value) => {
    if (value === null || value === undefined || value === '') return 0;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

export const calculateTotalDeduction = (rate, currentDeductionQuantity) => {
    return toSafeNumber(rate) * toSafeNumber(currentDeductionQuantity);
};
