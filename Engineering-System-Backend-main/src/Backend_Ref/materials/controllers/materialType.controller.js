import { catchAsync } from "../../../utils/catchAsync.js";
import materialTypeModel from "../models/materialType.model.js";

// Get all material types (including custom ones)
export const getMaterialTypes = catchAsync(async (req, res, next) => {
    const materialTypes = await materialTypeModel.find({ isDeleted: false })
        .sort({ name: 1 });

    // Combine with default types
    const defaultTypes = [
        { name: 'حديد', category: 'حديد', isCustom: false },
        { name: 'اسمنت', category: 'اسمنت', isCustom: false },
        { name: 'طوب', category: 'طوب', isCustom: false },
        { name: 'سيراميك', category: 'سيراميك', isCustom: false },
        { name: 'خرسانة', category: 'خرسانة', isCustom: false },
        { name: 'اخشاب', category: 'اخشاب', isCustom: false },
        { name: 'صحي', category: 'صحي', isCustom: false },
        { name: 'متنوع', category: 'متنوع', isCustom: false }
    ];

    // Merge and remove duplicates
    const allTypes = [...defaultTypes, ...materialTypes];
    const uniqueTypes = allTypes.filter((type, index, self) => 
        index === self.findIndex(t => t.name === type.name)
    );

    res.json({
        success: true,
        data: uniqueTypes
    });
});

// Create new material type
export const createMaterialType = catchAsync(async (req, res, next) => {
    const { name } = req.body;

    // Check if material type already exists
    const existingType = await materialTypeModel.findOne({ 
        name: name.trim(), 
        isDeleted: false 
    });

    if (existingType) {
        return res.status(400).json({
            success: false,
            message: 'Material type already exists'
        });
    }

    const materialType = await materialTypeModel.create({
        name: name.trim(),
        category: 'custom',
        isCustom: true,
        createdBy: req.user._id
    });

    res.status(201).json({
        success: true,
        data: materialType
    });
});

// Get single material type
export const getMaterialType = catchAsync(async (req, res, next) => {
    const materialType = await materialTypeModel.findById(req.params.id);

    if (!materialType || materialType.isDeleted) {
        return res.status(404).json({
            success: false,
            message: 'Material type not found'
        });
    }

    res.json({
        success: true,
        data: materialType
    });
});

// Update material type
export const updateMaterialType = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { name } = req.body;

    const materialType = await materialTypeModel.findById(id);

    if (!materialType || materialType.isDeleted) {
        return res.status(404).json({
            success: false,
            message: 'Material type not found'
        });
    }

    // Check if name already exists (excluding current material type)
    const existingType = await materialTypeModel.findOne({
        name: name.trim(),
        _id: { $ne: id },
        isDeleted: false
    });

    if (existingType) {
        return res.status(400).json({
            success: false,
            message: 'Material type name already exists'
        });
    }

    materialType.name = name.trim();
    await materialType.save();

    res.json({
        success: true,
        data: materialType
    });
});

// Delete material type (soft delete)
export const deleteMaterialType = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const materialType = await materialTypeModel.findById(id);

    if (!materialType || materialType.isDeleted) {
        return res.status(404).json({
            success: false,
            message: 'Material type not found'
        });
    }

    materialType.isDeleted = true;
    await materialType.save();

    res.json({
        success: true,
        message: 'Material type deleted successfully'
    });
});