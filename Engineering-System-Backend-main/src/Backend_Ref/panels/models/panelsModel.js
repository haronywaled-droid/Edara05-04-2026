import mongoose from "mongoose";
import fileSchema from "../../sharedSchemas/fileSchema.js";

const panelSchema = new mongoose.Schema({
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        required: [true, 'المشروع مطلوب']
    },
    // Stores the total count of items entered in the UI
    itemsCount: {
        type: Number,
        required: true
    },
    // We assume the "Add" page populates the first version (v1)
    v1: [{
        title: { type: String, required: true }, // "Item Title"
        count: { type: Number, required: true }, // "Panel Count"
        files: [{
            scan: fileSchema, // Supports object with name/url
            zip: fileSchema   // Supports object with name/url
        }]
    }],
    v2: [{
        title: String,
        count: Number,
        files: [{ scan: fileSchema, zip: fileSchema }]
    }],

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isDeleted: { type: Boolean, default: false },
    
    updateHistory: [{
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        updatedAt: { type: Date, default: Date.now },
        changes: [{
            action: { type: String, enum: ["اضافة", "تعديل", "حذف"], default: "تعديل" },
            field: String,
            oldValue: mongoose.Schema.Types.Mixed,
            newValue: mongoose.Schema.Types.Mixed
        }]
    }]
}, { timestamps: true });

export default mongoose.models.Panel || mongoose.model('Panel', panelSchema);
