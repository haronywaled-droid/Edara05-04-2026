import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const outgoingLetterSchema = new mongoose.Schema({
    registrationNumber: {
        type: String, 
        required: [true, 'رقم القيد مطلوب']
    },
    projectId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Project',
        required: [true, 'المشروع مطلوب'] 
    },
    // Storing file paths/URLs directly
    filePDF: { type: String, required: [true, 'ملف PDF مطلوب'] },
    fileWord: { type: String, required: [true, 'ملف Word مطلوب'] },
    
    // Mapped "Description" from UI to subject
    subject: {
        type: String, 
        required: [true, 'وصف الخطاب مطلوب']
    },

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


outgoingLetterSchema.plugin(mongoosePaginate);
export default mongoose.models.OutgoingLetter || mongoose.model('OutgoingLetter', outgoingLetterSchema);
