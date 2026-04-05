import mongoose from "mongoose";
import fileSchema from "../../sharedSchemas/fileSchema.js";

const incomingLetterSchema = new mongoose.Schema({
    registrationNumber: {
        type: String, 
        required: [true, 'رقم القيد مطلوب']
    },
    registrationType: {
        type: String,
        enum: ["مكتب فني", "افراد", "تدريب و عمليات", "ماليات"],
        required: [true, 'نوع المكاتبة مطلوب']
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        default: null
    },
    // Allows multiple attachments as per the schema flexibility, though UI shows one dropzone
    attachments: [fileSchema], 
    
    // Optional subject if not explicitly in the 'Add' UI, but good to keep in model
    subject: {
        type: String, 
        default: "" 
    },
    
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date, default: null },
    
    updateHistory: [{
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        updatedAt: { type: Date, default: Date.now },
        changes: [{
            action: { type: String, enum: ["اضافة", "تعديل", "حذف"], default: "تعديل" },
            field: { type: String },
            oldValue: mongoose.Schema.Types.Mixed,
            newValue: mongoose.Schema.Types.Mixed
        }]
    }]
}, { timestamps: true });

export default mongoose.models.IncomingLetter || mongoose.model("IncomingLetter", incomingLetterSchema);
