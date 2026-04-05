import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";


const BillOfQuantitiesSchema = new mongoose.Schema({
    /* =======================
    Relations
    ======================= */
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        required: true,
        index: true,
    },
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Company",
        required: true,
        index: true,
    },
    organizationalUnit: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationalUnit"
    }],

    /* =======================
    Basic Info
    ======================= */
    // اسم المقايسة
    name: {
        type: String,
        required: true
    },
    // تخصصات المقايسة 
    disciplines: [
        {
            type: {
                type: String,
                enum: [
                    "GENERAL",
                    "PLUMBING",
                    "FIRE_FIGHTING",
                    "ELECTRICAL",
                    "HVAC",
                    "MAINTENANCE",
                    "LANDSCAPING",
                    "INFRASTRUCTURE",
                    "SWIMMING_POOLS",
                ]
            },
            amount: Number
        }
    ],
    // مدة المشروع
    projectDuration: {
        type: Number,
        min: 0,
        required: true
    },
    // المسطح
    area: {
        type: Number,
        min: 0,
        required: true
    },
    // سعر المتر المسطح
    pricePerMeter: {
        type: Number,
        min: 0,
    },
    // سعر الحديد
    steelPrice: {
        type: Number,
        min: 0,
        required: true
    },
    // سعر الاسمنت
    cementPrice: {
        type: Number,
        min: 0,
        required: true
    },
    // نسبة التنفيذ
    completionPercentage: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
    },
    attachments: {
        boqExcel: { type: String, default: null },
        boqPdf: { type: String, default: null },
        priceAnalysisPdf: { type: String, default: null },
        approvedDrawingsPdf: { type: String, default: null },
        approvedDrawingsDwg: { type: String, default: null },
        consultantApprovalPdf: { type: String, default: null },
        companyProfilePdf: { type: String, default: null },
        consultantValueFile: { type: String, default: null },
        managementValueFile: { type: String, default: null },
        priceApprovalLetter: { type: String, default: null },
        contractCopy: { type: String, default: null },
        variationMemo: { type: String, default: null },
    },
    // قيمة الاستشاري
    consultantValue: {
        type: Number,
        min: 0
    },
    //قيمة الادارة
    managementValue: {
        type: Number,
        min: 0,
        default: null
    },
    
    managementDisciplines: [{
        type: { type: String, enum: ["GENERAL","PLUMBING","FIRE_FIGHTING","ELECTRICAL","HVAC","MAINTENANCE","LANDSCAPING","INFRASTRUCTURE","SWIMMING_POOLS"] },
        amount: { type: Number, default: 0 }
    }],
    entityDisciplines: [{
        type: { type: String, enum: ["GENERAL","PLUMBING","FIRE_FIGHTING","ELECTRICAL","HVAC","MAINTENANCE","LANDSCAPING","INFRASTRUCTURE","SWIMMING_POOLS"] },
        amount: { type: Number, default: 0 }
    }],
    committeeNumber: { type: String, default: null },
    contractNumber: { type: String, default: null },
    mainCompletion: { type: Boolean, default: false },
    subCompletion: { type: Boolean, default: false },
    isRestudy: { type: Boolean, default: false },
    notes: { type: String, default: null },
    internalNotes: { type: String, default: null },
    // system
    status: {
        type: String,
        enum: [
            "REVIEW",       // عند الضابط
            "TECHNICAL",    // عند القائد الفني
            "GENERAL",      // عند مكتب فني اللواء
            "SENT",         // اتبعت لإدارة الأشغال
            'APPROVED',     // معتمدة من إدارة الأشغال
            'REJECTED'      // مرفوضة من إدارة الأشغال
        ],
        default: "REVIEW"
    },

    mainUnit: {
        type: String,
        default: null
    },
    subUnit: {
        type: String,
        default: null
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    isContracted: {
        type: Boolean,
        default: false
    },
    changeLogs: [
        {
            changedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            fromStage: String,
            toStage: String,
            notes: [String],
            attachments: {
                boqPdf: String
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }
    ],
}, {
    timestamps: true,
});
BillOfQuantitiesSchema.plugin(mongoosePaginate);
const BillOfQuantities = mongoose.models.BillOfQuantities || mongoose.model('BillOfQuantities', BillOfQuantitiesSchema);
export default BillOfQuantities;