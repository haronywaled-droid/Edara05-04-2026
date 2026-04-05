import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const authenticationRequestSchema = new mongoose.Schema(
    {
        projectName: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: "Project",
            required: true 
        }, // اسم المشروع (يجب أن يشير إلى معرف المشروع)
        itemName: { 
            type: String, 
            required: true 
        }, // اسم العنصر
        organizationalUnit: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrganizationalUnit"
        }],
        approvedQuantity: { 
            type: Number, 
            required: true 
        }, // الكمية المصدق عليها

        changeLogs: [
        {
            changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            fromStage: { type: String, enum: ["REVIEW", "TECHNICAL", "GENERAL", "SENT"] },
            toStage: { type: String, enum: ["REVIEW", "TECHNICAL", "GENERAL", "SENT"] },
            notes: [String],
            attachments: {
            requestAttachment: String // optional file
            },
            createdAt: { type: Date, default: Date.now }
        }
        ], // سجل التغييرات في مراحل الطلب          
        disbursedQuantity: { 
            type: Number, 
            default: 0 
        }, // الكمية المنصرفة
        ironQuantity: { 
            type: Number, 
            default: 0 
        }, // كمية الحديد
        requestImage: String,

        // Files
        requestDocuments: [String], // مستندات طلب التصديق

        status: {
            type: String,
            enum: [
                "REVIEW",       // عند الضابط
                "TECHNICAL",    // عند القائد الفني
                "GENERAL",      // عند مكتب فني اللواء
                "SENT",         // اتبعت لإدارة الأشغال
            ],
            default: "REVIEW"
        },

        // Soft delete
        isDeleted: {
            type: Boolean,
            default: false
        },
        mainUnit: {
            type: String,
            default: null
        },
        subUnit: {
            type: String,
            default: null
        },        
    },
    { timestamps: true }
);

authenticationRequestSchema.plugin(mongoosePaginate);

// Full-Text Search Index
authenticationRequestSchema.index({
    itemName: "text",
    approvedQuantity: "text",
    disbursedQuantity: "text",
    ironQuantity: "text"
});

// Virtual for project name
authenticationRequestSchema.virtual('projectNameDetails', {
    ref: 'Project',
    localField: 'projectName',
    foreignField: '_id'
});

export default mongoose.models.AuthenticationRequest || mongoose.model("AuthenticationRequest", authenticationRequestSchema);