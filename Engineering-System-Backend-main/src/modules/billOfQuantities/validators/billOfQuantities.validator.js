// src/modules/billOfQuantities/validators/billOfQuantities.validator.js

import { body, validationResult } from "express-validator";

export const validateBillOfQuantities = () => {
    return [
        body("title").notEmpty().withMessage("Title is required"),
        body("description").optional(),
        // Add your validation rules here
    ];
};

export const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) {
        return next();
    }
    return res.status(400).json({
        success: false,
        errors: errors.array()
    });
};