// ==================== contract.model.js ====================
import mongoose from "mongoose";
import mongoosePaginate from "mongoose-paginate-v2";

const ContractSchema = new mongoose.Schema({

    billOfQuantities: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BillOfQuantities",
    },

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
    committeeNumber: {
        type: String,
        default: null
    },

    contractDate: {
        type: Date,
        required: true,
    },
    contractName: {
        type: String,
        required: true
    },
    isContracted: {
        type: Boolean,
        default: true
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
    approval_status: {
        type: Boolean,
        default: false,
    },
    approval_date: {
        type: Date,
        default: null,
    },
    approval_file: {
        type: String,
        default: null,
    },

    mainUnit: {
        type: String,
        default: null
    },
    subUnit: {
        type: String,
        default: null
    },
    contractValue: {
         type: Number,
         min: 0
    },
    totalDisbursed: {
        type: Number,
        default: 0,
        min: 0
    },
    /* =======================
    Variation Orders (Decrease/Increase Memos)
    ======================= */
    variationOrders: [{
        type: {
            type: String,
            enum: ['decrease', 'increase'],
            required: true
        },
        previousValue: {
            type: Number,
            required: true,
            min: 0
        },
        newValue: {
            type: Number,
            required: true,
            min: 0
        },
        difference: {
            type: Number,
            required: true
        },
        memoNumber: {
            type: String,
            required: true
        },
        memoDate: {
            type: Date,
            default: Date.now
        },
        notes: String,
        approval_status: {
            type: Boolean,
            default: false,
        },
        approval_date: {
            type: Date,
            default: null,
        },
        approval_file: {
            type: String,
            default: null,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    /* =======================
    System
    ======================= */
    isDeleted: {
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
                attachment: String
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }
    ],

    // Remaining value after deducting total disbursed
    remainingValue: {
        type: Number,
        default: 0,
        min: 0
    },
}, {
    timestamps: true,
});

// Middleware to auto-calculate remainingValue before save
ContractSchema.pre('save', function(next) {
    if (this.contractValue !== undefined && this.totalDisbursed !== undefined) {
        this.remainingValue = Math.max(0, this.contractValue - (this.totalDisbursed || 0));
    }
    next();
});

ContractSchema.plugin(mongoosePaginate);
export default mongoose.models.Contract || mongoose.model('Contract', ContractSchema);
