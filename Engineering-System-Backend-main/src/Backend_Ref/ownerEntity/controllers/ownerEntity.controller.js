import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import ownerEntityModel from "../models/ownerEntity.model.js";



// In your ownerEntity.controller.js
export const createOwnerEntity = catchAsync(async (req, res, next) => {
    try {
        const currentUser = req.user;
        const { name } = req.body;

        // Check if entity with same name already exists (case-insensitive)
        const existingEntity = await ownerEntityModel.findOne({
            name: { $regex: new RegExp(`^${name}$`, 'i') },
            isDeleted: false
        });

        if (existingEntity) {
            return next(new AppError("اسم الجهة هذا موجود مسبقا", 400));
        }

        const ownerEntity = await ownerEntityModel.create({ 
            name,
            createdBy: currentUser._id
        });
        
        res.status(201).json({ success: true, data: ownerEntity });
    } catch (error) {
        console.error("Error creating owner entity:", error);
        return next(new AppError(error.message, 500));
    }
});


export const getOwnerEntity = catchAsync(async (req, res, next) => {
    try {
        const { search = "", page = 1, limit = 10 } = req.query;

        // pagination + search
        const query = {
            isDeleted: false,
            name: { $regex: search, $options: "i" } // بحث جزئي case-insensitive
        };

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { createdAt: -1 }
        };

        const result = await ownerEntityModel.paginate(query, options);

        // تحويل البيانات للـ frontend
        const formattedOptions = result.docs.map(item => ({ value: item._id, label: item.name }));

        res.json({
            success: true,
            results: formattedOptions,
            hasMore: result.hasNextPage  // غيّر has_more إلى hasMore
        });
    } catch (error) {
        return next(new AppError(error.message, 500));
    }
});