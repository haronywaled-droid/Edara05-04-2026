import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const ExtractAdvanceSchema = new mongoose.Schema({
    /* =======================
    Relations
    ======================= */
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        required: false,
        index: true,
    },
    company: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Company",
        required: false,
        index: true,
    },
    organizationalUnit: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "OrganizationalUnit"
    }],
    contract: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Contract",
        required: false,
    },
    billOfQuantities: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BillOfQuantitie",
        required: false,
    },

    previousDisbursed: {
        type: Number,
        required: true,
        min: 0,
    },
    extractType: {
        type: String,
        enum: ['جاري', 'ختامي', 'اول ختامي', 'سلفة'],
        required: true,
    },
    paymentNumber: {
        type: String,
    },
    extractValue: {
        type: Number,
        required: true,
        min: 0,
    },
    materials: [{
        materialId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
        },
        materialName: {
            type: String,
            required: true,
        },
        category: {
            type: String,
            enum: ['حديد', 'اسمنت','رخام', 'طوب', 'خرسانة','متنوع'],
            default: 'متنوع',
        },
        rate: {
            type: Number,
            min: 0,
            default: 0,
        },
        currentDeductionQuantity: {
            type: Number,
            required: true,
            min: 0,
        },
        totalDeduction: {
            type: Number,
            min: 0,
        },
        contractAllocation: {
            type: Number,
            min: 0,
        },
        previouslyDeducted: {
            type: Number,
            min: 0,
        },
        remaining: {
            type: Number,
            min: 0,
        },
        totalRemaining: {
            type: Number,
            min: 0,
        },
    }],

    netExtract: {
        type: Number,
        min: 0,
    },
    totalDeductedMaterials: {
        type: Number,
        min: 0,
    },
    /* =======================
    Calculated Fields for Approval Workflow
    ======================= */
    netExtractWithoutMaterials: {
        type: Number,
        min: 0,
    },

    // For advances
    advanceValue: {
        type: Number,
        min: 0,
    },
    advancePercentage: {
        type: Number,
        min: 0,
        max: 100,
    },
    executionPercentage: {
        type: Number,
        min: 0,
        max: 100,
    },
    TotalRawMaterialsIncludedOncontract: {
        type: Number,
        min: 0,
    },
    totalUnsettledMaterialsOnProjectContracts: {
        type: Number,
        min: 0,
    },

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

    // Files
    attachments: {
        extractDocument: String,
        materialsCertificate: String,
        initialReceiptCommitteeRequest: String,
        advanceDocument: String,
        executionCertificate: String,
    },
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
// Compound unique index for paymentNumber within each contract
ExtractAdvanceSchema.index({ contract: 1, paymentNumber: 1 }, { unique: true });

ExtractAdvanceSchema.plugin(mongoosePaginate);
export default mongoose.models.ExtractAdvance || mongoose.model('ExtractAdvance', ExtractAdvanceSchema);
